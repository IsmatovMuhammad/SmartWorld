using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Enums;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Attendance, homework and exams. A teacher can only work with their own groups;
/// a student can only submit homework of groups they belong to.
/// </summary>
public class ClassroomService : IClassroomService
{
    private readonly AppDbContext _db;

    public ClassroomService(AppDbContext db) => _db = db;

    // ---------- Shared helpers ----------

    private async Task<Group> OwnGroupAsync(Guid groupId, Actor actor, CancellationToken ct)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var group = await _db.Groups.FirstOrDefaultAsync(g => g.Id == groupId, ct)
            ?? throw new NotFoundException("Group", groupId);
        if (group.TeacherId != teacherId)
            throw new ForbiddenException("You can only work with your own groups.", "not_own_group");
        return group;
    }

    private async Task<List<(Guid StudentId, Guid UserId, string Name)>> MembersAsync(Guid groupId, CancellationToken ct)
    {
        var rows = await _db.GroupStudents.AsNoTracking()
            .Where(gs => gs.GroupId == groupId && gs.IsActive)
            .OrderBy(gs => gs.Student.FirstName).ThenBy(gs => gs.Student.LastName)
            .Select(gs => new { gs.StudentId, gs.Student.UserId, Name = gs.Student.FirstName + " " + gs.Student.LastName })
            .ToListAsync(ct);
        return rows.Select(x => (x.StudentId, x.UserId, x.Name)).ToList();
    }

    private static TEnum ParseEnum<TEnum>(string? value, string field, string code) where TEnum : struct, Enum
    {
        if (!string.IsNullOrWhiteSpace(value) && Enum.TryParse<TEnum>(value.Trim(), true, out var result) &&
            Enum.IsDefined(result) && !int.TryParse(value, out _))
            return result;
        throw ValidationException.Field(field, code, $"{field} has an unknown value.");
    }

    private static DateTime Utc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };

    // ---------- Homework ----------

    private async Task<(Homework Homework, Group Group)> OwnHomeworkAsync(Guid id, Actor actor, CancellationToken ct)
    {
        var homework = await _db.Homeworks.FirstOrDefaultAsync(h => h.Id == id, ct)
            ?? throw new NotFoundException("Homework", id);
        var group = await OwnGroupAsync(homework.GroupId, actor, ct);
        return (homework, group);
    }

    private static void ApplyHomework(Homework h, HomeworkRequest request)
    {
        h.Title = Required(request.Title, "Title", 200);
        h.Description = Optional(request.Description, 4000) ?? string.Empty;
        if (request.DueDate == default)
            throw ValidationException.Field("DueDate", "required", "DueDate is required.");
        h.DueDate = Utc(request.DueDate);
        if (request.MaxScore is < 1 or > 1000)
            throw ValidationException.Field("MaxScore", "score_range", "MaxScore must be from 1 to 1000.",
                new Dictionary<string, string> { ["min"] = "1", ["max"] = "1000" });
        h.MaxScore = request.MaxScore;
        if (request.Levels is not null)
            h.QuestionsJson = HomeworkQuestions.Build(request.Levels);
    }

    private async Task<HomeworkRecordDto> HomeworkDtoAsync(Guid id, CancellationToken ct)
    {
        var h = await _db.Homeworks.AsNoTracking().Include(x => x.Group).FirstAsync(x => x.Id == id, ct);
        return new HomeworkRecordDto
        {
            Id = h.Id,
            Title = h.Title,
            Description = h.Description,
            GroupId = h.GroupId,
            GroupName = h.Group.Name,
            DueDate = h.DueDate,
            MaxScore = h.MaxScore,
            SubmissionsCount = await _db.HomeworkSubmissions.CountAsync(s => s.HomeworkId == h.Id, ct),
            Levels = HomeworkQuestions.View(HomeworkQuestions.Levels(h.QuestionsJson), [], teacher: true),
            LevelsTotal = HomeworkQuestions.Levels(h.QuestionsJson).Count
        };
    }

    public async Task<HomeworkRecordDto> CreateHomeworkAsync(HomeworkRequest request, Actor actor, CancellationToken ct = default)
    {
        var group = await OwnGroupAsync(request.GroupId, actor, ct);
        var homework = new Homework { GroupId = group.Id, TeacherId = group.TeacherId };
        ApplyHomework(homework, request);
        if (homework.DueDate < DateTime.UtcNow.AddMinutes(-5))
            throw ValidationException.Field("DueDate", "date_in_past", "The due date must be in the future.");
        _db.Homeworks.Add(homework);

        Audit(_db, actor, "CreateHomework", "Homework", homework.Id, new { homework.Title, homework.GroupId });
        await _db.SaveChangesAsync(ct);
        return await HomeworkDtoAsync(homework.Id, ct);
    }

    public async Task<HomeworkRecordDto> UpdateHomeworkAsync(Guid id, HomeworkRequest request, Actor actor, CancellationToken ct = default)
    {
        var (homework, _) = await OwnHomeworkAsync(id, actor, ct);
        if (request.GroupId != Guid.Empty && request.GroupId != homework.GroupId)
        {
            if (await _db.HomeworkSubmissions.AnyAsync(s => s.HomeworkId == id, ct))
                throw new ConflictException("Homework with submissions cannot be moved to another group.", "homework_has_submissions");
            var target = await OwnGroupAsync(request.GroupId, actor, ct);
            homework.GroupId = target.Id;
        }
        ApplyHomework(homework, request);
        Audit(_db, actor, "UpdateHomework", "Homework", homework.Id, new { homework.Title });
        await _db.SaveChangesAsync(ct);
        return await HomeworkDtoAsync(homework.Id, ct);
    }

    public async Task DeleteHomeworkAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var (homework, _) = await OwnHomeworkAsync(id, actor, ct);
        var submissions = await _db.HomeworkSubmissions.Where(s => s.HomeworkId == id).ToListAsync(ct);
        _db.HomeworkSubmissions.RemoveRange(submissions);
        _db.Homeworks.Remove(homework);
        Audit(_db, actor, "DeleteHomework", "Homework", homework.Id, new { homework.Title });
        await _db.SaveChangesAsync(ct);
    }

    public async Task<HomeworkSubmissionsDto> GetHomeworkSubmissionsAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var (homework, group) = await OwnHomeworkAsync(id, actor, ct);
        var members = await MembersAsync(group.Id, ct);
        var submissions = await _db.HomeworkSubmissions.AsNoTracking()
            .Where(s => s.HomeworkId == id)
            .Select(s => new
            {
                s.Id, s.StudentId, s.AnswerText, s.AnswersJson, s.SubmittedAt, s.Score, s.TeacherFeedback, s.Status,
                Name = s.Student.FirstName + " " + s.Student.LastName
            })
            .ToListAsync(ct);
        var byStudent = submissions.ToDictionary(s => s.StudentId);
        var levels = HomeworkQuestions.Levels(homework.QuestionsJson);

        HomeworkSubmissionDto Row(Guid studentId, string name, Guid? id, string? answerText, string? answersJson, DateTime? at, int? score, string? feedback, string status)
        {
            var progress = HomeworkQuestions.Progress(answersJson);
            return new HomeworkSubmissionDto
            {
                Id = id,
                StudentId = studentId,
                StudentName = name,
                AnswerText = answerText,
                LevelsTotal = levels.Count,
                LevelsDone = HomeworkQuestions.DoneCount(levels, progress),
                CorrectAnswers = levels.Where(l => progress.ContainsKey(l.Id)).Sum(l => progress[l.Id].Correct),
                TotalQuestions = HomeworkQuestions.TotalQuestions(levels),
                Levels = HomeworkQuestions.Results(levels, progress),
                SubmittedAt = at,
                Score = score,
                TeacherFeedback = feedback,
                Status = status
            };
        }

        var rows = members.Select(m =>
        {
            byStudent.TryGetValue(m.StudentId, out var s);
            return Row(m.StudentId, m.Name, s?.Id, s?.AnswerText, s?.AnswersJson, s?.SubmittedAt, s?.Score, s?.TeacherFeedback, s?.Status.ToString() ?? "Assigned");
        }).ToList();

        var memberIds = members.Select(m => m.StudentId).ToHashSet();
        rows.AddRange(submissions.Where(s => !memberIds.Contains(s.StudentId))
            .Select(s => Row(s.StudentId, s.Name, s.Id, s.AnswerText, s.AnswersJson, s.SubmittedAt, s.Score, s.TeacherFeedback, s.Status.ToString())));

        return new HomeworkSubmissionsDto
        {
            HomeworkId = homework.Id,
            Title = homework.Title,
            MaxScore = homework.MaxScore,
            DueDate = homework.DueDate,
            LevelsTotal = levels.Count,
            Students = rows
        };
    }

    public async Task<HomeworkSubmissionDto> GradeSubmissionAsync(Guid submissionId, GradeHomeworkRequest request, Actor actor, CancellationToken ct = default)
    {
        var submission = await _db.HomeworkSubmissions
            .Include(s => s.Homework)
            .Include(s => s.Student)
            .FirstOrDefaultAsync(s => s.Id == submissionId, ct)
            ?? throw new NotFoundException("HomeworkSubmission", submissionId);
        await OwnGroupAsync(submission.Homework.GroupId, actor, ct);

        if (request.Score < 0 || request.Score > submission.Homework.MaxScore)
            throw ValidationException.Field("Score", "score_range", $"Score must be from 0 to {submission.Homework.MaxScore}.",
                new Dictionary<string, string> { ["min"] = "0", ["max"] = submission.Homework.MaxScore.ToString() });

        submission.Score = request.Score;
        submission.TeacherFeedback = Optional(request.Feedback, 2000);
        submission.GradedAt = DateTime.UtcNow;
        submission.Status = HomeworkSubmissionStatus.Graded;

        Audit(_db, actor, "GradeHomework", "HomeworkSubmission", submission.Id, new { submission.Score });
        await _db.SaveChangesAsync(ct);

        return new HomeworkSubmissionDto
        {
            Id = submission.Id,
            StudentId = submission.StudentId,
            StudentName = submission.Student.FirstName + " " + submission.Student.LastName,
            AnswerText = submission.AnswerText,
            SubmittedAt = submission.SubmittedAt,
            Score = submission.Score,
            TeacherFeedback = submission.TeacherFeedback,
            Status = submission.Status.ToString()
        };
    }

    private async Task<(Student Student, Homework Homework)> StudentHomeworkAsync(Guid homeworkId, Actor actor, CancellationToken ct)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.UserId == actor.UserId, ct)
            ?? throw new ForbiddenException("Student profile not found for the current user.", "student_profile_missing");
        var homework = await _db.Homeworks.Include(h => h.Group)
            .FirstOrDefaultAsync(h => h.Id == homeworkId, ct)
            ?? throw new NotFoundException("Homework", homeworkId);
        var isMember = await _db.GroupStudents.AnyAsync(gs => gs.GroupId == homework.GroupId && gs.StudentId == student.Id && gs.IsActive, ct);
        if (!isMember)
            throw new ForbiddenException("This homework is not for your group.", "not_group_member");
        return (student, homework);
    }

    /// <summary>Finds the student's submission of a homework, or starts a new one.</summary>
    private async Task<HomeworkSubmission> OpenSubmissionAsync(Guid homeworkId, Guid studentId, CancellationToken ct)
    {
        var submission = await _db.HomeworkSubmissions.IgnoreQueryFilters()
            .FirstOrDefaultAsync(s => s.HomeworkId == homeworkId && s.StudentId == studentId, ct);
        if (submission is null)
        {
            submission = new HomeworkSubmission { HomeworkId = homeworkId, StudentId = studentId, Status = HomeworkSubmissionStatus.Assigned };
            _db.HomeworkSubmissions.Add(submission);
        }
        else if (submission.IsDeleted)
        {
            submission.IsDeleted = false;
            submission.DeletedAt = null;
            submission.Score = null;
            submission.TeacherFeedback = null;
            submission.GradedAt = null;
            submission.AnswersJson = null;
            submission.Status = HomeworkSubmissionStatus.Assigned;
        }
        return submission;
    }

    private async Task<HomeworkRecordDto> StudentRecordAsync(Homework homework, HomeworkSubmission submission, CancellationToken ct)
    {
        var levels = HomeworkQuestions.Levels(homework.QuestionsJson);
        var progress = HomeworkQuestions.Progress(submission.AnswersJson);
        return new HomeworkRecordDto
        {
            Id = homework.Id,
            Title = homework.Title,
            Description = homework.Description,
            GroupId = homework.GroupId,
            GroupName = homework.Group.Name,
            DueDate = homework.DueDate,
            MaxScore = homework.MaxScore,
            SubmissionsCount = await _db.HomeworkSubmissions.CountAsync(s => s.HomeworkId == homework.Id, ct),
            Status = submission.Status.ToString(),
            Score = submission.Score,
            AnswerText = submission.AnswerText,
            TeacherFeedback = submission.TeacherFeedback,
            Levels = HomeworkQuestions.View(levels, progress, teacher: false),
            LevelsTotal = levels.Count,
            LevelsDone = HomeworkQuestions.DoneCount(levels, progress)
        };
    }

    public async Task<HomeworkRecordDto> SubmitHomeworkAsync(Guid homeworkId, SubmitHomeworkRequest request, Actor actor, CancellationToken ct = default)
    {
        var (student, homework) = await StudentHomeworkAsync(homeworkId, actor, ct);
        if (HomeworkQuestions.Levels(homework.QuestionsJson).Count > 0)
            throw new ConflictException("This homework is done level by level.", "homework_has_levels");

        var answer = Required(request.AnswerText, "AnswerText", 4000);
        var now = DateTime.UtcNow;
        var status = now > homework.DueDate ? HomeworkSubmissionStatus.Late : HomeworkSubmissionStatus.Submitted;

        var existing = await _db.HomeworkSubmissions.FirstOrDefaultAsync(s => s.HomeworkId == homeworkId && s.StudentId == student.Id, ct);
        if (existing is { Status: HomeworkSubmissionStatus.Graded })
            throw new ConflictException("This homework has already been graded.", "already_graded");

        var submission = await OpenSubmissionAsync(homeworkId, student.Id, ct);
        submission.AnswerText = answer;
        submission.SubmittedAt = now;
        submission.Status = status;

        RegisterActivity(student);
        await _db.SaveChangesAsync(ct);
        return await StudentRecordAsync(homework, submission, ct);
    }

    /// <summary>A student finishes one level. Answers are checked at once; the next level opens.</summary>
    public async Task<HomeworkRecordDto> SubmitLevelAsync(Guid homeworkId, string levelId, SubmitLevelRequest request, Actor actor, CancellationToken ct = default)
    {
        var (student, homework) = await StudentHomeworkAsync(homeworkId, actor, ct);
        var levels = HomeworkQuestions.Levels(homework.QuestionsJson);
        var index = levels.FindIndex(l => l.Id == levelId);
        if (index < 0) throw new NotFoundException("HomeworkLevel", levelId);
        var level = levels[index];

        var submission = await OpenSubmissionAsync(homeworkId, student.Id, ct);
        var progress = HomeworkQuestions.Progress(submission.AnswersJson);
        if (progress.ContainsKey(level.Id))
            throw new ConflictException("This level is already finished.", "level_already_done");
        if (levels.Take(index).Any(l => !progress.ContainsKey(l.Id)))
            throw new ConflictException("Finish the previous level first.", "level_locked");

        var answers = new Dictionary<string, string>();
        foreach (var q in level.Questions)
        {
            var given = request.Answers.TryGetValue(q.Id, out var a) ? a?.Trim() ?? string.Empty : string.Empty;
            if (given.Length > 500)
                throw ValidationException.Field("Answers", "answer_too_long", "An answer can have at most 500 characters.");
            answers[q.Id] = given;
        }
        if (answers.Values.All(string.IsNullOrEmpty))
            throw ValidationException.Field("Answers", "required", "Answer at least one question.");

        var now = DateTime.UtcNow;
        progress[level.Id] = new HomeworkQuestions.LevelProgress(answers, level.Questions.Count(q => HomeworkQuestions.IsCorrect(answers[q.Id], q.CorrectAnswer)));
        submission.AnswersJson = HomeworkQuestions.Serialize(progress);

        var done = HomeworkQuestions.DoneCount(levels, progress);
        var totalQuestions = HomeworkQuestions.TotalQuestions(levels);
        var correct = levels.Where(l => progress.ContainsKey(l.Id)).Sum(l => progress[l.Id].Correct);
        submission.AnswerText = $"{done} / {levels.Count}";
        submission.SubmittedAt = now;
        submission.Score = (int)Math.Round(correct * (double)homework.MaxScore / totalQuestions, MidpointRounding.AwayFromZero);
        submission.TeacherFeedback = $"{correct} / {totalQuestions}";
        if (done == levels.Count)
        {
            submission.Status = HomeworkSubmissionStatus.Graded;
            submission.GradedAt = now;
        }
        else
        {
            submission.Status = HomeworkSubmissionStatus.Assigned;
            submission.GradedAt = null;
        }

        RegisterActivity(student);
        await _db.SaveChangesAsync(ct);
        return await StudentRecordAsync(homework, submission, ct);
    }

    // ---------- Exams ----------

    private async Task<(Exam Exam, Group? Group)> OwnExamAsync(Guid id, Actor actor, CancellationToken ct)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var exam = await _db.Exams.FirstOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("Exam", id);
        if (exam.TeacherId != teacherId)
            throw new ForbiddenException("You can only work with your own exams.", "not_own_exam");
        var group = exam.GroupId is null ? null : await _db.Groups.FirstOrDefaultAsync(g => g.Id == exam.GroupId, ct);
        return (exam, group);
    }

    private static void ApplyExam(Exam e, ExamRequest request)
    {
        e.Title = Required(request.Title, "Title", 200);
        e.Description = Optional(request.Description, 2000);
        e.Type = ParseEnum<ExamType>(request.Type, "Type", "invalid_exam_type");
        if (request.DurationMinutes is < 5 or > 600)
            throw ValidationException.Field("DurationMinutes", "number_range", "Duration must be from 5 to 600 minutes.",
                new Dictionary<string, string> { ["min"] = "5", ["max"] = "600" });
        e.DurationMinutes = request.DurationMinutes;
        if (request.PassingScorePercent is < 1 or > 100)
            throw ValidationException.Field("PassingScorePercent", "number_range", "Passing score must be from 1 to 100.",
                new Dictionary<string, string> { ["min"] = "1", ["max"] = "100" });
        e.PassingScorePercent = request.PassingScorePercent;
        if (request.ScheduledAt == default)
            throw ValidationException.Field("ScheduledAt", "required", "ScheduledAt is required.");
        e.ScheduledAt = Utc(request.ScheduledAt);
    }

    private async Task<ExamRecordDto> ExamDtoAsync(Guid id, CancellationToken ct) =>
        await _db.Exams.AsNoTracking().Where(e => e.Id == id)
            .Select(e => new ExamRecordDto
            {
                Id = e.Id,
                Title = e.Title,
                CourseTitle = e.Course.Title,
                GroupId = e.GroupId,
                GroupName = e.Group != null ? e.Group.Name : null,
                Description = e.Description,
                PassingScorePercent = e.PassingScorePercent,
                ResultsCount = _db.ExamResults.Count(r => r.ExamId == e.Id),
                Type = e.Type.ToString(),
                DurationMinutes = e.DurationMinutes,
                ScheduledAt = e.ScheduledAt
            })
            .FirstAsync(ct);

    public async Task<ExamRecordDto> CreateExamAsync(ExamRequest request, Actor actor, CancellationToken ct = default)
    {
        var group = await OwnGroupAsync(request.GroupId, actor, ct);
        var exam = new Exam { GroupId = group.Id, CourseId = group.CourseId, TeacherId = group.TeacherId, IsPublished = true };
        ApplyExam(exam, request);
        _db.Exams.Add(exam);

        Audit(_db, actor, "CreateExam", "Exam", exam.Id, new { exam.Title, exam.GroupId });
        await _db.SaveChangesAsync(ct);
        return await ExamDtoAsync(exam.Id, ct);
    }

    public async Task<ExamRecordDto> UpdateExamAsync(Guid id, ExamRequest request, Actor actor, CancellationToken ct = default)
    {
        var (exam, _) = await OwnExamAsync(id, actor, ct);
        if (request.GroupId != Guid.Empty && request.GroupId != exam.GroupId)
        {
            if (await _db.ExamResults.AnyAsync(r => r.ExamId == id, ct))
                throw new ConflictException("An exam with results cannot be moved to another group.", "exam_has_results");
            var target = await OwnGroupAsync(request.GroupId, actor, ct);
            exam.GroupId = target.Id;
            exam.CourseId = target.CourseId;
        }
        ApplyExam(exam, request);
        Audit(_db, actor, "UpdateExam", "Exam", exam.Id, new { exam.Title });
        await _db.SaveChangesAsync(ct);
        return await ExamDtoAsync(exam.Id, ct);
    }

    public async Task DeleteExamAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var (exam, _) = await OwnExamAsync(id, actor, ct);
        var results = await _db.ExamResults.Where(r => r.ExamId == id).ToListAsync(ct);
        _db.ExamResults.RemoveRange(results);
        _db.Exams.Remove(exam);
        Audit(_db, actor, "DeleteExam", "Exam", exam.Id, new { exam.Title });
        await _db.SaveChangesAsync(ct);
    }

    public async Task<ExamResultsDto> GetExamResultsAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var (exam, group) = await OwnExamAsync(id, actor, ct);
        return await BuildResultsAsync(exam, group, ct);
    }

    private async Task<ExamResultsDto> BuildResultsAsync(Exam exam, Group? group, CancellationToken ct)
    {
        List<(Guid StudentId, Guid UserId, string Name)> members = group is null ? [] : await MembersAsync(group.Id, ct);
        var results = await _db.ExamResults.AsNoTracking()
            .Where(r => r.ExamId == exam.Id)
            .Select(r => new { r.StudentId, r.Score, r.MaxScore, r.Percentage, r.IsPassed, r.TeacherRemarks, Name = r.Student.FirstName + " " + r.Student.LastName })
            .ToListAsync(ct);
        var byStudent = results.ToDictionary(r => r.StudentId);

        var rows = members.Select(m =>
        {
            byStudent.TryGetValue(m.StudentId, out var r);
            return new ExamResultRowDto
            {
                StudentId = m.StudentId,
                StudentName = m.Name,
                Score = r?.Score,
                MaxScore = r?.MaxScore,
                Percentage = r?.Percentage,
                IsPassed = r?.IsPassed,
                Remarks = r?.TeacherRemarks
            };
        }).ToList();

        var memberIds = members.Select(m => m.StudentId).ToHashSet();
        rows.AddRange(results.Where(r => !memberIds.Contains(r.StudentId)).Select(r => new ExamResultRowDto
        {
            StudentId = r.StudentId,
            StudentName = r.Name,
            Score = r.Score,
            MaxScore = r.MaxScore,
            Percentage = r.Percentage,
            IsPassed = r.IsPassed,
            Remarks = r.TeacherRemarks
        }));

        return new ExamResultsDto
        {
            ExamId = exam.Id,
            Title = exam.Title,
            PassingScorePercent = exam.PassingScorePercent,
            Students = rows
        };
    }

    public async Task<ExamResultsDto> SaveExamResultsAsync(Guid id, SaveExamResultsRequest request, Actor actor, CancellationToken ct = default)
    {
        var (exam, group) = await OwnExamAsync(id, actor, ct);
        if (request.MaxScore is <= 0 or > 1000)
            throw ValidationException.Field("MaxScore", "score_range", "MaxScore must be from 1 to 1000.",
                new Dictionary<string, string> { ["min"] = "1", ["max"] = "1000" });

        List<(Guid StudentId, Guid UserId, string Name)> members = group is null ? [] : await MembersAsync(group.Id, ct);
        var memberUsers = members.ToDictionary(m => m.StudentId, m => m.UserId);
        var existing = await _db.ExamResults.IgnoreQueryFilters()
            .Where(r => r.ExamId == id)
            .ToDictionaryAsync(r => r.StudentId, ct);

        var changed = 0;
        foreach (var entry in request.Results.DistinctBy(r => r.StudentId))
        {
            if (entry.Score is null) continue;
            if (!memberUsers.ContainsKey(entry.StudentId) && !existing.ContainsKey(entry.StudentId))
                throw ValidationException.Field("StudentId", "not_group_member", "This student is not in the group.");
            if (entry.Score < 0 || entry.Score > request.MaxScore)
                throw ValidationException.Field("Score", "score_range", $"Score must be from 0 to {request.MaxScore}.",
                    new Dictionary<string, string> { ["min"] = "0", ["max"] = request.MaxScore.ToString(CultureInfo.InvariantCulture) });

            var percentage = Math.Round(entry.Score.Value / request.MaxScore * 100m, 2);
            if (!existing.TryGetValue(entry.StudentId, out var row))
            {
                row = new ExamResult { ExamId = id, StudentId = entry.StudentId, StartedAt = exam.ScheduledAt };
                _db.ExamResults.Add(row);
            }
            else if (row.IsDeleted)
            {
                row.IsDeleted = false;
                row.DeletedAt = null;
            }
            row.Score = entry.Score.Value;
            row.MaxScore = request.MaxScore;
            row.Percentage = percentage;
            row.IsPassed = percentage >= exam.PassingScorePercent;
            row.TeacherRemarks = Optional(entry.Remarks, 2000);
            row.SubmittedAt ??= DateTime.UtcNow;
            changed++;
        }

        Audit(_db, actor, "SaveExamResults", "Exam", exam.Id, new { Count = changed });
        await _db.SaveChangesAsync(ct);
        return await BuildResultsAsync(exam, group, ct);
    }
}
