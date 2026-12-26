using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Practice;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>Stores the student's "Words" progress and the Leo practice conversation.</summary>
public class PracticeService : IPracticeService
{
    /// <summary>Days until a word comes back, by box: the better it is known, the later.</summary>
    private static readonly int[] BoxDays = [0, 1, 3, 7, 14, 30];
    private const int MaxPracticeDays = 400;
    private const int MaxLeoMessages = 200;

    private readonly AppDbContext _db;

    public PracticeService(AppDbContext db) => _db = db;

    // ---------- Words ----------

    public async Task<WordsProgressDto> GetWordsAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await BuildWordsAsync(studentId, ct);
    }

    private async Task<WordsProgressDto> BuildWordsAsync(Guid studentId, CancellationToken ct)
    {
        var cards = await _db.WordCards.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .Select(c => new { c.Word, c.Box, c.DueDate })
            .ToListAsync(ct);
        var days = await _db.WordPracticeDays.AsNoTracking()
            .Where(d => d.StudentId == studentId)
            .OrderByDescending(d => d.Day)
            .Take(MaxPracticeDays)
            .Select(d => d.Day)
            .ToListAsync(ct);

        return new WordsProgressDto
        {
            Cards = cards.ToDictionary(c => c.Word, c => new WordCardStateDto { Box = c.Box, Due = c.DueDate.ToString("yyyy-MM-dd") }),
            Days = days.OrderBy(d => d).Select(d => d.ToString("yyyy-MM-dd")).ToList()
        };
    }

    /// <summary>The student's local date if it is plausible (within a day of UTC), otherwise the server date.</summary>
    private static DateOnly LocalToday(string? clientDate)
    {
        var utc = Today;
        if (DateOnly.TryParseExact(clientDate?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) &&
            d >= utc.AddDays(-1) && d <= utc.AddDays(1))
            return d;
        return utc;
    }

    public async Task<WordsProgressDto> AnswerWordAsync(Guid userId, AnswerWordRequest request, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var word = Required(request.Word, "Word", 100);
        var today = LocalToday(request.Today);

        // Answers sent at the same moment (two tabs) are counted one after the other.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);

        var card = await _db.WordCards.IgnoreQueryFilters()
            .FirstOrDefaultAsync(c => c.StudentId == student.Id && c.Word == word, ct);
        if (card is null)
        {
            card = new WordCard { StudentId = student.Id, Word = word };
            _db.WordCards.Add(card);
        }
        else if (card.IsDeleted)
        {
            card.IsDeleted = false;
            card.DeletedAt = null;
            card.Box = 0;
        }

        card.Box = request.Known ? Math.Min(card.Box + 1, BoxDays.Length - 1) : 0;
        card.DueDate = today.AddDays(BoxDays[card.Box]);
        if (request.Known) card.TimesKnown++; else card.TimesForgotten++;

        var practisedToday = await _db.WordPracticeDays.IgnoreQueryFilters()
            .AnyAsync(d => d.StudentId == student.Id && d.Day == today, ct);
        if (!practisedToday)
            _db.WordPracticeDays.Add(new WordPracticeDay { StudentId = student.Id, Day = today });

        RegisterActivity(student);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await BuildWordsAsync(student.Id, ct);
    }

    public async Task<WordsProgressDto> ImportWordsAsync(Guid userId, WordsProgressDto progress, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        if (await _db.WordCards.IgnoreQueryFilters().AnyAsync(c => c.StudentId == studentId, ct))
            return await BuildWordsAsync(studentId, ct);

        var today = Today;
        foreach (var (word, state) in progress.Cards.Take(5000))
        {
            var w = word?.Trim();
            if (string.IsNullOrEmpty(w) || w.Length > 100 || state is null) continue;
            var box = Math.Clamp(state.Box, 0, BoxDays.Length - 1);
            var due = DateOnly.TryParseExact(state.Due, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
                ? d : today;
            if (due > today.AddDays(BoxDays[^1])) due = today.AddDays(BoxDays[^1]);
            _db.WordCards.Add(new WordCard { StudentId = studentId, Word = w, Box = box, DueDate = due });
        }

        var days = progress.Days
            .Select(x => DateOnly.TryParseExact(x, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? d : (DateOnly?)null)
            .Where(d => d is not null && d <= today.AddDays(1))
            .Select(d => d!.Value)
            .Distinct()
            .OrderByDescending(d => d)
            .Take(MaxPracticeDays);
        var existingDays = (await _db.WordPracticeDays.IgnoreQueryFilters()
            .Where(x => x.StudentId == studentId).Select(x => x.Day).ToListAsync(ct)).ToHashSet();
        foreach (var day in days.Where(d => !existingDays.Contains(d)))
            _db.WordPracticeDays.Add(new WordPracticeDay { StudentId = studentId, Day = day });

        // Two tabs may import at the same time; the unique index then rejects the second one.
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            _db.ChangeTracker.Clear();
        }
        return await BuildWordsAsync(studentId, ct);
    }

    // ---------- Leo chat ----------

    public async Task<List<LeoChatMessageDto>> GetLeoChatAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var rows = await _db.LeoChatEntries.AsNoTracking()
            .Where(e => e.StudentId == studentId)
            .OrderByDescending(e => e.CreatedAt)
            .Take(MaxLeoMessages)
            .Select(e => new LeoChatMessageDto { Id = e.Id, Role = e.Role, Content = e.Content, Say = e.Say, CreatedAt = e.CreatedAt })
            .ToListAsync(ct);
        rows.Reverse();
        return rows;
    }

    public async Task<List<LeoChatMessageDto>> AppendLeoChatAsync(Guid userId, AppendLeoMessagesRequest request, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        if (request.Messages.Count is 0 or > 10)
            throw ValidationException.Field("Messages", "required", "Send from 1 to 10 messages.");

        // Keep the given order even though all rows are saved in one go.
        var time = DateTime.UtcNow;
        var added = new List<LeoChatEntry>();
        foreach (var m in request.Messages)
        {
            var role = m.Role?.Trim().ToLowerInvariant();
            if (role is not ("user" or "assistant"))
                throw ValidationException.Field("Role", "invalid_input", "Role must be 'user' or 'assistant'.");
            var entry = new LeoChatEntry
            {
                StudentId = studentId,
                Role = role,
                Content = Required(m.Content, "Content", 4000),
                Say = Optional(m.Say, 4000),
                CreatedAt = time
            };
            time = time.AddTicks(10);
            added.Add(entry);
        }
        _db.LeoChatEntries.AddRange(added);
        await _db.SaveChangesAsync(ct);

        // SaveChanges stamps CreatedAt itself; restore the order-preserving offsets.
        for (var i = 0; i < added.Count; i++)
            added[i].CreatedAt = added[0].CreatedAt.AddTicks(i * 10);
        if (added.Count > 1) await _db.SaveChangesAsync(ct);

        return added.Select(e => new LeoChatMessageDto { Id = e.Id, Role = e.Role, Content = e.Content, Say = e.Say, CreatedAt = e.CreatedAt }).ToList();
    }

    public async Task ClearLeoChatAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var now = DateTime.UtcNow;
        await _db.LeoChatEntries
            .Where(e => e.StudentId == studentId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.IsDeleted, true).SetProperty(e => e.DeletedAt, now).SetProperty(e => e.UpdatedAt, now), ct);
    }
}
