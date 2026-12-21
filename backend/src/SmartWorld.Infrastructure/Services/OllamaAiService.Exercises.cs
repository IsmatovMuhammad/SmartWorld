using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using SmartWorld.Application.DTOs.Ai;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Exceptions;

namespace SmartWorld.Infrastructure.Services;

/// <summary>Practice tasks: writing them from a lesson, fixing a broken one, and explaining a student's mistake.</summary>
public partial class OllamaAiService
{
    /// <summary>Tasks written in one request; a longer set is asked for in parts so a small model keeps up.</summary>
    private const int MaxExercisesPerCall = 5;
    private const int MaxExercisesInSet = 10;

    private static readonly Dictionary<string, string> DialectRules = new()
    {
        ["postgresql"] = "PostgreSQL: LIMIT n, || or CONCAT for strings, COALESCE, ILIKE, EXTRACT, date arithmetic.",
        ["mysql"] = "MySQL: LIMIT n (or LIMIT offset, n), IFNULL, CONCAT, backticks for names are allowed. No FULL OUTER JOIN.",
        ["sqlite"] = "SQLite: LIMIT n, IFNULL, || for strings. Keep functions simple.",
        ["sqlserver"] = "SQL Server (T-SQL): SELECT TOP n instead of LIMIT, ISNULL, LEN, GETDATE(), CONCAT for strings, square brackets for names are allowed.",
        ["oracle"] = "Oracle: FETCH FIRST n ROWS ONLY instead of LIMIT, NVL, || for strings, SYSDATE, SELECT ... FROM dual."
    };

    private static readonly Dictionary<string, string> DialectNames = new()
    {
        ["postgresql"] = "PostgreSQL", ["mysql"] = "MySQL", ["sqlite"] = "SQLite", ["sqlserver"] = "SQL Server", ["oracle"] = "Oracle",
        ["python"] = "Python 3", ["javascript"] = "JavaScript"
    };

    private static readonly Dictionary<string, string> CodeRules = new()
    {
        ["python"] = "Python 3 with the standard library only. The program prints its result with print(). " +
                     "No input(), files, network, random numbers or current time, so the output is always the same.",
        ["javascript"] = "Plain JavaScript (no browser page, no Node modules). The program prints its result with console.log(). " +
                         "No prompt(), fetch, Math.random or current time, so the output is always the same."
    };

    private static readonly Dictionary<string, string> EnvironmentRules = new()
    {
        [CourseLessonExercise.EnvEditor] =
            "The student works in an online code editor: each task is small and focused (one query or a few lines of code).",
        [CourseLessonExercise.EnvIde] =
            "The student works in an IDE like in a real project: tasks are a bit bigger (several steps, functions, joins or grouping). " +
            "For code give starter code with TODO comments in setup.",
        [CourseLessonExercise.EnvPlayground] =
            "The student works in a code playground and experiments: for code put a short working example in setup that the student " +
            "changes and runs; the prompt says what to try and what to watch. The solution is one possible variant."
    };

    private static readonly string[] LevelNames = ["", "easy", "medium", "hard"];

    /// <summary>A lesson with less text than this gets the course's lectures as extra material.</summary>
    private const int MinOwnText = 300;

    /// <summary>1 easy … 3 hard, by the place of the task in the whole set.</summary>
    private static int LevelOf(int position, int total) => total <= 1 ? 1 : 1 + (position - 1) * 3 / total;

