using SmartWorld.Application.DTOs.Learning;

namespace SmartWorld.Application.Interfaces;

/// <summary>The student's Duolingo-style learning path. Levels open by XP; all progress is stored per student.</summary>
public interface ILearningPathService
{
    Task<LearningPathDto> GetPathAsync(Guid userId, CancellationToken ct = default);
    /// <summary>Throws Forbidden (path_level_locked) when the student has less XP than the level needs.</summary>
    Task<PathLevelDto> GetLevelAsync(Guid userId, int levelId, CancellationToken ct = default);
    Task<PathLevelResultDto> CompleteLevelAsync(Guid userId, int levelId, CompletePathLevelRequest request, CancellationToken ct = default);
}
