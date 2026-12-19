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
/// A student's own learning data. Progress is only recorded by explicit student actions:
/// marking a lesson complete or submitting a finished exercise.
/// </summary>
public class StudentLearningService : IStudentLearningService
{
    public const decimal PassThresholdPercent = 70m;
    public const int CoinsPerPassedExercise = 1;

    private readonly AppDbContext _db;

    public StudentLearningService(AppDbContext db) => _db = db;

    // ---------------- Access scopes ----------------

    private IQueryable<Group> ActiveGroups(Guid studentId) =>
        _db.GroupStudents
            .Where(gs => gs.StudentId == studentId && gs.IsActive && gs.Group.IsActive)
            .Select(gs => gs.Group);

    private IQueryable<Lesson> AccessibleLessons(Guid studentId)
    {
        var courseIds = ActiveGroups(studentId).Select(g => g.CourseId);
        return _db.Lessons.Where(l => l.IsPublished && courseIds.Contains(l.CourseId));
    }

    /// <summary>Exercises written by the teacher of one of the student's groups, for that group's level.</summary>
    private IQueryable<Exercise> AccessibleExercises(Guid studentId)
    {
        var groups = ActiveGroups(studentId);
        return _db.Exercises.Where(e =>
            e.IsPublished &&
            e.Questions.Any() &&
            groups.Any(g => g.TeacherId == e.TeacherId && (g.LevelName ?? g.Course.LevelTag) == e.CefrLevel));
    }

    // ---------------- Courses & lessons ----------------

