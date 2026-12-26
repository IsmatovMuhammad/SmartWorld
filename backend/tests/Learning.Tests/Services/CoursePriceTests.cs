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

/// <summary>An admin sets the price of each course.</summary>
public class CoursePriceTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public CoursePriceTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    private async Task<decimal> SavedPriceAsync(decimal? asked)
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C#", Price = asked }, _admin);
        return await _database.Db.LessonCourses.AsNoTracking().Where(c => c.Id == course.Id).Select(c => c.Price).SingleAsync();
    }

    [Fact]
    public async Task NewCourse_WithoutPrice_GetsTheDefault() => Assert.Equal(LessonCourse.DefaultPrice, await SavedPriceAsync(null));

    [Fact]
    public async Task NewCourse_WithZeroPrice_IsSavedAsFree() => Assert.Equal(0, await SavedPriceAsync(0));

    [Fact]
    public async Task Update_ChangesPrice_AndKeepsItWhenLeftOut()
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C#" }, _admin);

        var changed = await _courses.UpdateCourseAsync(course.Id, new SaveLessonCourseRequest { Title = "C#", Price = 12.5m }, _admin);
        var kept = await _courses.UpdateCourseAsync(course.Id, new SaveLessonCourseRequest { Title = "C# 2" }, _admin);

        Assert.Equal(12.5m, changed.Price);
        Assert.Equal(12.5m, kept.Price);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(10001)]
    public async Task WrongPrice_IsRefused(int price)
    {
        var error = await Assert.ThrowsAsync<ValidationException>(() => SavedPriceAsync(price));

        Assert.Equal("price_invalid", error.Code);
    }
}
