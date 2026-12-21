using System.Text.Json;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Domain.Exceptions;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Homework levels. The teacher's levels are kept as JSON on the homework
/// ([{id, title, questions:[{id, prompt, correctAnswer}]}]); a student's progress is kept as JSON
/// on their submission ({levelId: {answers, correct}}). A level opens when the one before it is finished.
/// </summary>
internal static class HomeworkQuestions
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private const int MaxLevels = 30;
    private const int MaxQuestionsPerLevel = 50;

    public sealed record StoredQuestion(string Id, string Prompt, string CorrectAnswer);
    public sealed record StoredLevel(string Id, string Title, List<StoredQuestion> Questions);
    public sealed record LevelProgress(Dictionary<string, string> Answers, int Correct);

    public static List<StoredLevel> Levels(string? json) =>
        string.IsNullOrWhiteSpace(json) ? [] : JsonSerializer.Deserialize<List<StoredLevel>>(json, Json) ?? [];

    public static Dictionary<string, LevelProgress> Progress(string? json) =>
        string.IsNullOrWhiteSpace(json) ? [] : JsonSerializer.Deserialize<Dictionary<string, LevelProgress>>(json, Json) ?? [];

    public static string? Serialize(Dictionary<string, LevelProgress> progress) =>
        progress.Count == 0 ? null : JsonSerializer.Serialize(progress, Json);

    /// <summary>Validates the teacher's levels and returns them as JSON (null when there are none).</summary>
    public static string? Build(List<HomeworkLevelInput> input)
    {
        if (input.Count == 0) return null;
        if (input.Count > MaxLevels)
            throw ValidationException.Field("Levels", "too_many_levels", $"A homework can have at most {MaxLevels} levels.");
        var levels = new List<StoredLevel>();
        foreach (var l in input)
        {
            var title = l.Title?.Trim() ?? string.Empty;
            if (title.Length == 0 || title.Length > 200)
                throw ValidationException.Field("Levels", "level_title", "Each level needs a title of up to 200 characters.");
            if (l.Questions.Count == 0)
                throw ValidationException.Field("Levels", "level_empty", "Each level needs at least one question.");
            if (l.Questions.Count > MaxQuestionsPerLevel)
                throw ValidationException.Field("Levels", "too_many", $"A level can have at most {MaxQuestionsPerLevel} questions.");
            var questions = new List<StoredQuestion>();
            foreach (var q in l.Questions)
            {
                var prompt = q.Prompt?.Trim() ?? string.Empty;
                var correct = q.CorrectAnswer?.Trim() ?? string.Empty;
                if (prompt.Length == 0 || prompt.Length > 1000)
                    throw ValidationException.Field("Levels", "question_prompt", "Each question needs a text of up to 1000 characters.");
                if (correct.Length == 0 || correct.Length > 500)
                    throw ValidationException.Field("Levels", "question_answer", "Each question needs a correct answer of up to 500 characters.");
                questions.Add(new StoredQuestion(Id(q.Id), prompt, correct));
            }
            levels.Add(new StoredLevel(Id(l.Id), title, questions));
        }
        return JsonSerializer.Serialize(levels, Json);
    }

    private static string Id(string? existing) => Guid.TryParse(existing, out var g) ? g.ToString() : Guid.NewGuid().ToString();

    private static string Normalize(string s) => string.Join(' ', s.Trim().ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    public static bool IsCorrect(string? given, string correct) =>
        !string.IsNullOrWhiteSpace(given) &&
        correct.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Any(c => Normalize(c) == Normalize(given));

    public static int TotalQuestions(List<StoredLevel> levels) => levels.Sum(l => l.Questions.Count);

    public static int DoneCount(List<StoredLevel> levels, Dictionary<string, LevelProgress> progress) => levels.Count(l => progress.ContainsKey(l.Id));

    /// <summary>The levels as one person sees them. The teacher gets right answers; a student gets locks and results.</summary>
    public static List<HomeworkLevelDto> View(List<StoredLevel> levels, Dictionary<string, LevelProgress> progress, bool teacher)
    {
        var result = new List<HomeworkLevelDto>();
        var previousDone = true;
        foreach (var l in levels)
        {
            var done = progress.TryGetValue(l.Id, out var p);
            var locked = !teacher && !done && !previousDone;
            result.Add(new HomeworkLevelDto
            {
                Id = l.Id,
                Title = l.Title,
                QuestionsCount = l.Questions.Count,
                Completed = !teacher && done,
                Locked = locked,
                Correct = !teacher && done ? p!.Correct : null,
                Questions = locked ? [] : l.Questions.Select(q =>
                {
                    // A finished level can't be redone, so the student may see the right answers.
                    if (teacher) return new HomeworkQuestionDto { Id = q.Id, Prompt = q.Prompt, CorrectAnswer = q.CorrectAnswer };
                    if (!done) return new HomeworkQuestionDto { Id = q.Id, Prompt = q.Prompt };
                    p!.Answers.TryGetValue(q.Id, out var given);
                    return new HomeworkQuestionDto { Id = q.Id, Prompt = q.Prompt, CorrectAnswer = q.CorrectAnswer, Given = given, IsCorrect = IsCorrect(given, q.CorrectAnswer) };
                }).ToList()
            });
            previousDone = done;
        }
        return result;
    }

    /// <summary>A student's answers level by level, with right answers, for the teacher.</summary>
    public static List<HomeworkLevelResultDto> Results(List<StoredLevel> levels, Dictionary<string, LevelProgress> progress) =>
        levels.Select(l =>
        {
            var done = progress.TryGetValue(l.Id, out var p);
            return new HomeworkLevelResultDto
            {
                LevelId = l.Id,
                Title = l.Title,
                Completed = done,
                Correct = done ? p!.Correct : 0,
                Total = l.Questions.Count,
                Items = !done ? [] : l.Questions.Select(q =>
                {
                    p!.Answers.TryGetValue(q.Id, out var given);
                    return new HomeworkAnswerItemDto { Prompt = q.Prompt, Given = given, CorrectAnswer = q.CorrectAnswer, IsCorrect = IsCorrect(given, q.CorrectAnswer) };
                }).ToList()
            };
        }).ToList();
}
