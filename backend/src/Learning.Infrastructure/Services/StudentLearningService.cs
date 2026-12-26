using Learning.Application.DTOs.Management;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>
/// A student's own learning data. Progress comes from finished learning-path levels.
/// </summary>
public class StudentLearningService : IStudentLearningService
{
    private readonly AppDbContext _db;

    public StudentLearningService(AppDbContext db) => _db = db;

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
    /// Progress is the share of learning-path levels finished.
    /// </summary>
    internal async Task<Dictionary<Guid, StudentProgressDto>> ComputeProgressBatchAsync(IReadOnlyCollection<Guid> studentIds, CancellationToken ct)
    {
        var ids = studentIds.Distinct().ToList();
        if (ids.Count == 0) return [];

        var students = await _db.Students.AsNoTracking()
            .Where(s => ids.Contains(s.Id))
            .Select(s => new { s.Id, s.CurrentStreak, s.LongestStreak, s.LastActivityDate })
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
            var runs = completions[student.Id].ToList();
            var doneIds = runs.Select(r => r.LevelId).ToHashSet();

            // Accuracy: every exercise of a finished level counts once per run; each mistake is one wrong answer.
            var totalAnswers = runs.Sum(r => levelById[r.LevelId].ExerciseCount);
            var correctAnswers = runs.Sum(r => Math.Max(0, levelById[r.LevelId].ExerciseCount - r.Mistakes));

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
                CurrentStreak = EffectiveStreak(student.CurrentStreak, student.LastActivityDate),
                LongestStreak = student.LongestStreak,
                CompletedLevels = completedLevels,
                TotalLevels = levels.Count,
                ProgressPercent = levels.Count == 0 ? 0 : (int)Math.Round(completedLevels * 100.0 / levels.Count),
                CorrectAnswers = correctAnswers,
                TotalAnswers = totalAnswers,
                AccuracyPercent = totalAnswers == 0 ? 0 : (int)Math.Round(correctAnswers * 100.0 / totalAnswers),
                RecentAttempts = recent
            };
        }

        return result;
    }

    // ---------------- Admin view of a student ----------------

    public async Task<StudentProfileDto> GetStudentProfileAsync(Guid studentId, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Students.AnyAsync(s => s.Id == studentId, ct)) throw new NotFoundException("Student", studentId);

        if (actor.Role is Roles.Admin or Roles.SuperAdmin) return (await BuildProfilesAsync([studentId], ct)).Single();

        throw new ForbiddenException("You are not allowed to view this student.", "forbidden_student_view");
    }

    /// <summary>The courses each student has joined, with the number of finished lessons.</summary>
    private async Task<ILookup<Guid, ProfileCourseDto>> GetCoursesAsync(IReadOnlyCollection<Guid> studentIds, CancellationToken ct)
    {
        var joined = await _db.LessonCourseEnrollments.AsNoTracking()
            .Where(e => studentIds.Contains(e.StudentId))
            .Select(e => new { e.StudentId, e.CourseId })
            .ToListAsync(ct);
        var finished = await _db.CourseLessonCompletions.AsNoTracking()
            .Where(c => studentIds.Contains(c.StudentId) && !c.Lesson.IsDeleted)
            .Select(c => new { c.StudentId, c.Lesson.CourseId, IsFree = c.Lesson.Course.Price == 0 })
            .ToListAsync(ct);

        // The free first lesson of a course with a price does not make it the student's course.
        var pairs = joined.Concat(finished.Where(f => f.IsFree).Select(f => new { f.StudentId, f.CourseId })).Distinct().ToList();
        var courseIds = pairs.Select(p => p.CourseId).Distinct().ToList();
        var courses = await _db.Set<LessonCourse>().AsNoTracking()
            .Where(c => courseIds.Contains(c.Id))
            .Select(c => new { c.Id, c.Title, LessonCount = c.Lessons.Count(l => !l.IsDeleted) })
            .ToDictionaryAsync(c => c.Id, ct);

        return pairs
            .Where(p => courses.ContainsKey(p.CourseId))
            .OrderBy(p => courses[p.CourseId].Title)
            .ToLookup(p => p.StudentId, p => new ProfileCourseDto
            {
                CourseId = p.CourseId,
                Title = courses[p.CourseId].Title,
                LessonCount = courses[p.CourseId].LessonCount,
                CompletedLessons = finished.Count(f => f.StudentId == p.StudentId && f.CourseId == p.CourseId)
            });
    }

    /// <summary>Builds profiles for several students with a fixed number of queries.</summary>
    private async Task<List<StudentProfileDto>> BuildProfilesAsync(IReadOnlyCollection<Guid> studentIds, CancellationToken ct)
    {
        if (studentIds.Count == 0) return [];

        var infos = await (from s in _db.Students.AsNoTracking()
                           join u in _db.Users on s.UserId equals u.Id
                           where studentIds.Contains(s.Id)
                           select new { s.Id, s.FirstName, s.LastName, u.Email, s.PhoneNumber, u.IsActive, s.CreatedAt, s.SomoniBalance, s.ParentName, s.ParentPhoneNumber, s.MotherPhoneNumber })
            .ToListAsync(ct);

        var progress = await ComputeProgressBatchAsync(studentIds, ct);
        var courses = await GetCoursesAsync(studentIds, ct);

        var debts = (await _db.Payments.AsNoTracking()
                .Where(pm => studentIds.Contains(pm.StudentId))
                .OrderBy(pm => pm.DueDate)
                .Select(pm => new
                {
                    pm.StudentId,
                    Dto = new ProfileDebtDto
                    {
                        PaymentId = pm.Id,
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
            Progress = progress[info.Id],
            SomoniBalance = info.SomoniBalance,
            Courses = courses[info.Id].ToList(),
            Debts = debts[info.Id].ToList(),
            TotalDebt = debts[info.Id].Sum(d => d.RemainingDebt)
        }).ToList();
    }
}
