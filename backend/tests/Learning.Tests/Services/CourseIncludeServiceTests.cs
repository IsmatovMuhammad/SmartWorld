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

public class CourseIncludeServiceTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly CourseIncludeService _service;
    private readonly Actor _admin;

    public CourseIncludeServiceTests()
    {
        // The audit log keeps who made a change, so the admin must exist in the database.
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);

        var configuration = new ConfigurationBuilder().Build();
        _courses = new LessonCourseService(_database.Db, configuration);
        _service = new CourseIncludeService(_database.Db, _courses);
    }

    public void Dispose() => _database.Dispose();

    private async Task<Guid> AddCourseAsync(string title) =>
        (await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = title }, _admin)).Id;

    private Task<List<IncludedCourseDto>> PlaceAsync(Guid outer, Guid inner, string? title = null) =>
        _service.AddAsync(outer, new AddCourseIncludeRequest { CourseId = inner, Title = title }, _admin);

    [Fact]
    public async Task Add_ShowsCoursesInOrder_WithTheirNames()
    {
        var dotnet = await AddCourseAsync(".NET");
        await PlaceAsync(dotnet, await AddCourseAsync("SQL"), "  SQL for .NET ");

        var list = await PlaceAsync(dotnet, await AddCourseAsync("C#"));

        Assert.Equal(["SQL for .NET", "C#"], list.Select(i => i.Title));
        Assert.Equal("SQL", list[0].Course.Title);
    }

    [Fact]
    public async Task Add_SameCourseTwice_ThrowsConflict()
    {
        var dotnet = await AddCourseAsync(".NET");
        var sql = await AddCourseAsync("SQL");
        await PlaceAsync(dotnet, sql);

        var error = await Assert.ThrowsAsync<ConflictException>(() => PlaceAsync(dotnet, sql));

        Assert.Equal("course_already_included", error.Code);
    }

    [Fact]
    public async Task Add_CourseInsideItself_IsRefused_AtAnyDepth()
    {
        var dotnet = await AddCourseAsync(".NET");
        var csharp = await AddCourseAsync("C#");
        var basics = await AddCourseAsync("Basics");
        await PlaceAsync(dotnet, csharp);
        await PlaceAsync(csharp, basics);

        await Assert.ThrowsAsync<ValidationException>(() => PlaceAsync(dotnet, dotnet));
        await Assert.ThrowsAsync<ValidationException>(() => PlaceAsync(basics, dotnet));
    }

    [Fact]
    public async Task Add_UnknownCourse_ThrowsNotFound()
    {
        var dotnet = await AddCourseAsync(".NET");

        await Assert.ThrowsAsync<NotFoundException>(() => PlaceAsync(dotnet, Guid.NewGuid()));
    }

    [Fact]
    public async Task Rename_WithEmptyName_GoesBackToTheCoursesOwnName()
    {
        var dotnet = await AddCourseAsync(".NET");
        var link = Assert.Single(await PlaceAsync(dotnet, await AddCourseAsync("SQL"), "Old name"));

        var renamed = await _service.RenameAsync(link.Id, new RenameCourseIncludeRequest { Title = "Databases" }, _admin);
        var cleared = await _service.RenameAsync(link.Id, new RenameCourseIncludeRequest { Title = " " }, _admin);

        Assert.Equal("Databases", Assert.Single(renamed).Title);
        Assert.Equal("SQL", Assert.Single(cleared).Title);
    }

    [Fact]
    public async Task Reorder_ChangesTheOrder_ForAdminsAndStudents()
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 44");
        var dotnet = await AddCourseAsync(".NET");
        await PlaceAsync(dotnet, await AddCourseAsync("SQL"));
        var before = await PlaceAsync(dotnet, await AddCourseAsync("C#"));
        await _database.Db.LessonCourses.ExecuteUpdateAsync(s => s.SetProperty(c => c.IsPublished, true));

        var after = await _service.ReorderAsync(dotnet, new ReorderRequest { Ids = [before[1].Id, before[0].Id] }, _admin);

        Assert.Equal(["C#", "SQL"], after.Select(i => i.Title));
        Assert.Equal(["C#", "SQL"], (await _service.GetForStudentAsync(student.UserId, dotnet)).Select(i => i.Title));
    }

    [Fact]
    public async Task Reorder_LinkOfAnotherCourse_IsRefused()
    {
        var dotnet = await AddCourseAsync(".NET");
        var java = await AddCourseAsync("Java");
        var sql = await AddCourseAsync("SQL");
        await PlaceAsync(dotnet, sql);
        var foreign = Assert.Single(await PlaceAsync(java, sql));

        await Assert.ThrowsAsync<ValidationException>(() => _service.ReorderAsync(dotnet, new ReorderRequest { Ids = [foreign.Id] }, _admin));
    }

    [Fact]
    public async Task ReorderCourses_MovesOnlyTheNamedOnes()
    {
        var a = await AddCourseAsync("A");
        await AddCourseAsync("B");
        var c = await AddCourseAsync("C");

        await _courses.ReorderCoursesAsync(new ReorderRequest { Ids = [c, a] }, _admin);

        Assert.Equal(["C", "B", "A"], (await _courses.GetCoursesAsync()).Select(x => x.Title));
        await Assert.ThrowsAsync<ValidationException>(() => _courses.ReorderCoursesAsync(new ReorderRequest { Ids = [a, a] }, _admin));
        await Assert.ThrowsAsync<ValidationException>(() => _courses.ReorderCoursesAsync(new ReorderRequest(), _admin));
    }

    [Fact]
    public async Task Remove_TakesTheCourseOut_ButKeepsTheCourse()
    {
        var dotnet = await AddCourseAsync(".NET");
        var link = Assert.Single(await PlaceAsync(dotnet, await AddCourseAsync("SQL")));

        Assert.Empty(await _service.RemoveAsync(link.Id, _admin));

        Assert.Contains(await _courses.GetCoursesAsync(), c => c.Title == "SQL");
    }

    [Fact]
    public async Task DeletedCourse_IsNoLongerShownInside()
    {
        var dotnet = await AddCourseAsync(".NET");
        var sql = await AddCourseAsync("SQL");
        await PlaceAsync(dotnet, sql);

        await _courses.DeleteCourseAsync(sql, _admin);

        Assert.Empty(await _service.GetAsync(dotnet));
    }

    [Fact]
    public async Task GetForStudent_CountsTheirFinishedLessons()
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        var dotnet = await AddCourseAsync(".NET");
        var sql = await AddCourseAsync("SQL");
        await PlaceAsync(dotnet, sql);
        var section = _database.Db.CourseSections.Single(s => s.CourseId == sql);
        await _courses.AddLessonAsync(section.Id, new SaveCourseLessonRequest { Title = "SELECT" }, _admin);
        var course = await _courses.AddLessonAsync(section.Id, new SaveCourseLessonRequest { Title = "JOIN" }, _admin);
        _database.Db.Add(new LessonCourseEnrollment { StudentId = student.Id, CourseId = sql });
        _database.Db.Add(new CourseLessonCompletion { StudentId = student.Id, LessonId = course.Sections[0].Lessons[0].Id });
        await _database.Db.SaveChangesAsync();

        var included = Assert.Single(await _service.GetForStudentAsync(student.UserId, dotnet));

        Assert.Equal(2, included.Course.LessonCount);
        Assert.Equal(1, included.Course.CompletedLessons);
    }
}
