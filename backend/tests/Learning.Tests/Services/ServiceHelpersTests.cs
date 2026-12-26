using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;

namespace Learning.Tests.Services;

public class ServiceHelpersTests
{
    [Fact]
    public void Required_TrimsSpaces()
    {
        var result = ServiceHelpers.Required("  Ali  ", "FirstName");

        Assert.Equal("Ali", result);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Required_EmptyValue_Throws(string? value)
    {
        var error = Assert.Throws<ValidationException>(() => ServiceHelpers.Required(value, "FirstName"));

        Assert.Equal("required", error.Code);
        Assert.Equal("FirstName", error.Args["field"]);
    }

    [Fact]
    public void Required_ExactlyMaxLength_IsAccepted()
    {
        Assert.Equal("12345", ServiceHelpers.Required("12345", "Name", maxLength: 5));
    }

    [Fact]
    public void Required_LongerThanMaxLength_Throws()
    {
        var error = Assert.Throws<ValidationException>(() => ServiceHelpers.Required("123456", "Name", maxLength: 5));

        Assert.Equal("too_long", error.Code);
        Assert.Equal("5", error.Args["max"]);
    }

    [Theory]
    [InlineData("+992 90 123 45 67")]
    [InlineData("90 (123) 45-67")]
    [InlineData("12345")]
    public void Phone_ValidNumber_IsAccepted(string value)
    {
        Assert.Equal(value, ServiceHelpers.Phone(value));
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("1234")]
    [InlineData("90-abc-12-34")]
    public void Phone_InvalidNumber_Throws(string value)
    {
        var error = Assert.Throws<ValidationException>(() => ServiceHelpers.Phone(value));

        Assert.Equal("phone_invalid", error.Code);
    }

    [Fact]
    public void Phone_Empty_ReturnsNull()
    {
        Assert.Null(ServiceHelpers.Phone("  "));
    }

    [Fact]
    public void RegisterActivity_StudiedYesterday_StreakGrows()
    {
        var student = new Student
        {
            CurrentStreak = 3,
            LongestStreak = 3,
            LastActivityDate = ServiceHelpers.Today.AddDays(-1)
        };

        ServiceHelpers.RegisterActivity(student);

        Assert.Equal(4, student.CurrentStreak);
        Assert.Equal(4, student.LongestStreak);
    }

    [Fact]
    public void RegisterActivity_MissedADay_StreakStartsAgain()
    {
        var student = new Student
        {
            CurrentStreak = 7,
            LongestStreak = 7,
            LastActivityDate = ServiceHelpers.Today.AddDays(-2)
        };

        ServiceHelpers.RegisterActivity(student);

        Assert.Equal(1, student.CurrentStreak);
        Assert.Equal(7, student.LongestStreak);
    }

    [Fact]
    public void RegisterActivity_TwiceOnOneDay_CountsOnce()
    {
        var student = new Student();

        ServiceHelpers.RegisterActivity(student);
        ServiceHelpers.RegisterActivity(student);

        Assert.Equal(1, student.CurrentStreak);
    }

    [Theory]
    [InlineData(0, 5)]
    [InlineData(-1, 5)]
    [InlineData(-2, 0)]
    public void EffectiveStreak_DependsOnLastActivity(int daysFromToday, int expected)
    {
        var lastActivity = ServiceHelpers.Today.AddDays(daysFromToday);

        Assert.Equal(expected, ServiceHelpers.EffectiveStreak(5, lastActivity));
    }
}
