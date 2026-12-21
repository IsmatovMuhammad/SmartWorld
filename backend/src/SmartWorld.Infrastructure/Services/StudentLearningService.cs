using System.Text.RegularExpressions;
using SmartWorld.Application.DTOs.Management;
using Group = SmartWorld.Domain.Entities.Group;
using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Enums;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// A student's own learning data. Progress comes from finished learning-path levels.
/// </summary>
public class StudentLearningService : IStudentLearningService
{
    private readonly AppDbContext _db;

    public StudentLearningService(AppDbContext db) => _db = db;

    // ---------------- Access scopes ----------------

    private IQueryable<Group> ActiveGroups(Guid studentId) =>
        _db.GroupStudents
            .Where(gs => gs.StudentId == studentId && gs.IsActive && gs.Group.IsActive)
            .Select(gs => gs.Group);

    // ---------------- Courses ----------------

    public async Task<List<StudentCourseDto>> GetMyCoursesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await GetCoursesForStudentAsync(studentId, ct);
    }

    /// <summary>A course's progress is the share of learning-path levels of its CEFR level the student has finished.</summary>
    private async Task<List<StudentCourseDto>> GetCoursesForStudentAsync(Guid studentId, CancellationToken ct) =>
        (await ComputeProgressAsync(studentId, ct)).Courses;

    // ---------------- Progress ----------------

    public async Task<StudentProgressDto> GetMyProgressAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await ComputeProgressAsync(studentId, ct);
    }

    internal async Task<StudentProgressDto> ComputeProgressAsync(Guid studentId, CancellationToken ct) =>
        (await ComputeProgressBatchAsync([studentId], ct))[studentId];

    /// <summary>
    /// Computes progress for many students with a fixed number of queries (no per-student round trips).
    /// Progress is the share of learning-path levels finished; a course counts the levels of its group's CEFR level.
    /// </summary>
    internal async Task<Dictionary<Guid, StudentProgressDto>> ComputeProgressBatchAsync(IReadOnlyCollection<Guid> studentIds, CancellationToken ct)
    {
        var ids = studentIds.Distinct().ToList();
        if (ids.Count == 0) return [];

        var students = await _db.Students.AsNoTracking()
            .Where(s => ids.Contains(s.Id))
            .Select(s => new { s.Id, s.TotalCoins, s.CurrentStreak, s.LongestStreak, s.LastActivityDate })
            .ToListAsync(ct);

        var memberships = await _db.GroupStudents.AsNoTracking()
            .Where(gs => ids.Contains(gs.StudentId) && gs.IsActive && gs.Group.IsActive)
            .OrderBy(gs => gs.JoinedAt)
            .Select(gs => new
            {
                gs.StudentId,
                GroupName = gs.Group.Name,
                gs.Group.TeacherId,
                TeacherName = gs.Group.Teacher.FirstName + " " + gs.Group.Teacher.LastName,
                Level = gs.Group.LevelName ?? gs.Group.Course.LevelTag,
                CourseId = gs.Group.Course.Id,
                CourseTitle = gs.Group.Course.Title,
                CourseCode = gs.Group.Course.Code,
                CourseLevel = gs.Group.Course.LevelTag,
                CourseColor = gs.Group.Course.Color,
                CourseDescription = gs.Group.Course.Description
            })
            .ToListAsync(ct);

        var levels = LearningPathService.Levels;
        var levelById = levels.ToDictionary(l => l.Id);

        var completions = (await _db.PathLevelCompletions.AsNoTracking()
                .Where(c => ids.Contains(c.StudentId))
                .Select(c => new { c.Id, c.StudentId, c.LevelId, c.Mistakes, c.CompletedAt })
                .ToListAsync(ct))
            .Where(c => levelById.ContainsKey(c.LevelId))
            .ToLookup(c => c.StudentId);

        var result = new Dictionary<Guid, StudentProgressDto>();
        foreach (var student in students)
        {
            var groups = memberships.Where(m => m.StudentId == student.Id).ToList();
            var runs = completions[student.Id].ToList();
            var doneIds = runs.Select(r => r.LevelId).ToHashSet();

            // Accuracy: every exercise of a finished level counts once per run; each mistake is one wrong answer.
            var totalAnswers = runs.Sum(r => levelById[r.LevelId].ExerciseCount);
            var correctAnswers = runs.Sum(r => Math.Max(0, levelById[r.LevelId].ExerciseCount - r.Mistakes));

            var courses = groups
                .GroupBy(g => g.CourseId)
                .Select(cg => cg.First())
                .Select(g =>
                {
                    var courseLevels = levels.Where(l => string.Equals(l.Cefr, g.Level, StringComparison.OrdinalIgnoreCase)).ToList();
                    var done = courseLevels.Count(l => doneIds.Contains(l.Id));
                    return new StudentCourseDto
                    {
                        Id = g.CourseId,
                        Title = g.CourseTitle,
                        Code = g.CourseCode,
                        LevelTag = g.CourseLevel,
                        Color = g.CourseColor,
                        Description = g.CourseDescription,
                        GroupName = g.GroupName,
                        TeacherName = g.TeacherName,
                        TotalLevels = courseLevels.Count,
                        CompletedLevels = done,
                        ProgressPercent = courseLevels.Count == 0 ? 0 : (int)Math.Round(done * 100.0 / courseLevels.Count)
                    };
                })
                .OrderBy(c => c.Title)
                .ToList();

            var recent = runs
                .OrderByDescending(r => r.CompletedAt)
                .Take(10)
                .Select(r =>
                {
                    var level = levelById[r.LevelId];
                    var correct = Math.Max(0, level.ExerciseCount - r.Mistakes);
                    return new AttemptHistoryDto
                    {
                        Id = r.Id,
                        LevelId = r.LevelId,
                        Title = level.TitleEn,
                        CefrLevel = level.Cefr,
                        TotalQuestions = level.ExerciseCount,
                        CorrectAnswers = correct,
                        ScorePercent = level.ExerciseCount == 0 ? 100 : Math.Round(correct * 100m / level.ExerciseCount, 2),
                        IsPassed = true,
                        CompletedAt = r.CompletedAt
                    };
                })
                .ToList();

            var completedLevels = doneIds.Count;
            result[student.Id] = new StudentProgressDto
            {
                TotalCoins = student.TotalCoins,
                CurrentStreak = EffectiveStreak(student.CurrentStreak, student.LastActivityDate),
                LongestStreak = student.LongestStreak,
                CompletedLevels = completedLevels,
                TotalLevels = levels.Count,
                ProgressPercent = levels.Count == 0 ? 0 : (int)Math.Round(completedLevels * 100.0 / levels.Count),
                CorrectAnswers = correctAnswers,
                TotalAnswers = totalAnswers,
                AccuracyPercent = totalAnswers == 0 ? 0 : (int)Math.Round(correctAnswers * 100.0 / totalAnswers),
                Courses = courses,
                RecentAttempts = recent
            };
        }

        return result;
    }

    public async Task<List<CoinTransactionDto>> GetMyCoinTransactionsAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var rows = await (from c in _db.CoinTransactions.AsNoTracking()
                          where c.StudentId == studentId
                          orderby c.CreatedAt descending
                          select new
                          {
                              c.Id,
                              c.Amount,
                              c.Type,
                              c.Description,
                              c.BalanceAfter,
                              c.CreatedAt,
                              ReferenceTitle = _db.Exercises.IgnoreQueryFilters()
                                  .Where(e => e.Id == c.ReferenceId)
                                  .Select(e => e.Title)
                                  .FirstOrDefault()
                          })
            .ToListAsync(ct);
        return rows.Select(c => new CoinTransactionDto
        {
            Id = c.Id,
            Amount = c.Amount,
            Type = c.Type.ToString(),
            Description = c.Description,
            ReferenceTitle = c.ReferenceTitle,
            BalanceAfter = c.BalanceAfter,
            CreatedAt = c.CreatedAt
        }).ToList();
    }

    // ---------------- Teacher / Admin views of students ----------------

    public async Task<List<StudentProfileDto>> GetTeacherStudentsAsync(Actor actor, CancellationToken ct = default)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var studentIds = await _db.GroupStudents
            .Where(gs => gs.IsActive && gs.Group.TeacherId == teacherId)
            .Select(gs => gs.StudentId)
            .Distinct()
            .ToListAsync(ct);

        return (await BuildProfilesAsync(studentIds, teacherId, ct)).OrderBy(s => s.FullName).ToList();
    }

    public async Task<StudentProfileDto> GetStudentProfileAsync(Guid studentId, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Students.AnyAsync(s => s.Id == studentId, ct)) throw new NotFoundException("Student", studentId);

        if (actor.Role == Roles.Teacher)
        {
            var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
            var inOwnGroup = await _db.GroupStudents.AnyAsync(gs =>
                gs.StudentId == studentId && gs.IsActive && gs.Group.TeacherId == teacherId, ct);
            if (!inOwnGroup) throw new ForbiddenException("You can only view students from your own groups.", "forbidden_student_view");
            return (await BuildProfilesAsync([studentId], teacherId, ct)).Single();
        }

        if (actor.Role is Roles.Admin or Roles.SuperAdmin) return (await BuildProfilesAsync([studentId], null, ct)).Single();

        throw new ForbiddenException("You are not allowed to view this student.", "forbidden_student_view");
    }

    /// <summary>Builds profiles for several students with a fixed number of queries.</summary>
    private async Task<List<StudentProfileDto>> BuildProfilesAsync(IReadOnlyCollection<Guid> studentIds, Guid? teacherId, CancellationToken ct)
    {
        if (studentIds.Count == 0) return [];

        var infos = await (from s in _db.Students.AsNoTracking()
                           join u in _db.Users on s.UserId equals u.Id
                           where studentIds.Contains(s.Id)
                           select new { s.Id, s.FirstName, s.LastName, u.Email, s.PhoneNumber, u.IsActive, s.CreatedAt, s.ParentName, s.ParentPhoneNumber, s.MotherPhoneNumber })
            .ToListAsync(ct);

        // A teacher only sees the student's groups that the teacher leads.
        var groups = (await _db.GroupStudents.AsNoTracking()
                .Where(gs => studentIds.Contains(gs.StudentId) && gs.IsActive && (teacherId == null || gs.Group.TeacherId == teacherId))
                .OrderBy(gs => gs.JoinedAt)
                .Select(gs => new
                {
                    gs.StudentId,
                    Dto = new ProfileGroupDto
                    {
                        GroupId = gs.GroupId,
                        GroupName = gs.Group.Name,
                        CourseTitle = gs.Group.Course.Title,
                        CourseColor = gs.Group.Course.Color,
                        Level = gs.Group.LevelName ?? gs.Group.Course.LevelTag,
                        TeacherName = gs.Group.Teacher.FirstName + " " + gs.Group.Teacher.LastName,
                        JoinedAt = gs.JoinedAt
                    }
                })
                .ToListAsync(ct))
            .ToLookup(g => g.StudentId, g => g.Dto);

        var progress = await ComputeProgressBatchAsync(studentIds, ct);

        // Finance is only exposed to admins (teacherId == null means an admin is viewing).
        var debts = teacherId != null
            ? new List<(Guid StudentId, ProfileDebtDto Dto)>().ToLookup(d => d.StudentId, d => d.Dto)
            : (await _db.Payments.AsNoTracking()
                .Where(pm => studentIds.Contains(pm.StudentId))
                .OrderBy(pm => pm.DueDate)
                .Select(pm => new
                {
                    pm.StudentId,
                    Dto = new ProfileDebtDto
                    {
                        PaymentId = pm.Id,
                        CourseTitle = pm.Course.Title,
                        TotalCoursePrice = pm.TotalCoursePrice,
                        PaidAmount = pm.PaidAmount,
                        RemainingDebt = pm.RemainingDebt,
                        Status = pm.Status.ToString(),
                        PeriodStart = pm.PeriodStart,
                        DueDate = pm.DueDate
                    }
                })
                .ToListAsync(ct))
              .ToLookup(d => d.StudentId, d => d.Dto);

        return infos.Select(info => new StudentProfileDto
        {
            Id = info.Id,
            FullName = $"{info.FirstName} {info.LastName}".Trim(),
            Email = info.Email ?? string.Empty,
            PhoneNumber = info.PhoneNumber,
            IsActive = info.IsActive,
            JoinedAt = info.CreatedAt,
            ParentName = info.ParentName,
            ParentPhoneNumber = info.ParentPhoneNumber,
            MotherPhoneNumber = info.MotherPhoneNumber,
            Groups = groups[info.Id].ToList(),
            Progress = progress[info.Id],
            Debts = teacherId != null ? null : debts[info.Id].ToList(),
            TotalDebt = teacherId != null ? null : debts[info.Id].Sum(d => d.RemainingDebt)
        }).ToList();
    }
}
