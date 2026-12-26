using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class CourseBundleService : ICourseBundleService
{
    private readonly AppDbContext _db;
    private readonly ILessonCourseService _courses;

    public CourseBundleService(AppDbContext db, ILessonCourseService courses)
    {
        _db = db;
        _courses = courses;
    }

    public async Task<LessonCourseDetailDto> SetPriceAsync(Guid courseId, decimal? price, Actor actor, CancellationToken ct = default)
    {
        var course = await _db.LessonCourses.FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
        course.BundlePrice = price is { } asked ? await CheckedPriceAsync(course, Math.Round(asked, 2), ct) : null;
        Audit(_db, actor, "Update", "LessonCourse", course.Id, new { course.BundlePrice });
        await _db.SaveChangesAsync(ct);
        return await _courses.GetCourseAsync(courseId, ct);
    }

    public async Task<LessonCourseDetailDto> BuyAsync(Guid userId, Guid courseId, decimal agreedPrice, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        // A second click waits here and then sees that every course is already open, so money is taken once.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);

        var outer = await _db.LessonCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
        var inside = await CoursesInsideAsync(courseId, ct);
        var owned = await _db.LessonCourseEnrollments
            .Where(e => e.StudentId == studentId)
            .Select(e => e.CourseId)
            .ToListAsync(ct);
        if (!outer.IsVisibleTo(owned.Contains(outer.Id))) throw new NotFoundException("Course", courseId);

        // The student does not see drafts, so they do not pay for them either.
        var missing = inside.Append(outer).Where(c => c.IsPublished && !owned.Contains(c.Id)).ToList();
        if (missing.Count > 0)
        {
            // Without courses inside there is nothing to buy together.
            var price = inside.Count == 0 ? null : PriceOf(outer.BundlePrice, missing);
            if (price != agreedPrice)
                throw new ConflictException("The price of the courses has changed.", "course_price_changed");
            await EnsureHaveLessonsAsync(missing, ct);
            await PayAsync(studentId, outer, agreedPrice, ct);
            _db.AddRange(missing.Select(c => new LessonCourseEnrollment { StudentId = studentId, CourseId = c.Id }));
            await _db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return await _courses.GetStudentCourseAsync(userId, courseId, ct);
    }

    // ---------------- Helpers ----------------

    private Task<List<LessonCourse>> CoursesInsideAsync(Guid courseId, CancellationToken ct) =>
        _db.CourseIncludes.AsNoTracking()
            .Where(i => i.ParentCourseId == courseId)
            .Join(_db.LessonCourses, i => i.ChildCourseId, c => c.Id, (i, c) => c)
            .ToListAsync(ct);

    /// <summary>A discount must be lower than the usual price. 0 is refused too, so nobody gives all the courses away by mistake.</summary>
    private async Task<decimal> CheckedPriceAsync(LessonCourse course, decimal price, CancellationToken ct)
    {
        var usual = course.Price + (await CoursesInsideAsync(course.Id, ct)).Sum(c => c.Price);
        if (price > 0 && price < usual) return price;
        throw ValidationException.Field("Price", "bundle_price_invalid", $"The price must be above 0 and below {usual}.",
            new Dictionary<string, string> { ["max"] = usual.ToString("0.##", CultureInfo.InvariantCulture) });
    }

    /// <summary>Never more than the missing courses cost one by one. Null: the admin has set no discount.</summary>
    private static decimal? PriceOf(decimal? bundlePrice, List<LessonCourse> missing) =>
        bundlePrice is { } price ? Math.Min(price, missing.Sum(c => c.Price)) : null;

    /// <summary>No money is taken for a course that has nothing to study yet.</summary>
    private async Task EnsureHaveLessonsAsync(List<LessonCourse> courses, CancellationToken ct)
    {
        var paidIds = courses.Where(c => c.Price > 0).Select(c => c.Id).ToList();
        var ready = await _db.CourseLessons
            .Where(l => paidIds.Contains(l.CourseId))
            .Select(l => l.CourseId)
            .Distinct()
            .CountAsync(ct);
        if (ready < paidIds.Count)
            throw new ConflictException("A course has no lessons yet.", "course_no_lessons");
    }

    /// <summary>Does not save: the enrollments are saved together with the payment.</summary>
    private async Task PayAsync(Guid studentId, LessonCourse outer, decimal price, CancellationToken ct)
    {
        if (price == 0) return;
        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
        if (student.SomoniBalance < price)
            throw new ConflictException("There is not enough money on the balance.", "balance_low");
        student.SomoniBalance -= price;
        // Source Balance: this money was already counted as income when it came to the balance.
        _db.PaymentTransactions.Add(new PaymentTransaction
        {
            StudentId = studentId,
            Amount = price,
            Source = PaymentSource.Balance,
            Method = PaymentMethod.Online,
            Notes = outer.Title
        });
    }
}
