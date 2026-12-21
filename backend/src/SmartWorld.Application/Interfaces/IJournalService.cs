using SmartWorld.Application.DTOs.Journal;

namespace SmartWorld.Application.Interfaces;

/// <summary>The class journal: weekly marks written by the group's teacher and read by the student.</summary>
public interface IJournalService
{
    Task<GroupJournalDto> GetGroupJournalAsync(Guid groupId, Actor actor, CancellationToken ct = default);
    Task<JournalWeekDto> GetWeekAsync(Guid groupId, int? week, Actor actor, CancellationToken ct = default);
    Task<JournalWeekDto> SaveWeekAsync(Guid groupId, int week, SaveJournalWeekRequest request, Actor actor, CancellationToken ct = default);
    Task<StudentJournalDto> GetMyJournalAsync(Guid userId, CancellationToken ct = default);
}
