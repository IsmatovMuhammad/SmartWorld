using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Journal;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// The class journal. Every week has five lesson days (Monday to Friday): for each a student gets
/// attendance, a mark from 1 to 5 and a comment. At the end of the week the teacher adds a bonus and an exam.
/// Total = day marks + one point per day present + bonus + exam, at most 100.
/// </summary>
public class JournalService : IJournalService
{
    private const int MaxWeek = 104;
    private const int LessonDays = 5;
    public const int MaxDayScore = 5;
    public const int MaxExam = 70;
    public const int MaxBonus = 10;
    private const int MaxTotal = 100;

    private readonly AppDbContext _db;

    public JournalService(AppDbContext db) => _db = db;

    private static DateOnly MondayOf(DateOnly d) => d.AddDays(-(((int)d.DayOfWeek + 6) % 7));
    private static DateOnly WeekStart(DateOnly groupStart, int week) => MondayOf(groupStart).AddDays(7 * (week - 1));
    private static int CurrentWeekOf(DateOnly start) =>
        Math.Clamp((MondayOf(Today).DayNumber - MondayOf(start).DayNumber) / 7 + 1, 1, MaxWeek);
    private static List<DateOnly> DaysOf(DateOnly weekStart) => Enumerable.Range(0, LessonDays).Select(weekStart.AddDays).ToList();

    public static int? TotalOf(IEnumerable<(bool Present, int? Score)> days, int bonus, int? exam)
    {
        var list = days.ToList();
        if (list.Count == 0 && bonus == 0 && exam is null) return null;
        var total = list.Sum(d => d.Score ?? 0) + list.Count(d => d.Present) + bonus + (exam ?? 0);
        return Math.Min(total, MaxTotal);
    }

