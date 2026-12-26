using System.Reflection;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>
/// Serves the learning path from the catalog embedded in this assembly (Data/LearningPath/learning-path.json)
/// and keeps each student's runs in <c>path_level_completions</c>. A level is open when the student's XP
/// reaches its <c>requiredXp</c>; XP is awarded here, never taken from the client.
/// </summary>
public class LearningPathService : ILearningPathService
{
    private const int MaxMistakes = 100;
    private static readonly Lazy<Catalog> Data = new(LoadCatalog);
    private readonly AppDbContext _db;

    public LearningPathService(AppDbContext db) => _db = db;

    public async Task<LearningPathDto> GetPathAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var runs = await RunsAsync(studentId, ct);
        var totalXp = runs.Sum(r => r.Xp);
        var timesById = runs.GroupBy(r => r.LevelId).ToDictionary(g => g.Key, g => g.Count());

        var sections = Data.Value.Sections.Select(s =>
        {
            var levels = s.Levels.Select(l => new PathLevelSummaryDto
            {
                Id = l.Id,
                Emoji = l.Emoji,
                Title = l.Title.ToDto(),
                RequiredXp = l.RequiredXp,
                ExerciseCount = l.Exercises.Count,
                IsUnlocked = totalXp >= l.RequiredXp,
                IsCompleted = timesById.ContainsKey(l.Id),
                TimesCompleted = timesById.GetValueOrDefault(l.Id)
            }).ToList();
            var required = s.Levels.Count == 0 ? 0 : s.Levels.Min(l => l.RequiredXp);
            return new PathSectionDto
            {
                Key = s.Key,
                Cefr = s.Cefr,
                Name = s.Name,
                Subtitle = s.Subtitle.ToDto(),
                Color = s.Color,
                Shadow = s.Shadow,
                RequiredXp = required,
                IsUnlocked = totalXp >= required,
                CompletedLevels = levels.Count(l => l.IsCompleted),
                Levels = levels
            };
        }).ToList();

