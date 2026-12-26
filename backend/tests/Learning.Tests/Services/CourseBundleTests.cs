using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>A student buys ".NET" with "C#" and "SQL" inside it: 10 somoni instead of 5 + 5 + 5.</summary>
public class CourseBundleTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly CourseBundleService _bundles;

    public CourseBundleTests()
    {
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
        _bundles = new CourseBundleService(_database.Db, _courses);
    }

    public void Dispose() => _database.Dispose();

    private static LessonCourse NewCourse(string title, bool withLesson = true)
    {
        var course = new LessonCourse { Title = title, Price = 5, IsPublished = true };
        if (!withLesson) return course;
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = "Intro", OrderIndex = 1 });
        return course;
    }

    private async Task<(LessonCourse Net, LessonCourse CSharp, LessonCourse Sql)> AddBundleAsync(decimal? bundlePrice = 10, bool netHasLesson = true)
    {
        var net = NewCourse(".NET", netHasLesson);
        net.BundlePrice = bundlePrice;
        var csharp = NewCourse("C#");
        var sql = NewCourse("SQL");
        _database.Db.AddRange(
            new CourseInclude { ParentCourse = net, ChildCourse = csharp, OrderIndex = 1 },
            new CourseInclude { ParentCourse = net, ChildCourse = sql, OrderIndex = 2 });
        await _database.Db.SaveChangesAsync();
        return (net, csharp, sql);
    }

    private async Task<Student> AddStudentAsync(decimal balance)
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        student.SomoniBalance = balance;
        await _database.Db.SaveChangesAsync();
        return student;
    }

    private Task<decimal> BalanceAsync(Student student) =>
        _database.Db.Students.AsNoTracking().Where(s => s.Id == student.Id).Select(s => s.SomoniBalance).SingleAsync();

    private Task<int> OpenCoursesAsync(Student student) =>
        _database.Db.LessonCourseEnrollments.CountAsync(e => e.StudentId == student.Id);

    /// <summary>The purchase is refused, and neither the money nor the courses have changed.</summary>
    private async Task AssertRefusedAsync(string code, Student student, LessonCourse course, decimal agreedPrice)
    {
        var balance = await BalanceAsync(student);

        var error = await Assert.ThrowsAsync<ConflictException>(() => _bundles.BuyAsync(student.UserId, course.Id, agreedPrice));

        Assert.Equal(code, error.Code);
        Assert.Equal(balance, await BalanceAsync(student));
        Assert.Equal(0, await OpenCoursesAsync(student));
    }

    // ---------------- The admin sets the price ----------------

    private async Task<Actor> AddAdminAsync()
    {
        // The audit log keeps who made a change, so the admin must exist in the database.
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        await _database.Db.SaveChangesAsync();
        return new Actor(user.Id, Roles.Admin, "admin@example.com", null);
    }

    private Task<decimal?> SavedPriceAsync(LessonCourse course) =>
        _database.Db.LessonCourses.AsNoTracking().Where(c => c.Id == course.Id).Select(c => c.BundlePrice).SingleAsync();

    [Fact]
    public async Task SetPrice_IsSaved_ShownToStudents_AndCanBeTakenAway()
    {
        var (net, _, _) = await AddBundleAsync(bundlePrice: null);
        var student = await AddStudentAsync(0);
        var admin = await AddAdminAsync();

        var saved = await _bundles.SetPriceAsync(net.Id, 9.5m, admin);
        var seen = await _courses.GetStudentCourseAsync(student.UserId, net.Id);
        var cleared = await _bundles.SetPriceAsync(net.Id, null, admin);

        Assert.Equal(9.5m, saved.BundlePrice);
        Assert.Equal(9.5m, seen.BundlePrice);
        Assert.Null(cleared.BundlePrice);
        Assert.Null(await SavedPriceAsync(net));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(0)]
    [InlineData(15)] // The same as 5 + 5 + 5: not a discount.
    [InlineData(16)]
    public async Task SetPrice_ThatIsNotADiscount_IsRefused(int price)
    {
        var (net, _, _) = await AddBundleAsync(bundlePrice: 10);
        var admin = await AddAdminAsync();

        await Assert.ThrowsAsync<ValidationException>(() => _bundles.SetPriceAsync(net.Id, price, admin));

        Assert.Equal(10, await SavedPriceAsync(net));
    }

    // ---------------- The student buys ----------------

    [Fact]
    public async Task Buy_OpensAllCourses_AndTakesTheLowerPriceOnce()
    {
        var (net, _, _) = await AddBundleAsync();
        var student = await AddStudentAsync(20);

        await _bundles.BuyAsync(student.UserId, net.Id, 10);
        var again = await _bundles.BuyAsync(student.UserId, net.Id, 10);

        Assert.True(again.IsEnrolled);
        Assert.All(await _courses.GetStudentCoursesAsync(student.UserId), c => Assert.True(c.IsEnrolled));
        Assert.Equal(3, await OpenCoursesAsync(student));
        Assert.Equal(10, await BalanceAsync(student));
        var payment = await _database.Db.PaymentTransactions.SingleAsync();
        Assert.Equal(10, payment.Amount);
        Assert.Equal(PaymentSource.Balance, payment.Source);
    }

    [Theory]
    [InlineData(1, 10)] // Two courses are left: 5 + 5.
    [InlineData(2, 5)] // One course is left, so 10 would be too much.
    public async Task Buy_NeverCostsMoreThanTheMissingCourses(int alreadyBought, int expectedPrice)
    {
        var (net, csharp, sql) = await AddBundleAsync();
        var student = await AddStudentAsync(20);
        foreach (var course in new[] { csharp, sql }.Take(alreadyBought))
            await _courses.EnrollAsync(student.UserId, course.Id, 5);
        var before = await BalanceAsync(student);

        await _bundles.BuyAsync(student.UserId, net.Id, expectedPrice);

        Assert.Equal(before - expectedPrice, await BalanceAsync(student));
        Assert.Equal(3, await OpenCoursesAsync(student));
    }

    [Theory]
    [InlineData(9, 10, "balance_low")]
    [InlineData(20, 7, "course_price_changed")]
    [InlineData(20, 0, "course_price_changed")]
    public async Task Buy_WithoutMoneyOrWithAnotherPrice_IsRefused(int balance, int agreedPrice, string code)
    {
        var (net, _, _) = await AddBundleAsync();

        await AssertRefusedAsync(code, await AddStudentAsync(balance), net, agreedPrice);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(15)]
    public async Task Buy_WithoutADiscount_IsRefused(int agreedPrice)
    {
        var (net, _, _) = await AddBundleAsync(bundlePrice: null);

        await AssertRefusedAsync("course_price_changed", await AddStudentAsync(20), net, agreedPrice);
    }

    [Fact]
    public async Task Buy_WhenACourseHasNoLessons_IsRefused()
    {
        var (net, _, _) = await AddBundleAsync(netHasLesson: false);

        await AssertRefusedAsync("course_no_lessons", await AddStudentAsync(20), net, 10);
    }

    [Fact]
    public async Task Buy_CourseWithNothingInside_IsRefused()
    {
        var course = NewCourse("C#");
        course.BundlePrice = 1;
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();

        await AssertRefusedAsync("course_price_changed", await AddStudentAsync(20), course, 1);
    }

    [Fact]
    public async Task Buy_LeavesOutDrafts()
    {
        var (net, _, sql) = await AddBundleAsync(bundlePrice: 8);
        sql.IsPublished = false;
        var student = await AddStudentAsync(20);

        await _bundles.BuyAsync(student.UserId, net.Id, 8);

        Assert.Equal(2, await OpenCoursesAsync(student));
        Assert.False(await _database.Db.LessonCourseEnrollments.AnyAsync(e => e.CourseId == sql.Id));
    }

    [Fact]
    public async Task Buy_DraftOrUnknownCourse_IsNotFound()
    {
        var (net, _, _) = await AddBundleAsync();
        net.IsPublished = false;
        var student = await AddStudentAsync(20);

        await Assert.ThrowsAsync<NotFoundException>(() => _bundles.BuyAsync(student.UserId, net.Id, 10));
        await Assert.ThrowsAsync<NotFoundException>(() => _bundles.BuyAsync(student.UserId, Guid.NewGuid(), 10));
    }
}
