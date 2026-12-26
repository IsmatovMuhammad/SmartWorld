using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>The stars of a practice stay beside the lesson, and the best result is kept.</summary>
public class LessonStarsTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;

    public LessonStarsTests() =>
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());

    public void Dispose() => _database.Dispose();

    private async Task<(Student Student, Guid LessonId)> AddLessonAsync(bool withPractice = true)
    {
        var course = new LessonCourse { Title = "Math", Price = 0, IsPublished = true };
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        var lesson = new CourseLesson { Course = course, Section = section, Title = "Percent", OrderIndex = 1 };
        if (withPractice) lesson.Exercises.Add(new CourseLessonExercise { Lesson = lesson, Kind = "text", Prompt = "2 + 2", Solution = "4", OrderIndex = 1 });
        course.Lessons.Add(lesson);
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();
        return (await _database.AddStudentAsync("+992 90 111 22 33"), lesson.Id);
    }

    private static CourseLessonDto Lesson(LessonCourseDetailDto course) => course.Sections.Single().Lessons.Single();

    [Theory]
    [InlineData(2, 3, 3)]
    [InlineData(3, 1, 3)]
    [InlineData(2, 0, 2)]
    public async Task DoingThePracticeAgain_KeepsTheBestResult(int first, int second, int expected)
    {
        var (student, lessonId) = await AddLessonAsync();

        var before = Lesson(await _courses.CompleteLessonAsync(student.UserId, lessonId, first));
        var after = Lesson(await _courses.CompleteLessonAsync(student.UserId, lessonId, second));

        Assert.True(before.IsCompleted);
        Assert.Equal(first, before.Stars);
        Assert.Equal(expected, after.Stars);
        Assert.Single(_database.Db.CourseLessonCompletions);
    }

    [Fact]
    public async Task ALessonWithoutPractice_HasNoStars()
    {
        var (student, lessonId) = await AddLessonAsync(withPractice: false);

        var lesson = Lesson(await _courses.CompleteLessonAsync(student.UserId, lessonId, 3));

        Assert.True(lesson.IsCompleted);
        Assert.Equal(0, lesson.Stars);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(4)]
    public async Task OtherNumbersOfStars_AreRefused(int stars)
    {
        var (student, lessonId) = await AddLessonAsync();

        await Assert.ThrowsAsync<ValidationException>(() => _courses.CompleteLessonAsync(student.UserId, lessonId, stars));

        Assert.Empty(_database.Db.CourseLessonCompletions);
    }
}
