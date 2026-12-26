using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Application.Interfaces;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>The student sees where the money went, and the admin sees the balance, the courses and the waiting requests.</summary>
public class StudentMoneyTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly TopUpService _topUps;
    private readonly StudentLearningService _learning;
    private readonly DashboardService _dashboard;
    private readonly Actor _admin = new(Guid.NewGuid(), Roles.Admin, "admin@test.local", null);

    public StudentMoneyTests()
    {
        var settings = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["ALIF_NUMBER"] = "900" }).Build();
        _courses = new LessonCourseService(_database.Db, settings);
        _topUps = new TopUpService(_database.Db, settings);
        _learning = new StudentLearningService(_database.Db);
        _dashboard = new DashboardService(_database.Db, _learning, new MainCourseFinder(_database.Db, _courses));
        _database.Db.Users.Add(new ApplicationUser { Id = _admin.UserId, UserName = _admin.Email });
        _database.Db.SaveChanges();
    }

    public void Dispose() => _database.Dispose();

    private async Task<Guid> SendTopUpAsync(Student student, string number) =>
        (await _topUps.CreateAsync(student.UserId, new CreateTopUpRequest { Amount = 20, TransactionNumber = number })).Requests[0].Id;

    private async Task<Student> StudentWithBoughtCourseAsync()
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        await _topUps.ApproveAsync(await SendTopUpAsync(student, "A1234"), new ApproveTopUpRequest { ReceivedAmount = 20 }, _admin);
        var course = new LessonCourse { Title = "C#", Price = 5, IsPublished = true };
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = "Intro", OrderIndex = 1 });
        _database.Db.Add(course);
        await _database.Db.SaveChangesAsync();
        await _courses.EnrollAsync(student.UserId, course.Id, 5);
        return student;
    }

    [Fact]
    public async Task Balance_ShowsTopUpAndBoughtCourse()
    {
        var student = await StudentWithBoughtCourseAsync();

        var balance = await new PaymentService(_database.Db).GetMyBalanceAsync(student.UserId);

        Assert.Equal(15, balance.SomoniBalance);
        Assert.Equal(15, balance.Movements.Sum(m => m.Amount));
        Assert.Equal("C#", Assert.Single(balance.Movements, m => m.Amount == -5).SpentOn);
        Assert.Null(Assert.Single(balance.Movements, m => m.Amount == 20).SpentOn);
    }

    [Fact]
    public async Task Balance_DoesNotShowMoneyOfAnotherStudent()
    {
        await StudentWithBoughtCourseAsync();
        var other = await _database.AddStudentAsync("+992 90 111 22 44");

        Assert.Empty((await new PaymentService(_database.Db).GetMyBalanceAsync(other.UserId)).Movements);
    }

    [Fact]
    public async Task Profile_ShowsBalanceAndJoinedCourses()
    {
        var student = await StudentWithBoughtCourseAsync();

        var profile = await _learning.GetStudentProfileAsync(student.Id, _admin);

        Assert.Equal(15, profile.SomoniBalance);
        var course = Assert.Single(profile.Courses);
        Assert.Equal(("C#", 0, 1), (course.Title, course.CompletedLessons, course.LessonCount));
    }

    [Fact]
    public async Task Dashboard_CountsReceivedMoney_AndWaitingRequests()
    {
        var student = await StudentWithBoughtCourseAsync();
        await SendTopUpAsync(student, "B5678");

        var finance = (await _dashboard.GetAdminDashboardAsync()).Finance;

        // The course bought from the balance is not new income.
        Assert.Equal(1, finance.PaymentsCount);
        Assert.Equal(20, finance.TotalRevenue);
        Assert.Equal(1, finance.PendingTopUps);
    }
}
