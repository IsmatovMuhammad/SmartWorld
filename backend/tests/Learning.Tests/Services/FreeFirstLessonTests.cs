using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>The first lesson of a course with a price is free; the rest opens after paying.</summary>
public class FreeFirstLessonTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;

    public FreeFirstLessonTests() =>
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());

    public void Dispose() => _database.Dispose();

    private async Task<LessonCourse> AddCourseAsync(int lessonCount, decimal price = 5)
    {
        var course = new LessonCourse { Title = "Math", Price = price, IsPublished = true };
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        for (var i = 1; i <= lessonCount; i++)
            course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = $"Lesson {i}", Content = "Text", OrderIndex = i });
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();
        return course;
    }

    private async Task<Student> AddStudentAsync(decimal balance = 20)
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        student.SomoniBalance = balance;
        await _database.Db.SaveChangesAsync();
        return student;
    }

    private static Guid LessonId(LessonCourse course, int number) => course.Lessons.Single(l => l.OrderIndex == number).Id;

    [Fact]
    public async Task OnlyTheFirstLesson_IsOpen_BeforePaying()
    {
        var course = await AddCourseAsync(3);
        var student = await AddStudentAsync();

        var lessons = (await _courses.GetStudentCourseAsync(student.UserId, course.Id)).Sections.Single().Lessons;
        await _courses.EnsureLessonOpenAsync(student.UserId, LessonId(course, 1));
        var second = await Assert.ThrowsAsync<ForbiddenException>(() => _courses.EnsureLessonOpenAsync(student.UserId, LessonId(course, 2)));

        Assert.Equal([false, true, true], lessons.Select(l => l.IsLocked));
        Assert.Equal(["Text", "", ""], lessons.Select(l => l.Content));
        Assert.Equal("course_not_open", second.Code);
    }

    [Fact]
    public async Task FinishingTheFreeLesson_DoesNotOpenTheCourse()
    {
        var course = await AddCourseAsync(3);
        var student = await AddStudentAsync();

        var detail = await _courses.CompleteLessonAsync(student.UserId, LessonId(course, 1));

        Assert.False(detail.IsEnrolled);
        Assert.False(Assert.Single(await _courses.GetStudentCoursesAsync(student.UserId)).IsEnrolled);
        Assert.Equal([false, true, true], detail.Sections.Single().Lessons.Select(l => l.IsLocked));
        await Assert.ThrowsAsync<ForbiddenException>(() => _courses.CompleteLessonAsync(student.UserId, LessonId(course, 2)));
    }

    [Fact]
    public async Task PayingAfterTheFreeLesson_TakesMoney_AndOpensTheSecond()
    {
        var course = await AddCourseAsync(3);
        var student = await AddStudentAsync();
        await _courses.CompleteLessonAsync(student.UserId, LessonId(course, 1));

        var detail = await _courses.EnrollAsync(student.UserId, course.Id, 5);

        Assert.True(detail.IsEnrolled);
        Assert.Equal([false, false, true], detail.Sections.Single().Lessons.Select(l => l.IsLocked));
        Assert.Equal(15, await _database.Db.Students.AsNoTracking().Where(s => s.Id == student.Id).Select(s => s.SomoniBalance).SingleAsync());
    }

    [Fact]
    public async Task ACourseWithOneLesson_HasNoFreeLesson()
    {
        var course = await AddCourseAsync(1);
        var student = await AddStudentAsync();

        await Assert.ThrowsAsync<ForbiddenException>(() => _courses.EnsureLessonOpenAsync(student.UserId, LessonId(course, 1)));
    }

    [Fact]
    public async Task WhoStudiedAFreeCourse_KeepsIt_WhenItGetsAPrice()
    {
        var course = await AddCourseAsync(3, price: 0);
        var student = await AddStudentAsync();
        await _courses.CompleteLessonAsync(student.UserId, LessonId(course, 1));
        course.Price = 5;
        await _database.Db.SaveChangesAsync();

        Assert.True((await _courses.GetStudentCourseAsync(student.UserId, course.Id)).IsEnrolled);
        await _courses.EnsureLessonOpenAsync(student.UserId, LessonId(course, 2));
    }
}
