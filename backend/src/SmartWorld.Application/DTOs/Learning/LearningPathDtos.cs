using System.Text.Json;

namespace SmartWorld.Application.DTOs.Learning;

public record LocalizedTextDto
{
    public string En { get; init; } = string.Empty;
    public string Tg { get; init; } = string.Empty;
    public string Ru { get; init; } = string.Empty;
}

/// <summary>The whole learning path as the calling student sees it: sections, levels and what is unlocked.</summary>
public record LearningPathDto
{
    public int TotalXp { get; init; }
    public int CompletedLevels { get; init; }
    public int TotalLevels { get; init; }
    public int LevelXp { get; init; }
    public int PerfectBonusXp { get; init; }
    public List<PathSectionDto> Sections { get; init; } = [];
}

public record PathSectionDto
{
    public string Key { get; init; } = string.Empty;
    public string Cefr { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public LocalizedTextDto Subtitle { get; init; } = new();
    public string Color { get; init; } = string.Empty;
    public string Shadow { get; init; } = string.Empty;
    /// <summary>XP needed to open the section's first level.</summary>
    public int RequiredXp { get; init; }
    public bool IsUnlocked { get; init; }
    public int CompletedLevels { get; init; }
    public List<PathLevelSummaryDto> Levels { get; init; } = [];
}

public record PathLevelSummaryDto
{
    public int Id { get; init; }
    public string Emoji { get; init; } = string.Empty;
    public LocalizedTextDto Title { get; init; } = new();
    public int RequiredXp { get; init; }
    public int ExerciseCount { get; init; }
    public bool IsUnlocked { get; init; }
    public bool IsCompleted { get; init; }
    public int TimesCompleted { get; init; }
}

/// <summary>A level with its exercises, served only once the student has enough XP.</summary>
public record PathLevelDto
{
    public int Id { get; init; }
    public string Emoji { get; init; } = string.Empty;
    public LocalizedTextDto Title { get; init; } = new();
    public string SectionKey { get; init; } = string.Empty;
    public string SectionName { get; init; } = string.Empty;
    public string Color { get; init; } = string.Empty;
    public string Shadow { get; init; } = string.Empty;
    public int LevelXp { get; init; }
    public int PerfectBonusXp { get; init; }
    /// <summary>Exercises exactly as stored in the catalog (kind: picture, build, listen, match, translate).</summary>
    public List<JsonElement> Exercises { get; init; } = [];
}

public record CompletePathLevelRequest
{
    public int Mistakes { get; init; }
}

public record PathLevelResultDto
{
    public int XpEarned { get; init; }
    public int TotalXp { get; init; }
    public bool IsFirstCompletion { get; init; }
    /// <summary>Levels this run's XP has just opened.</summary>
    public List<int> NewlyUnlockedLevelIds { get; init; } = [];
}
