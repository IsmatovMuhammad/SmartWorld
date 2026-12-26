using Learning.Domain.Entities;
using Learning.Tests.TestData;
using Microsoft.EntityFrameworkCore;

namespace Learning.Tests.Services;

/// <summary>The table that places one course inside another (SQL inside .NET).</summary>
public class CourseIncludeTests
{
    private static LessonCourse Course(string title) => new() { Title = title };

    [Fact]
    public async Task IncludedCourse_KeepsItsOwnName_AndHasAnotherNameInside()
    {
        // Arrange
        using var database = new TestDatabase();
        var dotnet = Course(".NET");
        var sql = Course("SQL");
        database.Db.AddRange(dotnet, sql, new CourseInclude { ParentCourse = dotnet, ChildCourse = sql, Title = "SQL for .NET", OrderIndex = 1 });
        await database.Db.SaveChangesAsync();
        database.Db.ChangeTracker.Clear();

        // Act
        var saved = await database.Db.LessonCourses.Include(c => c.Includes).ThenInclude(i => i.ChildCourse).SingleAsync(c => c.Id == dotnet.Id);

        // Assert
        var include = Assert.Single(saved.Includes);
        Assert.Equal("SQL for .NET", include.Title);
        Assert.Equal("SQL", include.ChildCourse.Title);
    }

    [Fact]
    public async Task SameCourse_CannotBeInsideAnotherTwice()
    {
        using var database = new TestDatabase();
        var dotnet = Course(".NET");
        var sql = Course("SQL");
        database.Db.AddRange(dotnet, sql, new CourseInclude { ParentCourse = dotnet, ChildCourse = sql });
        await database.Db.SaveChangesAsync();

        database.Db.Add(new CourseInclude { ParentCourseId = dotnet.Id, ChildCourseId = sql.Id });

        await Assert.ThrowsAsync<DbUpdateException>(() => database.Db.SaveChangesAsync());
    }

    [Fact]
    public async Task RemovedCourse_CanBePlacedInsideAgain()
    {
        using var database = new TestDatabase();
        var dotnet = Course(".NET");
        var sql = Course("SQL");
        var include = new CourseInclude { ParentCourse = dotnet, ChildCourse = sql };
        database.Db.AddRange(dotnet, sql, include);
        await database.Db.SaveChangesAsync();
        database.Db.Remove(include);
        await database.Db.SaveChangesAsync();

        database.Db.Add(new CourseInclude { ParentCourseId = dotnet.Id, ChildCourseId = sql.Id });
        await database.Db.SaveChangesAsync();

        Assert.Equal(1, await database.Db.CourseIncludes.CountAsync());
    }
}
