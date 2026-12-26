using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>Lessons open in rounds: lecture 1, lesson 1, AI practice 1, then lecture 2 and so on.</summary>
public class CourseLessonOrderTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;

    public CourseLessonOrderTests() =>
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());

    public void Dispose() => _database.Dispose();

    /// <summary>The numbers are the places (OrderIndex) of the lessons; a deleted lesson leaves a gap in them.</summary>
    private async Task<LessonCourse> AddCourseAsync(int[] lectures, int[] lessons, int[] practices)
    {
        var course = new LessonCourse { Title = "C#", Price = 0, IsPublished = true };
        AddSection(course, 1, "Lecture", lectures);
        AddSection(course, 2, "Lesson", lessons);
        AddSection(course, 3, "Practice", practices);
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();
        return course;
    }

    private static void AddSection(LessonCourse course, int order, string title, int[] places)
    {
        var section = new CourseSection { Course = course, Title = title, OrderIndex = order };
        course.Sections.Add(section);
        for (var i = 0; i < places.Length; i++)
            course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = $"{title} {i + 1}", OrderIndex = places[i] });
    }

    private Task<Student> AddStudentAsync() => _database.AddStudentAsync("+992 90 111 22 33");

    /// <summary>Finishes the only open lesson again and again and returns the titles in the order they opened.</summary>
    private async Task<List<string>> WalkAsync(Student student, LessonCourse course)
    {
        var titles = new List<string>();
        var detail = await _courses.GetStudentCourseAsync(student.UserId, course.Id);
        while (Next(detail) is { } next)
        {
            titles.Add(next.Title);
            detail = await _courses.CompleteLessonAsync(student.UserId, next.Id);
        }
        return titles;
    }

    private static CourseLessonDto? Next(LessonCourseDetailDto detail) =>
        detail.Sections.SelectMany(s => s.Lessons).SingleOrDefault(l => !l.IsLocked && !l.IsCompleted);

    [Fact]
    public async Task Lessons_OpenRoundByRound()
    {
        var course = await AddCourseAsync([1, 2], [1, 2], [1, 2]);
        var student = await AddStudentAsync();

        Assert.Equal(["Lecture 1", "Lesson 1", "Practice 1", "Lecture 2", "Lesson 2", "Practice 2"], await WalkAsync(student, course));
    }

    [Fact]
    public async Task ShortSection_IsSkippedInLaterRounds()
    {
        var course = await AddCourseAsync([1, 2, 3], [1], [1, 2]);
        var student = await AddStudentAsync();

        Assert.Equal(["Lecture 1", "Lesson 1", "Practice 1", "Lecture 2", "Practice 2", "Lecture 3"], await WalkAsync(student, course));
    }

    [Fact]
    public async Task GapAfterDeletedLesson_DoesNotMoveTheRound()
    {
        // The first lecture was deleted, so the places of the others start from 2.
        var course = await AddCourseAsync([2, 3], [1, 2], []);
        var student = await AddStudentAsync();

        Assert.Equal(["Lecture 1", "Lesson 1", "Lecture 2", "Lesson 2"], await WalkAsync(student, course));
    }

    [Fact]
    public async Task SecondLecture_IsRefusedUntilTheFirstRoundIsDone()
    {
        var course = await AddCourseAsync([1, 2], [1, 2], []);
        var student = await AddStudentAsync();
        await _courses.CompleteLessonAsync(student.UserId, course.Lessons.Single(l => l.Title == "Lecture 1").Id);

        var error = await Assert.ThrowsAsync<ForbiddenException>(
            () => _courses.CompleteLessonAsync(student.UserId, course.Lessons.Single(l => l.Title == "Lecture 2").Id));

        Assert.Equal("lesson_locked", error.Code);
    }

    [Fact]
    public async Task LessonsFinishedInTheOldOrder_StayOpen()
    {
        var course = await AddCourseAsync([1, 2], [1, 2], []);
        var student = await AddStudentAsync();
        foreach (var lecture in course.Lessons.Where(l => l.Title.StartsWith("Lecture")))
            _database.Db.Add(new CourseLessonCompletion { StudentId = student.Id, LessonId = lecture.Id });
        await _database.Db.SaveChangesAsync();

        var detail = await _courses.GetStudentCourseAsync(student.UserId, course.Id);

        Assert.All(detail.Sections[0].Lessons, l => Assert.False(l.IsLocked));
        Assert.Equal("Lesson 1", Next(detail)?.Title);
    }
}
