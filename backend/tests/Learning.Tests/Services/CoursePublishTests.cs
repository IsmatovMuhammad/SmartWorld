using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>A new course is a draft: students see it only after an admin publishes it.</summary>
public class CoursePublishTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly CoursePublishService _publishing;
    private readonly Actor _admin;

    public CoursePublishTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
        _publishing = new CoursePublishService(_database.Db);
    }

    public void Dispose() => _database.Dispose();

    private async Task<Guid> AddCourseAsync(bool withLesson = true, decimal price = 0)
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "Physics", Price = price }, _admin);
        if (!withLesson) return course.Id;
        var section = (await _courses.GetCourseAsync(course.Id)).Sections.Single();
        await _courses.AddLessonAsync(section.Id, new SaveCourseLessonRequest { Title = "Force" }, _admin);
        return course.Id;
    }

    [Fact]
    public async Task Draft_IsSeenByAdmins_ButDoesNotExistForStudents()
    {
        var courseId = await AddCourseAsync();
        var lessonId = await _database.Db.CourseLessons.Where(l => l.CourseId == courseId).Select(l => l.Id).SingleAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");

        Assert.False(Assert.Single(await _courses.GetCoursesAsync()).IsPublished);
        Assert.Empty(await _courses.GetStudentCoursesAsync(student.UserId));
        await Assert.ThrowsAsync<NotFoundException>(() => _courses.GetStudentCourseAsync(student.UserId, courseId));
        await Assert.ThrowsAsync<NotFoundException>(() => _courses.EnrollAsync(student.UserId, courseId, 0));
        await Assert.ThrowsAsync<NotFoundException>(() => _courses.EnsureLessonOpenAsync(student.UserId, lessonId));
    }

    [Fact]
    public async Task PublishedCourse_IsSeenByStudents()
    {
        var courseId = await AddCourseAsync();
        var student = await _database.AddStudentAsync("+992 90 111 22 33");

        var result = await _publishing.SetPublishedAsync(courseId, true, _admin);

        Assert.True(result.IsPublished);
        Assert.Equal(courseId, Assert.Single(await _courses.GetStudentCoursesAsync(student.UserId)).Id);
    }

    [Fact]
    public async Task HiddenCourse_StaysOpen_OnlyForThoseWhoJoined()
    {
        var courseId = await AddCourseAsync();
        var joined = await _database.AddStudentAsync("+992 90 111 22 33");
        var other = await _database.AddStudentAsync("+992 90 111 22 44");
        await _publishing.SetPublishedAsync(courseId, true, _admin);
        await _courses.EnrollAsync(joined.UserId, courseId, 0);

        await _publishing.SetPublishedAsync(courseId, false, _admin);

        Assert.Single(await _courses.GetStudentCoursesAsync(joined.UserId));
        Assert.True((await _courses.GetStudentCourseAsync(joined.UserId, courseId)).IsEnrolled);
        Assert.Empty(await _courses.GetStudentCoursesAsync(other.UserId));
    }

    [Fact]
    public async Task EmptyCourse_IsNotPublished_UnlessAnotherCourseIsInside()
    {
        var emptyId = await AddCourseAsync(withLesson: false);
        var outerId = await AddCourseAsync(withLesson: false);
        _database.Db.Add(new CourseInclude { ParentCourseId = outerId, ChildCourseId = await AddCourseAsync(), OrderIndex = 1 });
        await _database.Db.SaveChangesAsync();

        var error = await Assert.ThrowsAsync<ConflictException>(() => _publishing.SetPublishedAsync(emptyId, true, _admin));

        Assert.Equal("course_empty", error.Code);
        Assert.True((await _publishing.SetPublishedAsync(outerId, true, _admin)).IsPublished);
    }

    [Fact]
    public async Task CourseWithoutLessons_IsNotSold()
    {
        var courseId = await AddCourseAsync(price: 5);
        await _publishing.SetPublishedAsync(courseId, true, _admin);
        var lesson = await _database.Db.CourseLessons.SingleAsync(l => l.CourseId == courseId);
        await _courses.DeleteLessonAsync(lesson.Id, _admin);
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        student.SomoniBalance = 20;
        await _database.Db.SaveChangesAsync();

        var error = await Assert.ThrowsAsync<ConflictException>(() => _courses.EnrollAsync(student.UserId, courseId, 5));

        Assert.Equal("course_no_lessons", error.Code);
        Assert.Equal(20, await _database.Db.Students.AsNoTracking().Where(s => s.Id == student.Id).Select(s => s.SomoniBalance).SingleAsync());
    }

    [Fact]
    public async Task EditingACourse_DoesNotChangeWhoSeesIt()
    {
        var courseId = await AddCourseAsync();
        await _publishing.SetPublishedAsync(courseId, true, _admin);

        var saved = await _courses.UpdateCourseAsync(courseId, new SaveLessonCourseRequest { Title = "Physics 2" }, _admin);

        Assert.True(saved.IsPublished);
    }
}
