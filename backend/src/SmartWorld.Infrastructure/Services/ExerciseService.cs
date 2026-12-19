using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>Teacher-owned exercises. Every operation checks that the exercise belongs to the calling teacher.</summary>
public class ExerciseService : IExerciseService
{
    private readonly AppDbContext _db;

    public ExerciseService(AppDbContext db) => _db = db;

    private IQueryable<TeacherExerciseDto> Query(IQueryable<Exercise> source) =>
        source.AsNoTracking()
            .OrderBy(e => e.CefrLevel).ThenByDescending(e => e.CreatedAt)
            .Select(e => new TeacherExerciseDto
            {
                Id = e.Id,
                Title = e.Title,
                CefrLevel = e.CefrLevel,
                Description = e.Description,
                IsPublished = e.IsPublished,
                AttemptsCount = e.Attempts.Count(),
                CreatedAt = e.CreatedAt,
                Questions = e.Questions.OrderBy(q => q.OrderIndex).Select(q => new TeacherQuestionDto
                {
                    Id = q.Id,
                    OrderIndex = q.OrderIndex,
                    PromptRu = q.PromptRu,
                    PromptTg = q.PromptTg,
                    CorrectAnswer = q.CorrectAnswer
                }).ToList()
            });

    private async Task<TeacherExerciseDto> GetAsync(Guid exerciseId, CancellationToken ct) =>
        await Query(_db.Exercises.Where(e => e.Id == exerciseId)).FirstAsync(ct);

    private async Task<Exercise> GetOwnedAsync(Guid exerciseId, Actor actor, CancellationToken ct)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var exercise = await _db.Exercises.FirstOrDefaultAsync(e => e.Id == exerciseId, ct)
            ?? throw new NotFoundException("Exercise", exerciseId);
        if (exercise.TeacherId != teacherId) throw new ForbiddenException("You can only edit your own exercises.");
        return exercise;
    }

    public async Task<List<TeacherExerciseDto>> GetTeacherExercisesAsync(Actor actor, CancellationToken ct = default)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        return await Query(_db.Exercises.Where(e => e.TeacherId == teacherId)).ToListAsync(ct);
    }

    public async Task<TeacherExerciseDto> CreateExerciseAsync(ExerciseRequest request, Actor actor, CancellationToken ct = default)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        var exercise = new Exercise
        {
            TeacherId = teacherId,
            Title = Required(request.Title, "Title", 200),
            CefrLevel = CefrLevel(request.CefrLevel),
            Description = Optional(request.Description, 1000),
            IsPublished = request.IsPublished
        };
        _db.Exercises.Add(exercise);
        await _db.SaveChangesAsync(ct);
        return await GetAsync(exercise.Id, ct);
    }

    public async Task<TeacherExerciseDto> UpdateExerciseAsync(Guid exerciseId, ExerciseRequest request, Actor actor, CancellationToken ct = default)
    {
        var exercise = await GetOwnedAsync(exerciseId, actor, ct);
        exercise.Title = Required(request.Title, "Title", 200);
        exercise.CefrLevel = CefrLevel(request.CefrLevel);
        exercise.Description = Optional(request.Description, 1000);
        exercise.IsPublished = request.IsPublished;
        await _db.SaveChangesAsync(ct);
        return await GetAsync(exercise.Id, ct);
    }

    public async Task DeleteExerciseAsync(Guid exerciseId, Actor actor, CancellationToken ct = default)
    {
        await GetOwnedAsync(exerciseId, actor, ct);
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.StudentAnswers.IgnoreQueryFilters().Where(a => a.ExerciseAttempt.ExerciseId == exerciseId).ExecuteDeleteAsync(ct);
        await _db.ExerciseAttempts.IgnoreQueryFilters().Where(a => a.ExerciseId == exerciseId).ExecuteDeleteAsync(ct);
        await _db.Questions.IgnoreQueryFilters().Where(q => q.ExerciseId == exerciseId).ExecuteDeleteAsync(ct);
        await _db.Exercises.IgnoreQueryFilters().Where(e => e.Id == exerciseId).ExecuteDeleteAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task<TeacherExerciseDto> AddQuestionAsync(Guid exerciseId, QuestionRequest request, Actor actor, CancellationToken ct = default)
    {
        await GetOwnedAsync(exerciseId, actor, ct);
        var nextIndex = (await _db.Questions.Where(q => q.ExerciseId == exerciseId).MaxAsync(q => (int?)q.OrderIndex, ct) ?? 0) + 1;
        var question = new Question { ExerciseId = exerciseId, OrderIndex = nextIndex };
        ApplyQuestion(question, request);
        _db.Questions.Add(question);
        await _db.SaveChangesAsync(ct);
        return await GetAsync(exerciseId, ct);
    }

    public async Task<TeacherExerciseDto> UpdateQuestionAsync(Guid questionId, QuestionRequest request, Actor actor, CancellationToken ct = default)
    {
        var question = await _db.Questions.FirstOrDefaultAsync(q => q.Id == questionId, ct)
            ?? throw new NotFoundException("Question", questionId);
        await GetOwnedAsync(question.ExerciseId, actor, ct);
        ApplyQuestion(question, request);
        await _db.SaveChangesAsync(ct);
        return await GetAsync(question.ExerciseId, ct);
    }

    public async Task<TeacherExerciseDto> DeleteQuestionAsync(Guid questionId, Actor actor, CancellationToken ct = default)
    {
        var question = await _db.Questions.AsNoTracking().FirstOrDefaultAsync(q => q.Id == questionId, ct)
            ?? throw new NotFoundException("Question", questionId);
        await GetOwnedAsync(question.ExerciseId, actor, ct);
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.StudentAnswers.IgnoreQueryFilters().Where(a => a.QuestionId == questionId).ExecuteDeleteAsync(ct);
        await _db.Questions.IgnoreQueryFilters().Where(q => q.Id == questionId).ExecuteDeleteAsync(ct);
        await tx.CommitAsync(ct);
        return await GetAsync(question.ExerciseId, ct);
    }

    private static void ApplyQuestion(Question question, QuestionRequest request)
    {
        var ru = Optional(request.PromptRu, 1000);
        var tg = Optional(request.PromptTg, 1000);
        if (ru is null && tg is null)
        {
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["Prompt"] = ["Enter the question text in Russian and/or Tajik."]
            });
        }
        question.PromptRu = ru;
        question.PromptTg = tg;
        question.CorrectAnswer = Required(request.CorrectAnswer, "CorrectAnswer", 500);
    }
}