        return new LearningPathDto
        {
            TotalXp = totalXp,
            CompletedLevels = sections.Sum(s => s.CompletedLevels),
            TotalLevels = sections.Sum(s => s.Levels.Count),
            LevelXp = Data.Value.LevelXp,
            PerfectBonusXp = Data.Value.PerfectBonusXp,
            Sections = sections
        };
    }

    public async Task<PathLevelDto> GetLevelAsync(Guid userId, int levelId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var (section, level) = Find(levelId);
        await EnsureUnlockedAsync(studentId, level, ct);
        return new PathLevelDto
        {
            Id = level.Id,
            Emoji = level.Emoji,
            Title = level.Title.ToDto(),
            SectionKey = section.Key,
            SectionName = section.Name,
            Color = section.Color,
            Shadow = section.Shadow,
            LevelXp = Data.Value.LevelXp,
            PerfectBonusXp = Data.Value.PerfectBonusXp,
            Exercises = level.Exercises
        };
    }

    public async Task<PathLevelResultDto> CompleteLevelAsync(Guid userId, int levelId, CompletePathLevelRequest request, CancellationToken ct = default)
    {
        if (request.Mistakes is < 0 or > MaxMistakes)
            throw ValidationException.Field("Mistakes", "range", $"Mistakes must be between 0 and {MaxMistakes}.");

        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var (_, level) = Find(levelId);
        var xpBefore = await EnsureUnlockedAsync(studentId, level, ct);

        var isFirst = !await _db.PathLevelCompletions.AnyAsync(c => c.StudentId == studentId && c.LevelId == levelId, ct);
        var earned = Data.Value.LevelXp + (request.Mistakes == 0 ? Data.Value.PerfectBonusXp : 0);
        _db.PathLevelCompletions.Add(new PathLevelCompletion
        {
            StudentId = studentId,
            LevelId = levelId,
            XpEarned = earned,
            Mistakes = request.Mistakes,
            CompletedAt = DateTime.UtcNow
        });
        RegisterActivity(await _db.Students.FirstAsync(s => s.Id == studentId, ct));
        await _db.SaveChangesAsync(ct);

        var xpAfter = xpBefore + earned;
        return new PathLevelResultDto
        {
            XpEarned = earned,
            TotalXp = xpAfter,
            IsFirstCompletion = isFirst,
            NewlyUnlockedLevelIds = Data.Value.Sections
                .SelectMany(s => s.Levels)
                .Where(l => l.RequiredXp > xpBefore && l.RequiredXp <= xpAfter)
                .Select(l => l.Id)
                .ToList()
        };
    }

    // ---------------- helpers ----------------

    private async Task<List<(int LevelId, int Xp)>> RunsAsync(Guid studentId, CancellationToken ct) =>
        (await _db.PathLevelCompletions.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .Select(c => new { c.LevelId, c.XpEarned })
            .ToListAsync(ct))
        .Select(c => (c.LevelId, c.XpEarned))
        .ToList();

    /// <summary>Returns the student's XP, or throws when it is below what the level needs.</summary>
    private async Task<int> EnsureUnlockedAsync(Guid studentId, CatalogLevel level, CancellationToken ct)
    {
        var xp = await _db.PathLevelCompletions.Where(c => c.StudentId == studentId).SumAsync(c => (int?)c.XpEarned, ct) ?? 0;
        if (xp < level.RequiredXp)
        {
            throw new ForbiddenException(
                $"This level needs {level.RequiredXp} XP; the student has {xp} XP.",
                "path_level_locked",
                new Dictionary<string, string>
                {
                    ["required"] = level.RequiredXp.ToString(),
                    ["current"] = xp.ToString(),
                    ["missing"] = (level.RequiredXp - xp).ToString()
                });
        }
        return xp;
    }

    private static (CatalogSection Section, CatalogLevel Level) Find(int levelId)
    {
        foreach (var s in Data.Value.Sections)
        {
            var l = s.Levels.FirstOrDefault(x => x.Id == levelId);
            if (l is not null) return (s, l);
        }
        throw new NotFoundException("PathLevel", levelId);
    }

    /// <summary>One catalog level, flattened: used to compute progress from finished levels.</summary>
    internal sealed record LevelInfo(int Id, string Cefr, string TitleEn, int ExerciseCount);

    private static readonly Lazy<IReadOnlyList<LevelInfo>> LevelList = new(() =>
        Data.Value.Sections.SelectMany(s => s.Levels.Select(l => new LevelInfo(l.Id, s.Cefr, l.Title.En, l.Exercises.Count))).ToList());

    internal static IReadOnlyList<LevelInfo> Levels => LevelList.Value;

    private static Catalog LoadCatalog()
    {
        var assembly = typeof(LearningPathService).Assembly;
        var name = assembly.GetManifestResourceNames().Single(n => n.EndsWith("learning-path.json", StringComparison.Ordinal));
        using var stream = assembly.GetManifestResourceStream(name)!;
        var catalog = JsonSerializer.Deserialize<Catalog>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidOperationException("Learning path catalog is empty.");
        var ids = catalog.Sections.SelectMany(s => s.Levels).Select(l => l.Id).ToList();
        if (ids.Count != ids.Distinct().Count()) throw new InvalidOperationException("Learning path catalog has duplicate level ids.");
        return catalog;
    }

    private sealed record Catalog(int LevelXp, int PerfectBonusXp, List<CatalogSection> Sections);
    private sealed record CatalogSection(string Key, string Cefr, string Name, CatalogText Subtitle, string Color, string Shadow, List<CatalogLevel> Levels);
    private sealed record CatalogLevel(int Id, string Emoji, CatalogText Title, int RequiredXp, List<JsonElement> Exercises);
    private sealed record CatalogText(string En, string Tg, string Ru)
    {
        public LocalizedTextDto ToDto() => new() { En = En, Tg = Tg, Ru = Ru };
    }
}
