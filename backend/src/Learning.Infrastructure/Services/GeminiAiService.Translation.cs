using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using Learning.Application.DTOs.Ai;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>Practice tasks in another language: only the words for the student change, never the program.</summary>
public partial class GeminiAiService
{
    public async Task<List<ExerciseTranslationDto>> TranslateExercisesAsync(
        IReadOnlyList<ExerciseToTranslate> tasks, string language, CancellationToken ct = default)
    {
        var system =
            $"You translate practice tasks for students. Write prompt and hint of every task in {HumanLanguage(language)}, in simple words and natural word order, as a teacher speaks, not word for word. " +
            "A task that is already in this language stays as it is. An empty hint stays empty. " +
            "Keep exactly, without translating: code, commands, names of tables, columns, variables and programming languages, numbers, " +
            "and every text the program must print or read, because the student's result is compared with it. " +
            "The solution is given only so that you understand the task: never reveal it. " +
            "For kind \"text\" the student types one of the lines of solution. If that answer is an ordinary word of some human language, " +
            "say in the prompt in which language to write the answer. Put every accepted answer, as it is written in that language, into answers. " +
            "For kind \"choice\" translate choices into answers: exactly as many, in the same order, all different. Numbers never change; money and units are written as this language writes them (сомонӣ: сомони in Russian, somoni in English). " +
            "When the task teaches a language, the words and sentences being learned stay as they are, also in answers. " +
            "For every other kind answers is empty. Return every task with its number.";

        var schema = new
        {
            type = "object",
            properties = new
            {
                tasks = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object",
                        properties = new { number = new { type = "integer" }, prompt = new { type = "string" }, hint = new { type = "string" }, answers = new { type = "array", items = new { type = "string" } } },
                        required = new[] { "number", "prompt", "hint", "answers" }
                    }
                }
            },
            required = new[] { "tasks" }
        };
        var question = JsonSerializer.Serialize(
            tasks.Select((x, i) => new { number = i + 1, x.Kind, x.Prompt, x.Hint, x.Solution, choices = IsChoice(x) ? ChoiceAnswers.Parse(x.Setup) : [] }), Json);

        var raw = await SendAsync([new("system", system), new("user", question)], schema, ct,
            maxTokens: 16000, usable: json => ToTranslations(json, tasks, language) is not null);
        return ReadTranslations(raw, tasks, language);
    }

    private List<ExerciseTranslationDto> ReadTranslations(string raw, IReadOnlyList<ExerciseToTranslate> tasks, string language)
    {
        if (IsUsable(raw, json => ToTranslations(json, tasks, language) is not null)) return ToTranslations(raw, tasks, language)!;
        _logger.LogWarning("Gemini returned a translation that could not be read.");
        throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
    }

    /// <summary>Null when a task is missing, so that a half-translated lesson is never saved.</summary>
    private static List<ExerciseTranslationDto>? ToTranslations(string json, IReadOnlyList<ExerciseToTranslate> tasks, string language)
    {
        var answers = JsonSerializer.Deserialize<TranslationResponse>(json, Json)?.Tasks ?? [];
        var result = new List<ExerciseTranslationDto>();
        for (var i = 0; i < tasks.Count; i++)
        {
            var answer = answers.FirstOrDefault(x => x.Number == i + 1);
            var prompt = Cut(answer?.Prompt, 2000);
            if (prompt.Length == 0) return null;
            if (AnswersOf(tasks[i], answer!) is not { } translated) return null;
            // The output of a program must not change, so only questions get the money of their language.
            var isQuestion = IsChoice(tasks[i]) || tasks[i].Kind == CourseLessonExercise.KindText;
            string Money(string text) => isQuestion ? WithMoneyIn(language, text) : text;
            result.Add(new ExerciseTranslationDto(tasks[i].Id, Money(prompt), Money(Cut(answer!.Hint, 1000)), Money(translated)));
        }
        return result;
    }

    private static bool IsChoice(ExerciseToTranslate task) => task.Kind == CourseLessonExercise.KindChoice;

    /// <summary>
    /// The answers, one per line. Null when a test question did not get four different ones or a number in them changed.
    /// A formula has nothing to translate, so it is taken from the task: the AI sometimes mixes up its letters.
    /// </summary>
    private static string? AnswersOf(ExerciseToTranslate task, TranslatedTask answer)
    {
        if (!IsChoice(task) && task.Kind != CourseLessonExercise.KindText) return string.Empty;
        var lines = (answer.Answers ?? []).Select(x => string.Join(' ', ChoiceAnswers.Parse(x))).Where(x => x.Length > 0).ToArray();
        if (!IsChoice(task)) return lines.Length > 0 ? string.Join('\n', lines) : task.Solution;

        var originals = ChoiceAnswers.Parse(task.Setup);
        if (lines.Length != originals.Length) return null;
        var kept = originals.Select((original, i) => HasWord().IsMatch(original) ? lines[i] : original).ToArray();
        var sameNumbers = originals.Zip(kept).All(x => NumbersOf(x.First).SequenceEqual(NumbersOf(x.Second)));
        return sameNumbers && kept.Distinct().Count() == kept.Length ? string.Join('\n', kept) : null;
    }

    /// <summary>The AI writes the name of the money now one way, now another.</summary>
    private static string WithMoneyIn(string language, string text) => language switch
    {
        "ru" => text.Replace("сомонӣ", "сомони"),
        "en" => text.Replace("сомонӣ", "somoni"),
        _ => text
    };

    private static IEnumerable<string> NumbersOf(string text) => Number().Matches(text).Select(x => x.Value);

    /// <summary>Two letters in a row: "10 км" has a word, "t = S ÷ v" has none.</summary>
    [GeneratedRegex(@"\p{L}{2,}")]
    private static partial Regex HasWord();

    [GeneratedRegex(@"\d+")]
    private static partial Regex Number();

    private sealed record TranslationResponse(List<TranslatedTask>? Tasks);

    private sealed record TranslatedTask(int Number, string? Prompt, string? Hint, List<string>? Answers);
}
