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

    public async Task<List<ScheduleRecordDto>> GetSchedulesAsync(Actor actor, CancellationToken ct = default)
    {
        var groups = await ScopedGroupsAsync(actor, ct);
        var groupIds = groups.Select(g => g.Id);
        var rows = await _db.Schedules.AsNoTracking()
            .Where(s => s.IsActive && groupIds.Contains(s.GroupId))
            .Select(s => new
            {
                s.Id,
                GroupName = s.Group.Name,
                CourseTitle = s.Group.Course.Title,
                TeacherName = s.Group.Teacher.FirstName + " " + s.Group.Teacher.LastName,
                s.DayOfWeek,
                s.StartTime,
                s.EndTime,
                s.Room
            })
            .ToListAsync(ct);

        return rows
            .OrderBy(r => ((int)r.DayOfWeek + 6) % 7).ThenBy(r => r.StartTime)
            .Select(r => new ScheduleRecordDto
            {
                Id = r.Id,
                GroupName = r.GroupName,
                CourseTitle = r.CourseTitle,
                TeacherName = r.TeacherName,
                DayOfWeek = r.DayOfWeek.ToString(),
                StartTime = r.StartTime.ToString("HH:mm"),
                EndTime = r.EndTime.ToString("HH:mm"),
                Room = r.Room
            })
            .ToList();
    }

    public async Task<List<AttendanceRecordDto>> GetAttendanceAsync(Actor actor, CancellationToken ct = default)
    {
        IQueryable<Attendance> q = _db.Attendances.AsNoTracking();
        if (actor.Role == Roles.Student)
        {
            var studentId = await GetStudentIdAsync(_db, actor.UserId, ct);
            q = q.Where(a => a.StudentId == studentId);
        }
        else if (actor.Role == Roles.Teacher)
        {
            var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
            q = q.Where(a => a.TeacherId == teacherId);
        }

        var rows = await q.OrderByDescending(a => a.LessonDate)
            .Select(a => new
            {
                a.Id, a.LessonDate, a.StartTime, a.EndTime, GroupName = a.Group.Name,
                StudentName = a.Student.FirstName + " " + a.Student.LastName, a.Status, a.Note
            })
            .ToListAsync(ct);

        return rows.Select(a => new AttendanceRecordDto
        {
            Id = a.Id,
            LessonDate = a.LessonDate.ToString("yyyy-MM-dd"),
            TimeRange = $"{a.StartTime:HH:mm}–{a.EndTime:HH:mm}",
            GroupName = a.GroupName,
            StudentName = a.StudentName,
            Status = a.Status.ToString(),
            Note = a.Note
        }).ToList();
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
                h.Id, h.Title, h.Description, GroupName = h.Group.Name, h.DueDate, h.MaxScore,
                SubmissionsCount = _db.HomeworkSubmissions.Count(s => s.HomeworkId == h.Id),
                Submission = studentId == null ? null : _db.HomeworkSubmissions
                    .Where(s => s.HomeworkId == h.Id && s.StudentId == studentId)
                    .Select(s => new { s.Status, s.Score })
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        return rows.Select(h => new HomeworkRecordDto
        {
            Id = h.Id,
            Title = h.Title,
            Description = h.Description,
            GroupName = h.GroupName,
            DueDate = h.DueDate,
            MaxScore = h.MaxScore,
            SubmissionsCount = h.SubmissionsCount,
            Status = studentId == null ? null : h.Submission?.Status.ToString() ?? "Assigned",
            Score = h.Submission?.Score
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
                e.Id, e.Title, CourseTitle = e.Course.Title, GroupName = e.Group != null ? e.Group.Name : null,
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
            GroupName = e.GroupName,
            Type = e.Type.ToString(),
            DurationMinutes = e.DurationMinutes,
            ScheduledAt = e.ScheduledAt,
            Percentage = e.Result?.Percentage,
            IsPassed = e.Result?.IsPassed
        }).ToList();
    }

    public async Task<List<ExpenseRecordDto>> GetExpensesAsync(CancellationToken ct = default)
    {
        var rows = await _db.Expenses.AsNoTracking().OrderByDescending(e => e.ExpenseDate).ToListAsync(ct);
        return rows.Select(e => new ExpenseRecordDto
        {
            Id = e.Id,
            Title = e.Title,
            Category = e.Category.ToString(),
            Amount = e.Amount,
            ExpenseDate = e.ExpenseDate,
            Description = e.Description
        }).ToList();
    }

    public async Task<List<CertificateRecordDto>> GetMyCertificatesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await _db.Certificates.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .OrderByDescending(c => c.IssuedAt)
            .Select(c => new CertificateRecordDto
            {
                Id = c.Id,
                CertificateNumber = c.CertificateNumber,
                CourseTitle = c.Course.Title,
                LevelTag = c.Course.LevelTag,
                IssuedAt = c.IssuedAt,
                FinalScorePercent = c.FinalScorePercent
            })
            .ToListAsync(ct);
    }

    public async Task<List<MessageRecordDto>> GetMyMessagesAsync(Guid userId, CancellationToken ct = default) =>
        await (from m in _db.Messages.AsNoTracking()
               where m.SenderUserId == userId || m.ReceiverUserId == userId
               join s in _db.Users on m.SenderUserId equals s.Id
               join r in _db.Users on m.ReceiverUserId equals r.Id
               orderby m.CreatedAt descending
               select new MessageRecordDto
               {
                   Id = m.Id,
                   SenderName = s.FirstName + " " + s.LastName,
                   ReceiverName = r.FirstName + " " + r.LastName,
                   Content = m.Content,
                   IsIncoming = m.ReceiverUserId == userId,
                   IsRead = m.IsRead,
                   CreatedAt = m.CreatedAt
               }).Take(200).ToListAsync(ct);

    public async Task<List<NotificationRecordDto>> GetMyNotificationsAsync(Guid userId, CancellationToken ct = default)
    {
        var rows = await _db.Notifications.AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(100)
            .ToListAsync(ct);
        return rows.Select(n => new NotificationRecordDto
        {
            Id = n.Id,
            Title = n.Title,
            Body = n.Body,
            Type = n.Type.ToString(),
            IsRead = n.IsRead,
            CreatedAt = n.CreatedAt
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
}
