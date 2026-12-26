using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>A student joins a course once; until then its card invites them.</summary>
public class CourseEnrollmentTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;

    public CourseEnrollmentTests() =>
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());

    public void Dispose() => _database.Dispose();

    private async Task<LessonCourse> AddCourseAsync(decimal price = 0)
    {
        var course = new LessonCourse { Title = "C#", Price = price, IsPublished = true };
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = "Intro", OrderIndex = 1 });
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();
        return course;
    }

    [Fact]
    public async Task Enroll_IsRememberedOnce_AndOnlyForThisStudent()
    {
        var course = await AddCourseAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        var other = await _database.AddStudentAsync("+992 90 111 22 44");
        Assert.False((await _courses.GetStudentCourseAsync(student.UserId, course.Id)).IsEnrolled);

        await _courses.EnrollAsync(student.UserId, course.Id, 0);
        var again = await _courses.EnrollAsync(student.UserId, course.Id, 0);

        Assert.True(again.IsEnrolled);
        Assert.True(Assert.Single(await _courses.GetStudentCoursesAsync(student.UserId)).IsEnrolled);
        Assert.False(Assert.Single(await _courses.GetStudentCoursesAsync(other.UserId)).IsEnrolled);
        Assert.Single(await _database.Db.LessonCourseEnrollments.ToListAsync());
    }

    [Fact]
    public async Task FinishedLesson_CountsAsEnrolled()
    {
        var course = await AddCourseAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        _database.Db.Add(new CourseLessonCompletion { StudentId = student.Id, LessonId = course.Lessons.Single().Id });
        await _database.Db.SaveChangesAsync();

        Assert.True(Assert.Single(await _courses.GetStudentCoursesAsync(student.UserId)).IsEnrolled);
        Assert.True((await _courses.GetStudentCourseAsync(student.UserId, course.Id)).IsEnrolled);
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(13, true)]
    [InlineData(14, false)]
    [InlineData(60, false)]
    public async Task Course_IsNew_OnlyForTwoWeeks(int daysOld, bool expected)
    {
        var course = await AddCourseAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        course.CreatedAt = DateTime.UtcNow.AddDays(-daysOld);
        await _database.Db.SaveChangesAsync();

        Assert.Equal(expected, Assert.Single(await _courses.GetStudentCoursesAsync(student.UserId)).IsNew);
        Assert.Equal(expected, (await _courses.GetStudentCourseAsync(student.UserId, course.Id)).IsNew);
    }

    [Fact]
    public async Task UnknownCourse_IsRefused()
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");

        await Assert.ThrowsAsync<NotFoundException>(() => _courses.EnrollAsync(student.UserId, Guid.NewGuid(), 0));
    }

    // ---------------- Courses with a price ----------------

    private async Task<Student> AddStudentWithBalanceAsync(decimal balance)
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        student.SomoniBalance = balance;
        await _database.Db.SaveChangesAsync();
        return student;
    }

    private Task<decimal> BalanceAsync(Student student) =>
        _database.Db.Students.AsNoTracking().Where(s => s.Id == student.Id).Select(s => s.SomoniBalance).SingleAsync();

    [Fact]
    public async Task PaidCourse_TakesMoneyOnce_AndOpensTheFirstLesson()
    {
        var course = await AddCourseAsync(price: 5);
        var student = await AddStudentWithBalanceAsync(20);

        await _courses.EnrollAsync(student.UserId, course.Id, 5);
        var again = await _courses.EnrollAsync(student.UserId, course.Id, 5);

        Assert.True(again.IsEnrolled);
        Assert.False(again.Sections.Single().Lessons.Single().IsLocked);
        Assert.Equal(15, await BalanceAsync(student));
        var payment = await _database.Db.PaymentTransactions.SingleAsync();
        Assert.Equal(5, payment.Amount);
        Assert.Equal(PaymentSource.Balance, payment.Source);
    }

    [Fact]
    public async Task PaidCourse_IsClosed_UntilTheStudentPays()
    {
        var course = await AddCourseAsync(price: 5);
        var student = await AddStudentWithBalanceAsync(20);
        var lessonId = course.Lessons.Single().Id;

        var detail = await _courses.GetStudentCourseAsync(student.UserId, course.Id);
        var open = await Assert.ThrowsAsync<ForbiddenException>(() => _courses.EnsureLessonOpenAsync(student.UserId, lessonId));
        var complete = await Assert.ThrowsAsync<ForbiddenException>(() => _courses.CompleteLessonAsync(student.UserId, lessonId));

        Assert.True(detail.Sections.Single().Lessons.Single().IsLocked);
        Assert.Equal("course_not_open", open.Code);
        Assert.Equal("course_not_open", complete.Code);
    }

    [Theory]
    [InlineData(4, 5, "balance_low")]
    [InlineData(20, 3, "course_price_changed")]
    [InlineData(20, 0, "course_price_changed")]
    public async Task PaidCourse_WithoutMoneyOrWithAnotherPrice_StaysClosed(int balance, int agreedPrice, string code)
    {
        var course = await AddCourseAsync(price: 5);
        var student = await AddStudentWithBalanceAsync(balance);

        var error = await Assert.ThrowsAsync<ConflictException>(() => _courses.EnrollAsync(student.UserId, course.Id, agreedPrice));

        Assert.Equal(code, error.Code);
        Assert.Equal(balance, await BalanceAsync(student));
        Assert.False((await _courses.GetStudentCourseAsync(student.UserId, course.Id)).IsEnrolled);
    }

    [Fact]
    public async Task PriceSetLater_DoesNotCloseTheCourse_ForThoseWhoJoined()
    {
        var course = await AddCourseAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        await _courses.EnrollAsync(student.UserId, course.Id, 0);
        course.Price = 5;
        await _database.Db.SaveChangesAsync();

        await _courses.EnsureLessonOpenAsync(student.UserId, course.Lessons.Single().Id);

        Assert.False((await _courses.GetStudentCourseAsync(student.UserId, course.Id)).Sections.Single().Lessons.Single().IsLocked);
    }
}
