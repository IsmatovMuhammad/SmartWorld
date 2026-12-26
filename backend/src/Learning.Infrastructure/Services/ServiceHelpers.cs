using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;

namespace Learning.Infrastructure.Services;

internal static class ServiceHelpers
{
    public static string Required(string? value, string field, int maxLength = 200)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw ValidationException.Field(field, "required", $"{field} is required.");
        }
        if (trimmed.Length > maxLength)
        {
            throw ValidationException.Field(field, "too_long", $"{field} must be at most {maxLength} characters.",
                new Dictionary<string, string> { ["max"] = maxLength.ToString() });
        }
        return trimmed;
    }

    public static string? Optional(string? value, int maxLength = 500)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > maxLength ? trimmed[..maxLength] : trimmed;
    }

    private static readonly System.Text.RegularExpressions.Regex PhonePattern = new(@"^\+?[0-9][0-9 ()\-]{3,28}$");

    /// <summary>An optional phone number: digits, an optional leading +, spaces, dashes and brackets; 5 to 30 characters.</summary>
    public static string? Phone(string? value, string field = "PhoneNumber")
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        if (!PhonePattern.IsMatch(trimmed) || trimmed.Count(char.IsDigit) < 5)
            throw ValidationException.Field(field, "phone_invalid", "Enter a phone number: digits, +, spaces or dashes.");
        return trimmed;
    }

    public static ValidationException IdentityErrors(IdentityResult result) =>
        new(result.Errors
            .GroupBy(e => e.Code)
            .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()),
            "identity." + (result.Errors.FirstOrDefault()?.Code ?? "Unknown"));

    public static async Task<Guid> GetStudentIdAsync(AppDbContext db, Guid userId, CancellationToken ct)
    {
        var id = await db.Students.Where(s => s.UserId == userId).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);
        return id ?? throw new ForbiddenException("Student profile not found for the current user.", "student_profile_missing");
    }

    /// <summary>
    /// Inside a transaction: other requests that change the same student wait here until this one is finished,
    /// so two payments or two clicks at the same moment are handled one after the other.
    /// </summary>
    public static Task LockStudentAsync(AppDbContext db, Guid studentId, CancellationToken ct) =>
        db.Database.ExecuteSqlAsync($"""SELECT 1 FROM students WHERE "Id" = {studentId} FOR UPDATE""", ct);

    /// <summary>The branch of a student who has not chosen one: the headquarters, or any active branch.</summary>
    public static Task<Guid?> DefaultBranchIdAsync(AppDbContext db, CancellationToken ct) =>
        db.Branches
            .Where(b => b.IsActive)
            .OrderByDescending(b => b.IsHeadquarters)
            .Select(b => (Guid?)b.Id)
            .FirstOrDefaultAsync(ct);

    /// <summary>Closes the user's open sessions: every device has to sign in again.</summary>
    public static Task CloseSessionsAsync(AppDbContext db, Guid userId, string? exceptToken, CancellationToken ct) =>
        db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.Token != exceptToken)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, DateTime.UtcNow), ct);

    public static void Audit(AppDbContext db, Actor actor, string action, string entityName, Guid? entityId, object? details = null)
    {
        db.AuditLogs.Add(new AuditLog
        {
            UserId = actor.UserId,
            UserEmail = actor.Email,
            Action = action,
            EntityName = entityName,
            EntityId = entityId?.ToString(),
            NewValuesJson = details is null ? null : JsonSerializer.Serialize(details),
            IpAddress = actor.IpAddress,
            Timestamp = DateTime.UtcNow
        });
    }

    public static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    /// <summary>Registers real learning activity for today and updates the streak.</summary>
    public static void RegisterActivity(Student student)
    {
        var today = Today;
        if (student.LastActivityDate == today) return;

        student.CurrentStreak = student.LastActivityDate == today.AddDays(-1) ? student.CurrentStreak + 1 : 1;
        student.LongestStreak = Math.Max(student.LongestStreak, student.CurrentStreak);
        student.LastActivityDate = today;
    }

    /// <summary>A streak is only "current" if the last activity was today or yesterday.</summary>
    public static int EffectiveStreak(int currentStreak, DateOnly? lastActivity) =>
        lastActivity.HasValue && lastActivity.Value >= Today.AddDays(-1) ? currentStreak : 0;
}