    public async Task<List<AiExerciseDraft>> GenerateExercisesAsync(GenerateExercisesRequest request, CancellationToken ct = default)
    {
        var count = Math.Clamp(request.Count, 1, MaxExercisesPerCall);
        var total = Math.Clamp(request.Total <= 0 ? count : request.Total, 1, MaxExercisesInSet);
        var start = Math.Clamp(request.StartLevel, 1, total);
        count = Math.Min(count, total - start + 1);

        var lesson = await _lessons.GetLessonSourceTextAsync(request.LessonId, MaxSourceChars, ct);
        var source = $"{lesson.Title}\n\n{lesson.Text}".Trim();
        // A practice lesson often has only a title or a few lines: the tasks then build on the course's lectures.
        if (lesson.Text.Length < MinOwnText)
        {
            var course = await _lessons.GetCourseMaterialAsync(request.LessonId, MaxSourceChars - source.Length, ct);
            if (course.Length > 0)
                source += $"\n\nThe tasks practise the topic \"{lesson.Title}\". Material of the course for it:\n{course}";
        }
        if (source.Length == 0)
            throw ValidationException.Field("Source", "source_required", "The lesson has no text or PDF to make exercises from.");

        var kind = request.Kind is "sql" or "code" or "text" ? request.Kind : "auto";
        var env = CourseLessonExercise.Environments.Contains(request.Environment) ? request.Environment! : CourseLessonExercise.EnvEditor;
        var language = (request.CodeLanguage ?? string.Empty).Trim().ToLowerInvariant();
        if (kind == "sql" && !CourseLessonExercise.SqlDialects.Contains(language)) language = "postgresql";
        if (kind == "code" && !CourseLessonExercise.CodeLanguages.Contains(language)) language = "python";
        // In "auto" the earlier SQL tasks' tables are shared too, so a lesson's SQL tasks all use one database.
        var sharedSetup = kind is "sql" or "auto" ? (request.Setup ?? string.Empty).Trim() : string.Empty;

        var system = new StringBuilder(
            "You are a teacher who writes practice tasks a student solves after a lesson. The tasks are checked automatically. " +
            $"Write every text for the student (prompt and hint) in {HumanLanguage(request.Language)}. " +
            "Every task: prompt = one clear task; hint = a short tip WITHOUT the answer; solution = a correct answer. " +
            "Use only what the lesson teaches. Tasks go strictly from easy to hard. Never repeat a task. ");
        system.Append(kind switch
        {
            "sql" => SqlRules(language, sharedSetup.Length > 0),
            "code" => CodeRulesFor(language),
            "text" => TextRules(),
            _ => "Choose the kind by the lesson: \"sql\" when it is about SQL or databases (" + SqlRules("postgresql", sharedSetup.Length > 0) + "), " +
                 "\"code\" when it is about programming (" + CodeRulesFor("python") + "), otherwise \"text\" (" + TextRules() + ")."
        });
        if (kind != "text") system.Append(' ').Append(EnvironmentRules[env]);

        var user = new StringBuilder();
        user.Append($"Write exactly {count} tasks for this lesson. They are tasks {start}-{start + count - 1} of a set of {total}:\n");
        for (var p = start; p < start + count; p++)
            user.Append($"- task {p} of {total}: {LevelNames[LevelOf(p, total)]}\n");
        if (request.Previous is { Count: > 0 } previous)
        {
            user.Append("\nTasks already written (do not repeat them, continue from their level):\n");
            foreach (var prev in previous.TakeLast(10)) user.Append("- ").Append(Cut(prev, 300)).Append('\n');
        }
        if (sharedSetup.Length > 0)
            user.Append("\nUse exactly these tables and leave setup empty:\n").Append(Cut(sharedSetup, 6000)).Append('\n');
        user.Append("\nLesson:\n").Append(source);

        var schema = new
        {
            type = "object",
            properties = new
            {
                exercises = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object",
                        properties = new
                        {
                            kind = new { type = "string", @enum = kind == "auto" ? new[] { "sql", "code", "text" } : new[] { kind } },
                            prompt = new { type = "string" },
                            setup = new { type = "string" },
                            solution = new { type = "string" },
                            hint = new { type = "string" }
                        },
                        required = new[] { "kind", "prompt", "setup", "solution", "hint" }
                    }
                }
            },
            required = new[] { "exercises" }
        };

        var raw = await SendAsync([new("system", system.ToString()), new("user", user.ToString())], schema, ct,
            think: request.Deep, maxTokens: request.Deep ? 14000 : 6000);
        List<ExerciseItem> items;
        try
        {
            items = JsonSerializer.Deserialize<ExercisesResponse>(raw, Json)?.Exercises ?? [];
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Ollama returned exercises that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }

        // A lesson's SQL tasks share one database: the first tables written are used by every task without its own.
        var firstSetup = sharedSetup.Length > 0 ? sharedSetup
            : items.Select(i => (i.Setup ?? string.Empty).Trim()).FirstOrDefault(x => x.Length > 0) ?? string.Empty;
        var drafts = new List<AiExerciseDraft>();
        foreach (var item in items)
        {
            var itemKind = kind != "auto" ? kind : item.Kind is "sql" or "code" ? item.Kind : "text";
            var itemLanguage = kind != "auto" ? language : itemKind == "sql" ? "postgresql" : itemKind == "code" ? "python" : string.Empty;
            var setup = itemKind switch
            {
                "sql" => sharedSetup.Length > 0 ? sharedSetup : (item.Setup ?? string.Empty).Trim() is { Length: > 0 } own ? own : firstSetup,
                "code" => (item.Setup ?? string.Empty).Trim(),
                _ => string.Empty
            };
            var position = start + drafts.Count;
            var draft = new AiExerciseDraft
            {
                Kind = itemKind,
                CodeLanguage = itemLanguage,
                Environment = itemKind == "text" ? CourseLessonExercise.EnvEditor : env,
                Difficulty = LevelOf(position, total),
                Prompt = Cut(item.Prompt, 2000),
                Setup = Cut(setup, 20000),
                Solution = Cut(StripFences(item.Solution), 4000),
                Hint = Cut(item.Hint, 1000)
            };
            if (draft.Prompt.Length == 0 || draft.Solution.Length == 0) continue;
            drafts.Add(draft);
            if (drafts.Count == count) break;
        }
        if (drafts.Count == 0)
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        return drafts;
    }

    public async Task<AiExerciseDraft> FixExerciseAsync(FixExerciseRequest request, CancellationToken ct = default)
    {
        var task = request.Exercise;
        var kind = task.Kind is "sql" or "code" ? task.Kind : "text";
        var language = task.CodeLanguage;
        var rules = kind == "sql" ? SqlRules(CourseLessonExercise.SqlDialects.Contains(language) ? language : "postgresql", false)
            : kind == "code" ? CodeRulesFor(CourseLessonExercise.CodeLanguages.Contains(language) ? language : "python")
            : TextRules();
        var system = "You fix a broken practice task. Its model answer fails when it is run. Find the cause and fix setup and/or solution " +
                     "so the solution runs and gives a non-empty result. Keep the meaning and the level of the task. " +
                     $"Write prompt and hint in {HumanLanguage(request.Language)}. " + rules;
        var user = $"Task:\n{task.Prompt}\n\nSetup:\n{task.Setup}\n\nSolution:\n{task.Solution}\n\nHint:\n{task.Hint}\n\n" +
                   $"Error when the solution runs:\n{Cut(request.Error, 2000)}";
        var schema = new
        {
            type = "object",
            properties = new
            {
                prompt = new { type = "string" },
                setup = new { type = "string" },
                solution = new { type = "string" },
                hint = new { type = "string" }
            },
            required = new[] { "prompt", "setup", "solution", "hint" }
        };
        var raw = await SendAsync([new("system", system), new("user", user)], schema, ct,
            think: request.Deep, maxTokens: request.Deep ? 10000 : 4000);
        try
        {
            var item = JsonSerializer.Deserialize<ExerciseItem>(raw, Json);
            var solution = Cut(StripFences(item?.Solution), 4000);
            if (item is null || solution.Length == 0) throw new JsonException("Empty fix.");
            return task with
            {
                Prompt = Cut(item.Prompt, 2000) is { Length: > 0 } p ? p : task.Prompt,
                Setup = kind == "text" ? string.Empty : Cut(item.Setup, 20000) is { Length: > 0 } s ? s : task.Setup,
                Solution = solution,
                Hint = Cut(item.Hint, 1000)
            };
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Ollama returned a fix that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }
    }

    public async Task<AiExplanationDto> ExplainMistakeAsync(ExplainMistakeRequest request, CancellationToken ct = default)
    {
        var task = await _lessons.GetExerciseForAiAsync(request.ExerciseId, ct);
        var code = Cut(request.Code, 4000);
        if (code.Length == 0)
            throw ValidationException.Field("Code", "code_required", "Write the code first.");

        var tech = DialectNames.TryGetValue(task.CodeLanguage, out var name) ? name : task.Kind == "sql" ? "SQL" : "the answer";
        var system =
            $"You are a kind programming tutor. A student solved a {tech} task and got it wrong. " +
            $"Answer in {HumanLanguage(request.Language)}, in 2-4 short sentences, no markdown headings. " +
            "First name the line with the mistake (\"line N\"), then explain the logical reason in simple words " +
            "and give a hint how to fix it. Never write the full correct solution or the whole corrected code; " +
            "you may show one small corrected piece of at most one line.";
        var numbered = string.Join('\n', code.Split('\n').Select((l, i) => $"{i + 1}| {l}"));
        var user = new StringBuilder();
        user.Append($"Task:\n{task.Prompt}\n\n");
        if (task.Kind == "sql" && task.Setup.Length > 0) user.Append($"Tables:\n{Cut(task.Setup, 3000)}\n\n");
        user.Append($"Correct solution (for you only, do not show it):\n{Cut(task.Solution, 3000)}\n\n");
        user.Append($"Student's code (line numbers on the left):\n{numbered}\n\n");
        if (!string.IsNullOrWhiteSpace(request.Error))
            user.Append($"Error: {Cut(request.Error, 1000)}" + (request.ErrorLine is { } l ? $" (line {l})" : "") + "\n");
        if (!string.IsNullOrWhiteSpace(request.Difference))
            user.Append($"It runs, but the result is wrong: {Cut(request.Difference, 1500)}\n");

        var text = (await SendAsync([new("system", system), new("user", user.ToString())], format: null, ct, think: false, maxTokens: 400)).Trim();
        text = Regex.Replace(text, @"^#+\s*", string.Empty, RegexOptions.Multiline).Trim();
        if (text.Length == 0)
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        var line = Regex.Match(text, @"(?:line|строк\w*|сатр\w*)\s*(?:№\s*)?(\d{1,4})", RegexOptions.IgnoreCase);
        return new AiExplanationDto
        {
            Text = Cut(text, 2000),
            Line = line.Success && int.TryParse(line.Groups[1].Value, out var n) ? n : request.ErrorLine
        };
    }

    private static string SqlRules(string dialect, bool tablesGiven) =>
        $"Kind \"sql\" in the {DialectNames[dialect]} dialect: the student writes ONE SELECT query. " +
        (tablesGiven
            ? "The tables are given; never change them. "
            : "setup creates 1-2 realistic tables on one theme (for example patients, orders, products, students) with clear " +
              "snake_case columns and fills them with 10-15 varied rows. setup must be portable SQL that works in every database: " +
              "CREATE TABLE with only INT, VARCHAR(n), DECIMAL(p,s) and DATE columns (no AUTO_INCREMENT, IDENTITY, SERIAL, " +
              "ENGINE or other options), then INSERT INTO ... VALUES with plain values ('2024-05-01' for dates). " +
              "Every sql task of the lesson uses the same setup. ") +
        "The prompt names the exact columns to show, like \"Show first name, last name and city of patients from Hamilton\". " +
        "solution is ONE correct SELECT that lists those columns in that order (never SELECT *), ending with ;. " +
        $"Use the syntax of {DialectNames[dialect]}: {DialectRules[dialect]} " +
        "The tables already exist when the student starts: never ask to create tables or insert rows.";

    private static string CodeRulesFor(string language) =>
        $"Kind \"code\" in {DialectNames[language]}: the student writes a program; it is correct when it prints exactly the same " +
        $"output as solution. {CodeRules[language]} The prompt says exactly what to print and in which format. " +
        "setup is starter code for the student (it may be empty); solution is the full working program.";

    private static string TextRules() =>
        "Kind \"text\": the prompt is a question with a short exact answer (a word, a number or a command); setup is empty; " +
        "solution lists accepted answers, one per line.";

    private static string HumanLanguage(string? code) => (code ?? "ru").ToLowerInvariant() switch
    {
        "en" => "English",
        "tg" => "Tajik (Cyrillic script)",
        _ => "Russian"
    };

    /// <summary>Small models sometimes wrap code in ``` fences.</summary>
    private static string StripFences(string? value)
    {
        var text = (value ?? string.Empty).Trim();
        var fenced = Regex.Match(text, @"^```[\w+-]*\s*\n(.*?)\n?```\s*$", RegexOptions.Singleline);
        return fenced.Success ? fenced.Groups[1].Value.Trim() : text;
    }

    private sealed record ExercisesResponse(List<ExerciseItem>? Exercises);

    private sealed record ExerciseItem(string? Kind, string? Prompt, string? Setup, string? Solution, string? Hint);
}
