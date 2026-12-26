using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Ai;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class LessonExampleService : ILessonExampleService
{
    /// <summary>
    /// One lock per lesson and language (and per voice file): when a whole group opens a new lesson at once, the AI writes
    /// one example and the others wait for it.
    /// </summary>
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();

    private readonly AppDbContext _db;
    private readonly IAiService _ai;
    private readonly ILessonCourseService _lessons;
    private readonly IAiUsageService _aiUsage;
    private readonly string _voicesDir;

    public LessonExampleService(AppDbContext db, IAiService ai, ILessonCourseService lessons, IAiUsageService aiUsage, IConfiguration configuration)
    {
        _db = db;
        _ai = ai;
        _lessons = lessons;
        _aiUsage = aiUsage;
        // Next to the lesson files, see LessonCourseService.
        var configured = configuration["Uploads:Path"];
        var path = string.IsNullOrWhiteSpace(configured) ? Path.Combine("App_Data", "uploads") : configured;
        _voicesDir = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), path, "example-voices"));
    }

    // ---------------- Admin ----------------

    public async Task<LessonExampleDto?> GetAsync(Guid lessonId, string language, CancellationToken ct = default)
    {
        var example = await FindAsync(lessonId, Language(language), ct);
        return example is null ? null : ToDto(example);
    }

    public Task<LessonExampleDto> GenerateAsync(Guid lessonId, string language, Actor actor, CancellationToken ct = default) =>
        LockedAsync($"{lessonId}:{Language(language)}", ct, () => WriteAsync(lessonId, Language(language), actor));

    public async Task DeleteAsync(Guid lessonId, string language, Actor actor, CancellationToken ct = default)
    {
        var example = await FindAsync(lessonId, Language(language), ct)
            ?? throw new NotFoundException("Example", lessonId);
        // Soft delete by hand: Remove() would also mark the steps inside the JSON column as deleted, and EF Core
        // cannot save them once AppDbContext turns the delete into an update.
        example.IsDeleted = true;
        example.DeletedAt = DateTime.UtcNow;
        Audit(_db, actor, "Delete", "LessonExample", example.Id, new { example.LessonId, example.Language });
        await _db.SaveChangesAsync(ct);
        DeleteVoices(example.LessonId, example.Language);
    }

    // ---------------- Student ----------------

    public async Task<LessonExampleDto> OpenForStudentAsync(Guid userId, Guid lessonId, string language, CancellationToken ct = default)
    {
        await _lessons.EnsureLessonOpenAsync(userId, lessonId, ct);
        return await GetAsync(lessonId, language, ct)
            ?? await LockedAsync($"{lessonId}:{Language(language)}", ct, async () =>
                // Another student may have made the AI write it while this one waited.
                await GetAsync(lessonId, language, ct) ?? await WriteAsync(lessonId, Language(language), actor: null));
    }

    public async Task<AiChatResponse> AskAsync(Guid? studentUserId, Guid lessonId, AskLessonExampleRequest request, CancellationToken ct = default)
    {
        if (studentUserId is { } id) await _lessons.EnsureLessonOpenAsync(id, lessonId, ct);
        var example = await GetAsync(lessonId, request.Language, ct)
            ?? throw new NotFoundException("Example", lessonId);
        if (studentUserId is not { } userId) return await _ai.ExplainExampleAsync(example, request, ct);

        await _aiUsage.UseAsync(userId, ct);
        try
        {
            return await _ai.ExplainExampleAsync(example, request, ct);
        }
        catch
        {
            // No answer: the student does not pay for it with today's limit.
            await _aiUsage.ReturnAsync(userId, CancellationToken.None);
            throw;
        }
    }

    public async Task<LessonFileContent> GetVoiceAsync(Guid? studentUserId, Guid lessonId, string language, CancellationToken ct = default)
    {
        if (studentUserId is { } userId) await _lessons.EnsureLessonOpenAsync(userId, lessonId, ct);
        var example = await GetAsync(lessonId, language, ct);
        if (example is null) throw new NotFoundException("Example", lessonId);

        // The name depends on the text, so a changed explanation can never be read with an old voice.
        // All steps in one request: Gemini's free key allows only 10 voices a day, and one recording keeps one tone.
        var text = string.Join("\n<long pause>\n", example.Steps.Select(s => s.Text));
        var name = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text)))[..32];
        var dir = VoicesDir(lessonId, example.Language);
        var file = Path.Combine(dir, name + ".wav");
        if (!File.Exists(file))
            await LockedAsync($"voice:{file}", ct, async () =>
            {
                if (File.Exists(file)) return true;
                // No cancellation: if the page is closed meanwhile, the voice is still saved for the others.
                var sound = await _ai.SpeakAsync(text, example.Language, CancellationToken.None);
                Directory.CreateDirectory(dir);
                await File.WriteAllBytesAsync(file + ".tmp", sound, CancellationToken.None);
                File.Move(file + ".tmp", file, overwrite: true);
                return true;
            });
        return new LessonFileContent(File.OpenRead(file), name + ".wav", "audio/wav");
    }

    // ---------------- Helpers ----------------

    private string VoicesDir(Guid lessonId, string language) => Path.Combine(_voicesDir, lessonId.ToString("N"), language);

    /// <summary>The old explanation is gone, so its voice is not needed. A file somebody is listening to right now stays.</summary>
    private void DeleteVoices(Guid lessonId, string language)
    {
        var dir = VoicesDir(lessonId, language);
        if (!Directory.Exists(dir)) return;
        foreach (var file in Directory.GetFiles(dir))
        {
            try
            {
                File.Delete(file);
            }
            catch (IOException)
            {
                // In use: it takes a little space, nothing else.
            }
        }
    }

    private static async Task<T> LockedAsync<T>(string key, CancellationToken ct, Func<Task<T>> work)
    {
        var gate = Locks.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            return await work();
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>
    /// The AI writes the example and it is saved. It has no cancellation token on purpose: if the student closes
    /// the page meanwhile, the finished example is still saved for everyone.
    /// </summary>
    private async Task<LessonExampleDto> WriteAsync(Guid lessonId, string language, Actor? actor)
    {
        // An admin can wait for a better example; a student is waiting on the screen (actor is null), so quickly.
        var draft = await _ai.WriteLessonExampleAsync(lessonId, language, deep: actor is not null, CancellationToken.None);
        var example = await FindAsync(lessonId, language, CancellationToken.None);
        if (example is null)
        {
            example = new LessonExample { LessonId = lessonId, Language = language };
            _db.LessonExamples.Add(example);
        }
        example.CodeLanguage = draft.CodeLanguage;
        example.Setup = draft.Setup;
        example.Code = draft.Code;
        example.Steps = draft.Steps
            .Select(s => new LessonExampleStep { FirstLine = s.FirstLine, LastLine = s.LastLine, Text = s.Text })
            .ToList();
        if (actor is not null)
            Audit(_db, actor, "Create", "LessonExample", example.Id, new { example.LessonId, example.Language });
        await _db.SaveChangesAsync(CancellationToken.None);
        DeleteVoices(lessonId, language);
        return ToDto(example);
    }

    private Task<LessonExample?> FindAsync(Guid lessonId, string language, CancellationToken ct) =>
        _db.LessonExamples.FirstOrDefaultAsync(e => e.LessonId == lessonId && e.Language == language, ct);

    private static string Language(string? value) => value?.Trim().ToLowerInvariant() is "en" or "tg" ? value.Trim().ToLowerInvariant() : "ru";

    private static LessonExampleDto ToDto(LessonExample e) => new()
    {
        LessonId = e.LessonId,
        Language = e.Language,
        CodeLanguage = e.CodeLanguage,
        Setup = e.Setup,
        Code = e.Code,
        Steps = e.Steps.Select(s => new LessonExampleStepDto { FirstLine = s.FirstLine, LastLine = s.LastLine, Text = s.Text }).ToList()
    };
}
