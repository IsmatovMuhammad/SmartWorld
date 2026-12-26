using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>Every student has the same number of AI answers a day.</summary>
public class AiUsageServiceTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly AiUsageService _usage;

    public AiUsageServiceTests() => _usage = new AiUsageService(_database.Db);

    public void Dispose() => _database.Dispose();

    private async Task<Guid> AddStudentWithNoAnswersLeftAsync()
    {
        var student = await _database.AddStudentAsync("+992 90 111 22 33");
        for (var i = 0; i < AiUsageService.AnswersPerDay; i++) await _usage.UseAsync(student.UserId);
        return student.UserId;
    }

    [Fact]
    public async Task Use_OverTheDailyLimit_IsRefused()
    {
        var userId = await AddStudentWithNoAnswersLeftAsync();

        var error = await Assert.ThrowsAsync<ForbiddenException>(() => _usage.UseAsync(userId));

        Assert.Equal("ai_daily_limit", error.Code);
    }

    [Fact]
    public async Task Return_GivesOneAnswerBack()
    {
        var userId = await AddStudentWithNoAnswersLeftAsync();

        await _usage.ReturnAsync(userId);

        await _usage.UseAsync(userId);
        await Assert.ThrowsAsync<ForbiddenException>(() => _usage.UseAsync(userId));
    }
}
