using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>Which lectures the AI gets for a practice lesson that has only a title.</summary>
public class CourseMaterialTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public CourseMaterialTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    private async Task<Guid> AddSectionAsync(Guid courseId, string title)
    {
        var course = await _courses.AddSectionAsync(courseId, new SaveCourseSectionRequest { Title = title }, _admin);
        return course.Sections.Single(s => s.Title == title).Id;
    }

    private async Task<Guid> AddLessonAsync(Guid sectionId, string title, string content = "")
    {
        var course = await _courses.AddLessonAsync(sectionId, new SaveCourseLessonRequest { Title = title, Content = content }, _admin);
        return course.Sections.Single(s => s.Id == sectionId).Lessons.Single(l => l.Title == title).Id;
    }

    [Fact]
    public async Task GetCourseMaterial_LectureWithSameTitle_IsNotPushedOutByALongEarlierLecture()
    {
        // Arrange
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C#" }, _admin);
        var lectures = await AddSectionAsync(course.Id, "Лекция 1");
        var practices = await AddSectionAsync(course.Id, "Практика 1");
        await AddLessonAsync(lectures, "Intro", new string('a', 500));
        await AddLessonAsync(lectures, "Variables", "int age = 20;");
        var practice = await AddLessonAsync(practices, "Variables");

        // Act
        var material = await _courses.GetCourseMaterialAsync(practice, maxChars: 200);

        // Assert
        Assert.StartsWith("## Variables", material);
        Assert.Contains("int age = 20;", material);
    }

    [Fact]
    public async Task GetCourseMaterial_NoLectureWithSameTitle_KeepsTheCourseOrder()
    {
        // Arrange
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C#" }, _admin);
        var lectures = await AddSectionAsync(course.Id, "Лекция 1");
        var practices = await AddSectionAsync(course.Id, "Практика 1");
        await AddLessonAsync(lectures, "Intro", "first");
        await AddLessonAsync(lectures, "Variables", "second");
        var practice = await AddLessonAsync(practices, "Loops");

        // Act
        var material = await _courses.GetCourseMaterialAsync(practice, maxChars: 200);

        // Assert
        Assert.True(material.IndexOf("first", StringComparison.Ordinal) < material.IndexOf("second", StringComparison.Ordinal));
    }
}