    public async Task<List<StudentCourseDto>> GetMyCoursesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await GetCoursesForStudentAsync(studentId, ct);
    }

    private async Task<List<StudentCourseDto>> GetCoursesForStudentAsync(Guid studentId, CancellationToken ct)
    {
        var rows = await ActiveGroups(studentId)
            .Select(g => new
            {
                g.Course.Id,
                g.Course.Title,
                g.Course.Code,
                g.Course.LevelTag,
                g.Course.Color,
                g.Course.Description,
                GroupName = g.Name,
                TeacherName = g.Teacher.FirstName + " " + g.Teacher.LastName,
                TotalLessons = g.Course.Lessons.Count(l => l.IsPublished),
                CompletedLessons = g.Course.Lessons.Count(l => l.IsPublished && l.Completions.Any(c => c.StudentId == studentId))
            })
            .ToListAsync(ct);

        return rows
            .GroupBy(r => r.Id)
            .Select(g => g.First())
            .Select(r => new StudentCourseDto
            {
                Id = r.Id,
                Title = r.Title,
                Code = r.Code,
                LevelTag = r.LevelTag,
                Color = r.Color,
                Description = r.Description,
                GroupName = r.GroupName,
                TeacherName = r.TeacherName,
                TotalLessons = r.TotalLessons,
                CompletedLessons = r.CompletedLessons,
                ProgressPercent = r.TotalLessons == 0 ? 0 : (int)Math.Round(r.CompletedLessons * 100.0 / r.TotalLessons)
            })
            .OrderBy(c => c.Title)
            .ToList();
    }

    public async Task<List<LessonDto>> GetMyLessonsAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await AccessibleLessons(studentId)
            .AsNoTracking()
            .OrderBy(l => l.Course.Title).ThenBy(l => l.OrderIndex)
            .Select(l => new LessonDto
            {
                Id = l.Id,
                CourseId = l.CourseId,
                CourseTitle = l.Course.Title,
                OrderIndex = l.OrderIndex,
                Title = l.Title,
                Content = l.Content,
                VideoUrl = l.VideoUrl,
                EstimatedMinutes = l.EstimatedMinutes,
                IsPublished = l.IsPublished,
                IsCompleted = l.Completions.Any(c => c.StudentId == studentId),
                CompletedAt = l.Completions.Where(c => c.StudentId == studentId).Select(c => (DateTime?)c.CompletedAt).FirstOrDefault()
            })
            .ToListAsync(ct);
    }

    public async Task<LessonDto> CompleteLessonAsync(Guid userId, Guid lessonId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        if (!await AccessibleLessons(studentId).AnyAsync(l => l.Id == lessonId, ct))
            throw new ForbiddenException("This lesson is not part of your courses.", "lesson_not_available");

        if (!await _db.LessonCompletions.AnyAsync(c => c.StudentId == studentId && c.LessonId == lessonId, ct))
        {
            var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
            _db.LessonCompletions.Add(new LessonCompletion { StudentId = studentId, LessonId = lessonId, CompletedAt = DateTime.UtcNow });
            RegisterActivity(student);
            await _db.SaveChangesAsync(ct);
        }

        return (await GetMyLessonsAsync(userId, ct)).First(l => l.Id == lessonId);
    }

    // ---------------- Exercises ----------------

    public async Task<List<StudentExerciseSummaryDto>> GetMyExercisesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await AccessibleExercises(studentId)
            .AsNoTracking()
            .OrderBy(e => e.CefrLevel).ThenBy(e => e.Title)
            .Select(e => new StudentExerciseSummaryDto
            {
                Id = e.Id,
                Title = e.Title,
                CefrLevel = e.CefrLevel,
                Description = e.Description,
                TeacherName = e.Teacher.FirstName + " " + e.Teacher.LastName,
                QuestionsCount = e.Questions.Count(),
                AttemptsCount = e.Attempts.Count(a => a.StudentId == studentId),
                BestScorePercent = e.Attempts.Where(a => a.StudentId == studentId).Max(a => (decimal?)a.ScorePercent),
                IsCompleted = e.Attempts.Any(a => a.StudentId == studentId && a.IsPassed)
            })
            .ToListAsync(ct);
    }

    public async Task<StudentExerciseDto> GetExerciseAsync(Guid userId, Guid exerciseId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var exercise = await AccessibleExercises(studentId)
            .AsNoTracking()
            .Where(e => e.Id == exerciseId)
            .Select(e => new StudentExerciseDto
            {
                Id = e.Id,
                Title = e.Title,
                CefrLevel = e.CefrLevel,
                Description = e.Description,
                TeacherName = e.Teacher.FirstName + " " + e.Teacher.LastName,
                PassThresholdPercent = PassThresholdPercent,
                IsCompleted = e.Attempts.Any(a => a.StudentId == studentId && a.IsPassed),
                // Correct answers are intentionally not included.
                Questions = e.Questions.OrderBy(q => q.OrderIndex).Select(q => new StudentQuestionDto
                {
                    Id = q.Id,
                    OrderIndex = q.OrderIndex,
                    PromptRu = q.PromptRu,
                    PromptTg = q.PromptTg
                }).ToList()
            })
            .FirstOrDefaultAsync(ct);

        return exercise ?? throw new ForbiddenException("This exercise is not available to you.", "exercise_not_available");
    }

    public async Task<ExerciseResultDto> SubmitExerciseAsync(Guid userId, Guid exerciseId, SubmitExerciseRequest request, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var exercise = await AccessibleExercises(studentId)
            .Include(e => e.Questions)
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == exerciseId, ct)
            ?? throw new ForbiddenException("This exercise is not available to you.", "exercise_not_available");

        var questions = exercise.Questions.OrderBy(q => q.OrderIndex).ToList();
        var answers = (request.Answers ?? [])
            .GroupBy(a => a.QuestionId)
            .ToDictionary(g => g.Key, g => g.First().Answer ?? string.Empty);

        if (questions.Count == 0 || questions.Any(q => !answers.ContainsKey(q.Id)) || answers.Keys.Any(k => questions.All(q => q.Id != k)))
        {
            throw new ValidationException("Answer every question of the exercise before submitting.", "answer_all");
        }

        var attempt = new ExerciseAttempt
        {
            StudentId = studentId,
            ExerciseId = exerciseId,
            CompletedAt = DateTime.UtcNow,
            TotalQuestions = questions.Count
        };

        var results = new List<AnswerResultDto>();
        foreach (var q in questions)
        {
            var given = answers[q.Id].Trim();
            if (given.Length > 500) given = given[..500];
            var correct = IsCorrect(given, q.CorrectAnswer);
            attempt.Answers.Add(new StudentAnswer { QuestionId = q.Id, TextAnswer = given, IsCorrect = correct });
            results.Add(new AnswerResultDto
            {
                QuestionId = q.Id,
                GivenAnswer = given,
                CorrectAnswer = q.CorrectAnswer.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).FirstOrDefault() ?? q.CorrectAnswer,
                IsCorrect = correct
            });
        }

        attempt.CorrectAnswers = results.Count(r => r.IsCorrect);
        attempt.ScorePercent = Math.Round(attempt.CorrectAnswers * 100m / attempt.TotalQuestions, 2);
        attempt.IsPassed = attempt.ScorePercent >= PassThresholdPercent;

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
        _db.ExerciseAttempts.Add(attempt);
        RegisterActivity(student);

        var coinsAwarded = 0;
        if (attempt.IsPassed)
        {
            var alreadyRewarded = await _db.CoinTransactions.AnyAsync(c =>
                c.StudentId == studentId && c.Type == CoinTransactionType.ExerciseCompletion && c.ReferenceId == exerciseId, ct);
            if (!alreadyRewarded)
            {
                coinsAwarded = CoinsPerPassedExercise;
                student.TotalCoins += coinsAwarded;
                _db.CoinTransactions.Add(new CoinTransaction
                {
                    StudentId = studentId,
                    Amount = coinsAwarded,
                    Type = CoinTransactionType.ExerciseCompletion,
                    ReferenceId = exerciseId,
                    Description = $"Passed exercise \"{exercise.Title}\" ({attempt.ScorePercent:0.#}%)",
                    BalanceAfter = student.TotalCoins
                });
            }
        }

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return new ExerciseResultDto
        {
            AttemptId = attempt.Id,
            TotalQuestions = attempt.TotalQuestions,
            CorrectAnswers = attempt.CorrectAnswers,
            ScorePercent = attempt.ScorePercent,
            IsPassed = attempt.IsPassed,
            CoinsAwarded = coinsAwarded,
            TotalCoins = student.TotalCoins,
            CurrentStreak = student.CurrentStreak,
            Answers = results
        };
    }

    private static readonly Regex Spaces = new(@"\s+", RegexOptions.Compiled);

    private static string Normalize(string value) =>
        Spaces.Replace(value.Trim().ToLowerInvariant().Replace('’', '\''), " ").Trim(' ', '.', '!', '?', ',');

    private static bool IsCorrect(string given, string correctAnswer)
    {
        var normalized = Normalize(given);
        if (normalized.Length == 0) return false;
        return correctAnswer
            .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Any(accepted => Normalize(accepted) == normalized);
    }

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
    /// Rules are the same for every caller: only published lessons of the student's active groups' courses,
    /// and only published exercises (with questions) written by the teacher of one of those groups at that group's level.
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

        var courseIds = memberships.Select(m => m.CourseId).Distinct().ToList();
        var teacherIds = memberships.Select(m => m.TeacherId).Distinct().ToList();

        var lessons = await _db.Lessons.AsNoTracking()
            .Where(l => l.IsPublished && courseIds.Contains(l.CourseId))
            .Select(l => new { l.Id, l.CourseId })
            .ToListAsync(ct);

        var completions = (await _db.LessonCompletions.AsNoTracking()
                .Where(c => ids.Contains(c.StudentId))
                .Select(c => new { c.StudentId, c.LessonId })
                .ToListAsync(ct))
            .ToLookup(c => c.StudentId, c => c.LessonId);

        var exercises = await _db.Exercises.AsNoTracking()
            .Where(e => e.IsPublished && e.Questions.Any() && teacherIds.Contains(e.TeacherId))
            .Select(e => new { e.Id, e.TeacherId, e.CefrLevel })
            .ToListAsync(ct);

        var passed = (await _db.ExerciseAttempts.AsNoTracking()
                .Where(a => ids.Contains(a.StudentId) && a.IsPassed)
                .Select(a => new { a.StudentId, a.ExerciseId })
                .Distinct()
                .ToListAsync(ct))
            .ToLookup(a => a.StudentId, a => a.ExerciseId);

        var answerStats = await _db.StudentAnswers.AsNoTracking()
            .Where(a => ids.Contains(a.ExerciseAttempt.StudentId))
            .GroupBy(a => a.ExerciseAttempt.StudentId)
            .Select(g => new { StudentId = g.Key, Total = g.Count(), Correct = g.Count(a => a.IsCorrect) })
            .ToDictionaryAsync(x => x.StudentId, ct);

        var recent = (await _db.Students.AsNoTracking()
                .Where(s => ids.Contains(s.Id))
                .SelectMany(s => s.ExerciseAttempts
                    .OrderByDescending(a => a.CompletedAt)
                    .Take(10)
                    .Select(a => new
                    {
                        a.StudentId,
                        Dto = new AttemptHistoryDto
                        {
                            Id = a.Id,
                            ExerciseId = a.ExerciseId,
                            ExerciseTitle = a.Exercise.Title,
                            CefrLevel = a.Exercise.CefrLevel,
                            TotalQuestions = a.TotalQuestions,
                            CorrectAnswers = a.CorrectAnswers,
                            ScorePercent = a.ScorePercent,
                            IsPassed = a.IsPassed,
                            CompletedAt = a.CompletedAt
                        }
                    }))
                .ToListAsync(ct))
            .ToLookup(x => x.StudentId, x => x.Dto);

        var result = new Dictionary<Guid, StudentProgressDto>();
        foreach (var student in students)
        {
            var groups = memberships.Where(m => m.StudentId == student.Id).ToList();
            var studentCourseIds = groups.Select(g => g.CourseId).ToHashSet();
            var accessibleLessons = lessons.Where(l => studentCourseIds.Contains(l.CourseId)).ToList();
            var completedLessonIds = completions[student.Id].ToHashSet();

            var accessibleExercises = exercises
                .Where(e => groups.Any(g => g.TeacherId == e.TeacherId && g.Level == e.CefrLevel))
                .Select(e => e.Id)
                .ToList();
            var passedIds = passed[student.Id].ToHashSet();

            var totalLessons = accessibleLessons.Count;
            var completedLessons = accessibleLessons.Count(l => completedLessonIds.Contains(l.Id));
            var totalExercises = accessibleExercises.Count;
            var completedExercises = accessibleExercises.Count(passedIds.Contains);
            var totalItems = totalLessons + totalExercises;
            var doneItems = completedLessons + completedExercises;
            answerStats.TryGetValue(student.Id, out var answers);
            var totalAnswers = answers?.Total ?? 0;
            var correctAnswers = answers?.Correct ?? 0;

            var courses = groups
                .GroupBy(g => g.CourseId)
                .Select(cg => cg.First())
                .Select(g =>
                {
                    var courseLessons = accessibleLessons.Where(l => l.CourseId == g.CourseId).ToList();
                    var done = courseLessons.Count(l => completedLessonIds.Contains(l.Id));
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
                        TotalLessons = courseLessons.Count,
                        CompletedLessons = done,
                        ProgressPercent = courseLessons.Count == 0 ? 0 : (int)Math.Round(done * 100.0 / courseLessons.Count)
                    };
                })
                .OrderBy(c => c.Title)
                .ToList();

            result[student.Id] = new StudentProgressDto
            {
                TotalCoins = student.TotalCoins,
                CurrentStreak = EffectiveStreak(student.CurrentStreak, student.LastActivityDate),
                LongestStreak = student.LongestStreak,
                CompletedLessons = completedLessons,
                TotalLessons = totalLessons,
                CompletedExercises = completedExercises,
                TotalExercises = totalExercises,
                ProgressPercent = totalItems == 0 ? 0 : (int)Math.Round(doneItems * 100.0 / totalItems),
                CorrectAnswers = correctAnswers,
                TotalAnswers = totalAnswers,
                AccuracyPercent = totalAnswers == 0 ? 0 : (int)Math.Round(correctAnswers * 100.0 / totalAnswers),
                Courses = courses,
                RecentAttempts = recent[student.Id].OrderByDescending(a => a.CompletedAt).ToList()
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

        if (actor.Role == Roles.Admin) return (await BuildProfilesAsync([studentId], null, ct)).Single();

        throw new ForbiddenException("You are not allowed to view this student.", "forbidden_student_view");
    }

    /// <summary>Builds profiles for several students with a fixed number of queries.</summary>
    private async Task<List<StudentProfileDto>> BuildProfilesAsync(IReadOnlyCollection<Guid> studentIds, Guid? teacherId, CancellationToken ct)
    {
        if (studentIds.Count == 0) return [];

        var infos = await (from s in _db.Students.AsNoTracking()
                           join u in _db.Users on s.UserId equals u.Id
                           where studentIds.Contains(s.Id)
                           select new { s.Id, s.FirstName, s.LastName, u.Email, s.PhoneNumber, u.IsActive, s.CreatedAt, s.ParentName, s.ParentPhoneNumber })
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

        var attendance = await _db.Attendances.AsNoTracking()
            .Where(a => studentIds.Contains(a.StudentId))
            .GroupBy(a => new { a.StudentId, a.Status })
            .Select(g => new { g.Key.StudentId, g.Key.Status, Count = g.Count() })
            .ToListAsync(ct);
        AttendanceSummaryDto Summary(Guid id)
        {
            var rows = attendance.Where(a => a.StudentId == id).ToList();
            int Of(Domain.Enums.AttendanceStatus st) => rows.Where(r => r.Status == st).Sum(r => r.Count);
            return new AttendanceSummaryDto
            {
                Total = rows.Sum(r => r.Count),
                Present = Of(Domain.Enums.AttendanceStatus.Present),
                Absent = Of(Domain.Enums.AttendanceStatus.Absent),
                Late = Of(Domain.Enums.AttendanceStatus.Late),
                Excused = Of(Domain.Enums.AttendanceStatus.Excused)
            };
        }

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
            Groups = groups[info.Id].ToList(),
            Attendance = Summary(info.Id),
            Progress = progress[info.Id],
            Debts = teacherId != null ? null : debts[info.Id].ToList(),
            TotalDebt = teacherId != null ? null : debts[info.Id].Sum(d => d.RemainingDebt)
        }).ToList();
    }
}