    private async Task<Group> OwnGroupAsync(Guid groupId, Actor actor, CancellationToken ct)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var group = await _db.Groups.AsNoTracking().FirstOrDefaultAsync(g => g.Id == groupId, ct)
            ?? throw new NotFoundException("Group", groupId);
        if (group.TeacherId != teacherId)
            throw new ForbiddenException("You can only work with your own groups.", "not_own_group");
        return group;
    }

    private Task<List<JournalStudentDto>> StudentsAsync(Guid groupId, CancellationToken ct) =>
        _db.GroupStudents.AsNoTracking()
            .Where(gs => gs.GroupId == groupId && gs.IsActive)
            .OrderBy(gs => gs.Student.FirstName).ThenBy(gs => gs.Student.LastName)
            .Select(gs => new JournalStudentDto { StudentId = gs.StudentId, Name = gs.Student.FirstName + " " + gs.Student.LastName })
            .ToListAsync(ct);

    // ---------- Teacher: all weeks (for the chart) ----------

    public async Task<GroupJournalDto> GetGroupJournalAsync(Guid groupId, Actor actor, CancellationToken ct = default)
    {
        var group = await OwnGroupAsync(groupId, actor, ct);
        var students = await StudentsAsync(group.Id, ct);
        var entries = await _db.JournalEntries.AsNoTracking()
            .Where(e => e.GroupId == group.Id)
            .OrderBy(e => e.WeekNumber)
            .Select(e => new JournalEntryDto { StudentId = e.StudentId, Week = e.WeekNumber, Score = e.Score, Comment = e.Comment })
            .ToListAsync(ct);

        return new GroupJournalDto
        {
            GroupId = group.Id,
            GroupName = group.Name,
            CurrentWeek = CurrentWeekOf(group.StartDate),
            Students = students,
            Entries = entries
        };
    }

    // ---------- Teacher: one week as a grid ----------

    public async Task<JournalWeekDto> GetWeekAsync(Guid groupId, int? week, Actor actor, CancellationToken ct = default)
    {
        var group = await OwnGroupAsync(groupId, actor, ct);
        var current = CurrentWeekOf(group.StartDate);
        var w = week ?? current;
        if (w < 1 || w > current)
            throw ValidationException.Field("Week", "invalid_week", $"Week must be between 1 and {current}.");
        return await BuildWeekAsync(group, w, current, ct);
    }

    private async Task<JournalWeekDto> BuildWeekAsync(Group group, int week, int current, CancellationToken ct)
    {
        var start = WeekStart(group.StartDate, week);
        var days = DaysOf(start);
        var end = days[^1];
        var students = await StudentsAsync(group.Id, ct);

        var dayRows = await _db.JournalDays.AsNoTracking()
            .Where(d => d.GroupId == group.Id && d.Date >= start && d.Date <= end)
            .ToListAsync(ct);
        var weekRows = await _db.JournalEntries.AsNoTracking()
            .Where(e => e.GroupId == group.Id && e.WeekNumber == week)
            .ToListAsync(ct);

        var rows = students.Select(s =>
        {
            var mine = dayRows.Where(d => d.StudentId == s.StudentId).ToList();
            var w = weekRows.FirstOrDefault(e => e.StudentId == s.StudentId);
            return new JournalRowDto
            {
                StudentId = s.StudentId,
                Name = s.Name,
                Days = days.Select(date =>
                {
                    var d = mine.FirstOrDefault(x => x.Date == date);
                    return new JournalDayDto { Date = date, Present = d?.Present ?? false, Score = d?.Score, Comment = d?.Comment };
                }).ToList(),
                Bonus = w?.Bonus ?? 0,
                Exam = w?.Exam,
                Total = w?.Score
            };
        }).ToList();

        return new JournalWeekDto
        {
            GroupId = group.Id,
            GroupName = group.Name,
            Week = week,
            CurrentWeek = current,
            WeekStart = start,
            Days = days,
            Today = Today,
            MaxDayScore = MaxDayScore,
            MaxExam = MaxExam,
            MaxBonus = MaxBonus,
            Rows = rows
        };
    }

    public async Task<JournalWeekDto> SaveWeekAsync(Guid groupId, int week, SaveJournalWeekRequest request, Actor actor, CancellationToken ct = default)
    {
        var group = await OwnGroupAsync(groupId, actor, ct);
        var current = CurrentWeekOf(group.StartDate);
        if (week < 1 || week > current)
            throw ValidationException.Field("Week", "invalid_week", $"Week must be between 1 and {current}.");

        var start = WeekStart(group.StartDate, week);
        var days = DaysOf(start).ToHashSet();
        var end = start.AddDays(LessonDays - 1);
        var memberIds = (await _db.GroupStudents.AsNoTracking()
                .Where(gs => gs.GroupId == groupId && gs.IsActive)
                .Select(gs => gs.StudentId)
                .ToListAsync(ct))
            .ToHashSet();

        var existingDays = await _db.JournalDays
            .Where(d => d.GroupId == groupId && d.Date >= start && d.Date <= end)
            .ToListAsync(ct);
        var existingWeeks = await _db.JournalEntries
            .Where(e => e.GroupId == groupId && e.WeekNumber == week)
            .ToListAsync(ct);

        foreach (var row in request.Rows.GroupBy(r => r.StudentId).Select(g => g.Last()))
        {
            if (!memberIds.Contains(row.StudentId))
                throw ValidationException.Field("StudentId", "not_group_member", "The student is not in this group.");
            if (row.Bonus is < 0 or > MaxBonus)
                throw ValidationException.Field("Bonus", "bonus_range", $"Bonus must be from 0 to {MaxBonus}.");
            if (row.Exam is < 0 or > MaxExam)
                throw ValidationException.Field("Exam", "exam_range", $"Exam must be from 0 to {MaxExam}.");

            var kept = new List<(bool Present, int? Score)>();
            foreach (var day in row.Days.GroupBy(d => d.Date).Select(g => g.Last()))
            {
                if (!days.Contains(day.Date))
                    throw ValidationException.Field("Date", "day_not_in_week", "The day is not a lesson day of this week.");
                if (day.Score is < 1 or > MaxDayScore)
                    throw ValidationException.Field("Score", "score_range", $"A mark must be from 1 to {MaxDayScore}.");
                var comment = Optional(day.Comment, 1000);
                var empty = !day.Present && day.Score is null && comment is null;
                if (!empty && day.Date > Today)
                    throw ValidationException.Field("Date", "day_in_future", "You cannot mark a day that has not come yet.");

                var entity = existingDays.FirstOrDefault(d => d.StudentId == row.StudentId && d.Date == day.Date);
                if (empty)
                {
                    if (entity is not null) _db.JournalDays.Remove(entity);
                    continue;
                }
                if (entity is null)
                {
                    entity = new JournalDay { GroupId = groupId, StudentId = row.StudentId, TeacherId = group.TeacherId, Date = day.Date };
                    _db.JournalDays.Add(entity);
                }
                entity.Present = day.Present;
                entity.Score = day.Score;
                entity.Comment = comment;
                kept.Add((day.Present, day.Score));
            }

            var total = TotalOf(kept, row.Bonus, row.Exam);
            var weekEntity = existingWeeks.FirstOrDefault(e => e.StudentId == row.StudentId);
            if (total is null)
            {
                if (weekEntity is not null) _db.JournalEntries.Remove(weekEntity);
                continue;
            }
            if (weekEntity is null)
            {
                weekEntity = new JournalEntry { GroupId = groupId, StudentId = row.StudentId, TeacherId = group.TeacherId, WeekNumber = week };
                _db.JournalEntries.Add(weekEntity);
            }
            weekEntity.Score = total.Value;
            weekEntity.Bonus = row.Bonus;
            weekEntity.Exam = row.Exam;
        }

        Audit(_db, actor, "SaveJournalWeek", "Group", groupId, new { week, Rows = request.Rows.Count });
        await _db.SaveChangesAsync(ct);
        return await BuildWeekAsync(group, week, current, ct);
    }

    // ---------- Student ----------

    public async Task<StudentJournalDto> GetMyJournalAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);

        var groups = await _db.GroupStudents.AsNoTracking()
            .Where(gs => gs.StudentId == studentId && gs.IsActive && gs.Group.IsActive)
            .OrderBy(gs => gs.JoinedAt)
            .Select(gs => new
            {
                gs.GroupId,
                GroupName = gs.Group.Name,
                gs.Group.StartDate,
                TeacherName = gs.Group.Teacher.FirstName + " " + gs.Group.Teacher.LastName
            })
            .ToListAsync(ct);

        var groupIds = groups.Select(g => g.GroupId).ToList();
        var weekRows = await _db.JournalEntries.AsNoTracking()
            .Where(e => groupIds.Contains(e.GroupId))
            .Select(e => new { e.GroupId, e.StudentId, e.WeekNumber, e.Score, e.Comment, e.Bonus, e.Exam })
            .ToListAsync(ct);
        var myDays = await _db.JournalDays.AsNoTracking()
            .Where(d => groupIds.Contains(d.GroupId) && d.StudentId == studentId)
            .ToListAsync(ct);

        var result = new List<StudentJournalGroupDto>();
        foreach (var g in groups)
        {
            var groupRows = weekRows.Where(r => r.GroupId == g.GroupId).ToList();
            var current = CurrentWeekOf(g.StartDate);
            var weeks = Enumerable.Range(1, current).Select(w =>
            {
                var ofWeek = groupRows.Where(r => r.WeekNumber == w).ToList();
                var mine = ofWeek.FirstOrDefault(r => r.StudentId == studentId);
                var start = WeekStart(g.StartDate, w);
                return new StudentJournalWeekDto
                {
                    Week = w,
                    WeekStart = start,
                    Score = mine?.Score,
                    Comment = mine?.Comment,
                    Bonus = mine?.Bonus ?? 0,
                    Exam = mine?.Exam,
                    Days = DaysOf(start).Select(date =>
                    {
                        var d = myDays.FirstOrDefault(x => x.GroupId == g.GroupId && x.Date == date);
                        return new JournalDayDto { Date = date, Present = d?.Present ?? false, Score = d?.Score, Comment = d?.Comment };
                    }).ToList(),
                    GroupAverage = ofWeek.Count == 0 ? null : (int)Math.Round(ofWeek.Average(r => r.Score))
                };
            }).ToList();

            result.Add(new StudentJournalGroupDto
            {
                GroupId = g.GroupId, GroupName = g.GroupName, TeacherName = g.TeacherName, CurrentWeek = current, Weeks = weeks
            });
        }

        return new StudentJournalDto { Groups = result };
    }
}
