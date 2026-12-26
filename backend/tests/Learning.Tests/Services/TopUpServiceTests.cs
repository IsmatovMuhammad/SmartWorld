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

/// <summary>Money comes to the balance only after an admin approves it, and only once.</summary>
public class TopUpServiceTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly TopUpService _topUps;
    private readonly Actor _admin = new(Guid.NewGuid(), Roles.Admin, "admin@test.local", null);

    public TopUpServiceTests()
    {
        _topUps = ServiceWithAlif("+992 900 00 00 00");
        // The audit log keeps a link to the admin, so the admin must be in the database.
        _database.Db.Users.Add(new ApplicationUser { Id = _admin.UserId, UserName = _admin.Email });
        _database.Db.SaveChanges();
    }

    public void Dispose() => _database.Dispose();

    private TopUpService ServiceWithAlif(string number) =>
        new(_database.Db, new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["ALIF_NUMBER"] = number }).Build());

    private Task<Student> AddStudentAsync(string phone = "+992 90 111 22 33") => _database.AddStudentAsync(phone);

    private async Task<Guid> SendAsync(Student student, string number = "A1234", decimal amount = 20) =>
        (await _topUps.CreateAsync(student.UserId, new CreateTopUpRequest { Amount = amount, TransactionNumber = number })).Requests[0].Id;

    private Task<decimal> BalanceAsync(Student student) =>
        _database.Db.Students.AsNoTracking().Where(s => s.Id == student.Id).Select(s => s.SomoniBalance).SingleAsync();

    [Fact]
    public async Task Create_WaitsForAdmin_AndDoesNotChangeBalance()
    {
        var student = await AddStudentAsync();

        var page = await _topUps.CreateAsync(student.UserId, new CreateTopUpRequest { Amount = 20, TransactionNumber = " a12 34 " });

        var request = Assert.Single(page.Requests);
        Assert.Equal("Pending", request.Status);
        Assert.Equal("A1234", request.TransactionNumber);
        Assert.Equal(0, page.SomoniBalance);
    }

    [Fact]
    public async Task Approve_AddsTheReceivedAmount_NotTheClaimedOne()
    {
        var student = await AddStudentAsync();
        var id = await SendAsync(student, amount: 100);

        await _topUps.ApproveAsync(id, new ApproveTopUpRequest { ReceivedAmount = 5 }, _admin);

        Assert.Equal(5, await BalanceAsync(student));
        Assert.Equal(5, (await _database.Db.PaymentTransactions.SingleAsync()).Amount);
    }

    [Fact]
    public async Task Approve_Twice_AddsMoneyOnce()
    {
        var student = await AddStudentAsync();
        var id = await SendAsync(student);
        await _topUps.ApproveAsync(id, new ApproveTopUpRequest { ReceivedAmount = 20 }, _admin);

        var error = await Assert.ThrowsAsync<ConflictException>(
            () => _topUps.ApproveAsync(id, new ApproveTopUpRequest { ReceivedAmount = 20 }, _admin));

        Assert.Equal("topup_reviewed", error.Code);
        Assert.Equal(20, await BalanceAsync(student));
    }

    [Fact]
    public async Task Reject_KeepsBalance_AndTheNumberMayBeSentAgain()
    {
        var student = await AddStudentAsync();
        var id = await SendAsync(student);

        await _topUps.RejectAsync(id, new RejectTopUpRequest { Reason = "Not found" }, _admin);
        await SendAsync(student);

        Assert.Equal(0, await BalanceAsync(student));
        Assert.Equal(["Pending", "Rejected"], (await _topUps.GetAllAsync()).Select(r => r.Status));
    }

    [Fact]
    public async Task Create_WithNumberOfAnotherStudent_IsRefused()
    {
        await SendAsync(await AddStudentAsync());
        var other = await AddStudentAsync("+992 90 444 55 66");

        var error = await Assert.ThrowsAsync<ConflictException>(() => SendAsync(other, "a1234"));

        Assert.Equal("topup_number_used", error.Code);
    }

    [Fact]
    public async Task Create_OverThePendingLimit_IsRefused()
    {
        var student = await AddStudentAsync();
        for (var i = 0; i < TopUpService.MaxPending; i++) await SendAsync(student, $"A100{i}");

        var error = await Assert.ThrowsAsync<ConflictException>(() => SendAsync(student, "A9999"));

        Assert.Equal("topup_too_many", error.Code);
    }

    [Theory]
    [InlineData(0, "A1234", "amount_positive")]
    [InlineData(-5, "A1234", "amount_positive")]
    [InlineData(20000, "A1234", "amount_too_large")]
    [InlineData(5, "", "topup_number_invalid")]
    [InlineData(5, "<script>", "topup_number_invalid")]
    public async Task Create_WithWrongData_IsRefused(int amount, string number, string code)
    {
        var student = await AddStudentAsync();

        var error = await Assert.ThrowsAsync<ValidationException>(() => SendAsync(student, number, amount));

        Assert.Equal(code, error.Code);
    }

    [Fact]
    public async Task Create_WithoutAlifNumberOnTheServer_IsClosed()
    {
        var student = await AddStudentAsync();

        var error = await Assert.ThrowsAsync<ConflictException>(() => ServiceWithAlif("").CreateAsync(
            student.UserId, new CreateTopUpRequest { Amount = 5, TransactionNumber = "A1234" }));

        Assert.Equal("topup_closed", error.Code);
    }
}
