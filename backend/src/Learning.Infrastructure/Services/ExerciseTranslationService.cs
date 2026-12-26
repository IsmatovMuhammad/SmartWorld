using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Ai;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;

namespace Learning.Infrastructure.Services;

public class ExerciseTranslationService : IExerciseTranslationService
{
    private static readonly string[] Languages = ["ru", "en", "tg"];
    /// <summary>One lock per lesson and language: when a whole group asks at once, the AI translates once.</summary>
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();

    private readonly AppDbContext _db;
    private readonly IAiService _ai;
    private readonly ILessonCourseService _lessons;

    public ExerciseTranslationService(AppDbContext db, IAiService ai, ILessonCourseService lessons)
    {
        _db = db;
        _ai = ai;
        _lessons = lessons;
    }

    public async Task<List<ExerciseTranslationDto>> GetAsync(Guid? studentUserId, Guid lessonId, string language, CancellationToken ct = default)
    {
        if (!Languages.Contains(language))
            throw ValidationException.Field("Language", "invalid_input", "This language is not supported.");
        if (studentUserId is { } userId) await _lessons.EnsureLessonOpenAsync(userId, lessonId, ct);

        var saved = await SavedAsync(lessonId, language, ct);
        if ((await MissingAsync(lessonId, language, ct)).Count == 0) return saved;

        var gate = Locks.GetOrAdd($"{lessonId}:{language}", _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            // Another student may have made the AI translate them while this one waited.
            var missing = await MissingAsync(lessonId, language, ct);
            if (missing.Count > 0) await TranslateAsync(missing, language);
            return await SavedAsync(lessonId, language, ct);
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>No cancellation on purpose: if the student closes the page, the translation is still saved for everyone.</summary>
    private async Task TranslateAsync(List<ExerciseToTranslate> tasks, string language)
    {
        var translations = await _ai.TranslateExercisesAsync(tasks, language, CancellationToken.None);
        _db.ExerciseTranslations.AddRange(translations.Select(x => new ExerciseTranslation
        {
            ExerciseId = x.ExerciseId,
            Language = language,
            Prompt = x.Prompt,
            Hint = x.Hint,
            Answers = x.Answers
        }));
        await _db.SaveChangesAsync(CancellationToken.None);
    }

    private Task<List<ExerciseTranslationDto>> SavedAsync(Guid lessonId, string language, CancellationToken ct) =>
        _db.ExerciseTranslations.AsNoTracking()
            .Where(x => x.Exercise.LessonId == lessonId && x.Language == language)
            .Select(x => new ExerciseTranslationDto(x.ExerciseId, x.Prompt, x.Hint, x.Answers))
            .ToListAsync(ct);

    private Task<List<ExerciseToTranslate>> MissingAsync(Guid lessonId, string language, CancellationToken ct) =>
        _db.CourseLessonExercises.AsNoTracking()
            .Where(e => e.LessonId == lessonId && !_db.ExerciseTranslations.Any(x => x.ExerciseId == e.Id && x.Language == language))
            .OrderBy(e => e.OrderIndex)
            .Select(e => new ExerciseToTranslate(e.Id, e.Kind, e.Prompt, e.Hint, e.Solution, e.Setup))
            .ToListAsync(ct);
}
