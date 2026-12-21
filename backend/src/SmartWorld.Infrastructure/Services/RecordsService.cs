using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;
using SmartWorld.Domain.Entities;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>Read-only, role-scoped views. Students see only their own records, teachers only their groups.</summary>
public class RecordsService : IRecordsService
{
    private readonly AppDbContext _db;

    public RecordsService(AppDbContext db) => _db = db;

    private async Task<IQueryable<Group>> ScopedGroupsAsync(Actor actor, CancellationToken ct)
    {
        switch (actor.Role)
        {
            case Roles.Teacher:
            {
                var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
                return _db.Groups.Where(g => g.TeacherId == teacherId);
            }
            case Roles.Student:
            {
                var studentId = await GetStudentIdAsync(_db, actor.UserId, ct);
                return _db.Groups.Where(g => g.GroupStudents.Any(gs => gs.StudentId == studentId && gs.IsActive));
            }
            default:
                return _db.Groups;
        }
    }

    public async Task<List<HomeworkRecordDto>> GetHomeworkAsync(Actor actor, CancellationToken ct = default)
    {
        var groups = await ScopedGroupsAsync(actor, ct);
        var groupIds = groups.Select(g => g.Id);
        Guid? studentId = actor.Role == Roles.Student ? await GetStudentIdAsync(_db, actor.UserId, ct) : null;

        var rows = await _db.Homeworks.AsNoTracking()
            .Where(h => groupIds.Contains(h.GroupId))
            .OrderByDescending(h => h.DueDate)
            .Select(h => new
            {
                h.Id, h.Title, h.Description, h.GroupId, GroupName = h.Group.Name, h.DueDate, h.MaxScore, h.QuestionsJson,
                SubmissionsCount = _db.HomeworkSubmissions.Count(s => s.HomeworkId == h.Id),
                Submission = studentId == null ? null : _db.HomeworkSubmissions
                    .Where(s => s.HomeworkId == h.Id && s.StudentId == studentId)
                    .Select(s => new { s.Status, s.Score, s.AnswerText, s.AnswersJson, s.TeacherFeedback })
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        return rows.Select(h => new HomeworkRecordDto
        {
            Id = h.Id,
            Title = h.Title,
            Description = h.Description,
            GroupId = h.GroupId,
            GroupName = h.GroupName,
            DueDate = h.DueDate,
            MaxScore = h.MaxScore,
            SubmissionsCount = h.SubmissionsCount,
            Status = studentId == null ? null : h.Submission?.Status.ToString() ?? "Assigned",
            Score = h.Submission?.Score,
            AnswerText = h.Submission?.AnswerText,
            TeacherFeedback = h.Submission?.TeacherFeedback,
            Levels = HomeworkQuestions.View(HomeworkQuestions.Levels(h.QuestionsJson), HomeworkQuestions.Progress(h.Submission?.AnswersJson), teacher: studentId == null),
            LevelsTotal = HomeworkQuestions.Levels(h.QuestionsJson).Count,
            LevelsDone = HomeworkQuestions.DoneCount(HomeworkQuestions.Levels(h.QuestionsJson), HomeworkQuestions.Progress(h.Submission?.AnswersJson))
        }).ToList();
    }

    public async Task<List<ExamRecordDto>> GetExamsAsync(Actor actor, CancellationToken ct = default)
    {
        IQueryable<Exam> q = _db.Exams.AsNoTracking();
        Guid? studentId = null;
        if (actor.Role == Roles.Teacher)
        {
            var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
            q = q.Where(e => e.TeacherId == teacherId);
        }
        else if (actor.Role == Roles.Student)
        {
            studentId = await GetStudentIdAsync(_db, actor.UserId, ct);
            var groupIds = (await ScopedGroupsAsync(actor, ct)).Select(g => g.Id);
            q = q.Where(e => e.IsPublished && e.GroupId != null && groupIds.Contains(e.GroupId.Value));
        }

        var rows = await q.OrderByDescending(e => e.ScheduledAt)
            .Select(e => new
            {
                e.Id, e.Title, CourseTitle = e.Course.Title, e.GroupId, GroupName = e.Group != null ? e.Group.Name : null,
                e.Description, e.PassingScorePercent, ResultsCount = _db.ExamResults.Count(r => r.ExamId == e.Id),
                e.Type, e.DurationMinutes, e.ScheduledAt,
                Result = studentId == null ? null : _db.ExamResults
                    .Where(r => r.ExamId == e.Id && r.StudentId == studentId)
                    .Select(r => new { r.Percentage, r.IsPassed })
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        return rows.Select(e => new ExamRecordDto
        {
            Id = e.Id,
            Title = e.Title,
            CourseTitle = e.CourseTitle,
            GroupId = e.GroupId,
            GroupName = e.GroupName,
            Description = e.Description,
            PassingScorePercent = e.PassingScorePercent,
            ResultsCount = e.ResultsCount,
            Type = e.Type.ToString(),
            DurationMinutes = e.DurationMinutes,
            ScheduledAt = e.ScheduledAt,
            Percentage = e.Result?.Percentage,
            IsPassed = e.Result?.IsPassed
        }).ToList();
    }

    public async Task<List<ExpenseRecordDto>> GetExpensesAsync(CancellationToken ct = default)
    {
        var rows = await _db.Expenses.AsNoTracking().Include(e => e.Branch).OrderByDescending(e => e.ExpenseDate).ToListAsync(ct);
        return rows.Select(e => new ExpenseRecordDto
        {
            Id = e.Id,
            BranchId = e.BranchId,
            BranchName = e.Branch?.Name,
            Title = e.Title,
            Category = e.Category.ToString(),
            Amount = e.Amount,
            ExpenseDate = e.ExpenseDate,
            Description = e.Description
        }).ToList();
    }

    public async Task<List<AuditLogRecordDto>> GetAuditLogsAsync(CancellationToken ct = default) =>
        await _db.AuditLogs.AsNoTracking()
            .OrderByDescending(a => a.Timestamp)
            .Take(500)
            .Select(a => new AuditLogRecordDto
            {
                Id = a.Id,
                UserEmail = a.UserEmail,
                Action = a.Action,
                EntityName = a.EntityName,
                EntityId = a.EntityId,
                Summary = a.NewValuesJson,
                IpAddress = a.IpAddress,
                Timestamp = a.Timestamp
            })
            .ToListAsync(ct);

    public async Task<SystemSettingRecordDto> UpdateSettingAsync(Guid id, string value, Actor actor, CancellationToken ct = default)
    {
        var s = await _db.SystemSettings.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new SmartWorld.Domain.Exceptions.NotFoundException("Setting", id);
        value = value?.Trim() ?? string.Empty;
        if (s.Key == PaymentService.SomoniPerCoinKey &&
            !(decimal.TryParse(value, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var rate) && rate > 0))
            throw SmartWorld.Domain.Exceptions.ValidationException.Field("Value", "rate_positive", "The rate must be a number greater than zero.");
        if (s.Key == PaymentService.GraceDaysKey &&
            !(int.TryParse(value, System.Globalization.NumberStyles.Integer, System.Globalization.CultureInfo.InvariantCulture, out var days) && days is >= 0 and <= 31))
            throw SmartWorld.Domain.Exceptions.ValidationException.Field("Value", "grace_range", "Grace days must be a whole number from 0 to 31.");
        if (value.Length == 0 || value.Length > 2000)
            throw SmartWorld.Domain.Exceptions.ValidationException.Field("Value", "required", "Value is required.");
        s.Value = value;
        ServiceHelpers.Audit(_db, actor, "UpdateSetting", "SystemSetting", s.Id, new { s.Key, s.Value });
        await _db.SaveChangesAsync(ct);
        return new SystemSettingRecordDto { Id = s.Id, Key = s.Key, Value = s.Value, Category = s.Category, Description = s.Description };
    }

    public async Task<List<SystemSettingRecordDto>> GetSettingsAsync(CancellationToken ct = default) =>
        await _db.SystemSettings.AsNoTracking()
            .OrderBy(s => s.Category).ThenBy(s => s.Key)
            .Select(s => new SystemSettingRecordDto
            {
                Id = s.Id,
                Key = s.Key,
                Value = s.Value,
                Category = s.Category,
                Description = s.Description
            })
            .ToListAsync(ct);

    // ---------------- Student coins (SuperAdmin) ----------------

    public async Task<List<StudentCoinsDto>> SearchStudentCoinsAsync(string? query, string? field, CancellationToken ct = default)
    {
        var q = (query ?? string.Empty).Trim().ToLower();
        if (q.Length < 2) return [];
        var rate = await PaymentService.GetRateAsync(_db, ct);
        var source = from st in _db.Students.AsNoTracking()
                     join u in _db.Users on st.UserId equals u.Id
                     select new { st.Id, st.FirstName, st.LastName, u.Email, st.TotalCoins };
        source = (field ?? "firstName").ToLowerInvariant() switch
        {
            "lastname" => source.Where(x => x.LastName.ToLower().Contains(q)),
            "email" => source.Where(x => x.Email != null && x.Email.ToLower().Contains(q)),
            _ => source.Where(x => x.FirstName.ToLower().Contains(q)),
        };
        var rows = await source.OrderBy(x => x.FirstName).ThenBy(x => x.LastName).Take(20).ToListAsync(ct);
        return rows.Select(r => Coins(r.Id, r.FirstName + " " + r.LastName, r.Email ?? string.Empty, r.TotalCoins, rate)).ToList();
    }

    public async Task<StudentCoinsDto> ResetStudentCoinsAsync(Guid studentId, Actor actor, CancellationToken ct = default)
    {
        var student = await _db.Students.FirstOrDefaultAsync(x => x.Id == studentId, ct)
            ?? throw new SmartWorld.Domain.Exceptions.NotFoundException("Student", studentId);
        var email = await _db.Users.Where(u => u.Id == student.UserId).Select(u => u.Email).FirstOrDefaultAsync(ct) ?? string.Empty;
        var rate = await PaymentService.GetRateAsync(_db, ct);
        var before = student.TotalCoins;
        if (before != 0)
        {
            student.TotalCoins = 0;
            _db.CoinTransactions.Add(new CoinTransaction
            {
                StudentId = student.Id,
                Amount = -before,
                Type = SmartWorld.Domain.Enums.CoinTransactionType.Adjustment,
                Description = $"Coins reset by SuperAdmin ({before} coins = {before * rate} somoni)",
                BalanceAfter = 0,
            });
            Audit(_db, actor, "ResetCoins", "Student", student.Id, new { Coins = before, Somoni = before * rate });
            await _db.SaveChangesAsync(ct);
        }
        return Coins(student.Id, student.FirstName + " " + student.LastName, email, 0, rate);
    }

    private static StudentCoinsDto Coins(Guid id, string name, string email, int coins, decimal rate) => new()
    {
        StudentId = id,
        FullName = name,
        Email = email,
        Coins = coins,
        SomoniPerCoin = rate,
        Somoni = Math.Round(coins * rate, 2),
    };
}
