using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>The part of the Lessons page a course belongs to: programming, a cluster or languages.</summary>
public class CourseCategoryTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public CourseCategoryTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    [Theory]
    [InlineData(null, "programming")]
    [InlineData("cluster3", "cluster3")]
    [InlineData(" Languages ", "languages")]
    public async Task NewCourse_IsSavedInTheChosenCategory(string? asked, string expected)
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "Course", Category = asked }, _admin);

        Assert.Equal(expected, course.Category);
        Assert.Equal(expected, (await _courses.GetCoursesAsync()).Single(c => c.Id == course.Id).Category);
        Assert.Equal(expected, (await _courses.GetCourseAsync(course.Id)).Category);
    }

    [Fact]
    public async Task UpdateWithoutCategory_KeepsTheOldOne()
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "Biology", Category = "cluster5" }, _admin);

        var renamed = await _courses.UpdateCourseAsync(course.Id, new SaveLessonCourseRequest { Title = "Biology 11" }, _admin);
        var moved = await _courses.UpdateCourseAsync(course.Id, new SaveLessonCourseRequest { Title = "Biology 11", Category = "cluster1" }, _admin);

        Assert.Equal("cluster5", renamed.Category);
        Assert.Equal("cluster1", moved.Category);
    }

    [Fact]
    public async Task UnknownCategory_IsRefused()
    {
        await Assert.ThrowsAsync<ValidationException>(() =>
            _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "Course", Category = "cluster6" }, _admin));

        Assert.Empty(await _database.Db.LessonCourses.ToListAsync());
    }
}
