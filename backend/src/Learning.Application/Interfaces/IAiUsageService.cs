namespace Learning.Application.Interfaces;

/// <summary>Counts the AI answers of a student: everyone has the same number of answers a day.</summary>
public interface IAiUsageService
{
    /// <summary>Counts one AI answer; throws ai_daily_limit when today's answers are used up.</summary>
    Task UseAsync(Guid userId, CancellationToken ct = default);
    /// <summary>Gives the answer back when the AI could not reply.</summary>
    Task ReturnAsync(Guid userId, CancellationToken ct = default);
}
