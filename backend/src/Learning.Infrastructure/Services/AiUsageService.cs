using Microsoft.EntityFrameworkCore;
using Learning.Application.Interfaces;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class AiUsageService : IAiUsageService
{
    /// <summary>AI answers a student has a day: the only place to change it. The neural network is not free.</summary>
    public const int AnswersPerDay = 20;

    private readonly AppDbContext _db;

    public AiUsageService(AppDbContext db) => _db = db;

    public async Task UseAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);

        // One statement, so answers asked at the same time cannot go over the limit.
        var now = DateTime.UtcNow;
        var counted = await _db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO ai_usage_days ("Id", "StudentId", "Day", "Count", "CreatedAt", "IsDeleted")
            VALUES ({Guid.NewGuid()}, {studentId}, {Today}, 1, {now}, FALSE)
            ON CONFLICT ("StudentId", "Day") DO UPDATE SET "Count" = ai_usage_days."Count" + 1, "UpdatedAt" = {now}
            WHERE ai_usage_days."Count" < {AnswersPerDay}
            """, ct);
        if (counted == 0)
            throw new ForbiddenException("Today's AI answers are used up.", "ai_daily_limit",
                new Dictionary<string, string> { ["max"] = AnswersPerDay.ToString() });
    }

    public async Task ReturnAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var today = Today;
        await _db.AiUsageDays.Where(d => d.StudentId == studentId && d.Day == today && d.Count > 0)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.Count, d => d.Count - 1), ct);
    }
}
