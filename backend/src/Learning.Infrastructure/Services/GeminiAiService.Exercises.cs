using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using Learning.Application.DTOs.Ai;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>Practice tasks: writing them from a lesson, fixing a broken one, and explaining a student's mistake.</summary>
public partial class GeminiAiService
{
    /// <summary>Tasks written in one request; a longer set is asked for in parts, so no answer gets too long.</summary>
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
        ["python"] = "Python 3", ["javascript"] = "JavaScript", ["typescript"] = "TypeScript", ["csharp"] = "C#", ["java"] = "Java",
        ["cpp"] = "C++", ["c"] = "C", ["go"] = "Go", ["rust"] = "Rust", ["php"] = "PHP", ["ruby"] = "Ruby", ["kotlin"] = "Kotlin",
        ["swift"] = "Swift", ["dart"] = "Dart", ["scala"] = "Scala 3", ["fsharp"] = "F#", ["vb"] = "Visual Basic .NET", ["lua"] = "Lua",
        ["perl"] = "Perl 5", ["r"] = "R", ["julia"] = "Julia", ["haskell"] = "Haskell", ["elixir"] = "Elixir", ["pascal"] = "Pascal (Free Pascal)",
        ["groovy"] = "Groovy", ["bash"] = "Bash", ["powershell"] = "Windows PowerShell 5.1"
    };

    private static readonly Dictionary<string, string> CodeRules = new()
    {
        ["python"] = "Python 3 with the standard library only. The program prints its result with print(). " +
                     "No input(), files, network, random numbers or current time, so the output is always the same.",
        ["javascript"] = "Plain JavaScript (no browser page, no Node modules). The program prints its result with console.log(). " +
                         "No prompt(), fetch, Math.random or current time, so the output is always the same.",
        ["typescript"] = PlainProgram + "Print with console.log(). Node removes only the types, so no enum, namespace or parameter properties.",
        ["csharp"] = PlainProgram + "C# 14 on .NET 10, print with Console.WriteLine(). Top-level statements are fine; no NuGet packages. " +
                     "Format decimals with CultureInfo.InvariantCulture.",
        ["java"] = PlainProgram + "The first class is Main with public static void main(String[] args).",
        ["fsharp"] = PlainProgram + "It is an .fsx script, print with printfn.",
        ["vb"] = PlainProgram + "Module Program with Sub Main(), Imports System at the top.",
        ["cpp"] = PlainProgram + "C++20 with int main(), print with std::cout.",
        ["php"] = PlainProgram + "It starts with <?php, print with echo.",
        ["scala"] = PlainProgram + "The entry point is @main def main()."
    };

    private const string PlainProgram =
        "One complete program in one file, standard library only, that prints its result. " +
        "No keyboard input, files, network, other programs, random numbers or current time, so the output is always the same. ";

    /// <summary>A lecture about a language that cannot be run here must not get Python code because of that.</summary>
    private const string OtherLanguageRule =
        "If the lecture teaches another programming language (C#, Java, C++ ...), use ONLY that language, the one its code is written in: " +
        "never translate it to Python or JavaScript. ";

    private static readonly Dictionary<string, string> EnvironmentRules = new()
    {
        [CourseLessonExercise.EnvEditor] =
            "The student works in an online code editor: each task is small and focused (one query or a few lines of code).",
        [CourseLessonExercise.EnvIde] =
            "The student works in an IDE like in a real project: tasks are a bit bigger (several steps, functions, joins or grouping). " +
            "For code give starter code with TODO comments in setup.",
        [CourseLessonExercise.EnvPlayground] =
            "The student works in a code playground and experiments: for code put a short working example in setup that the student " +
            "changes and runs; the prompt says exactly what to change and what the result must be, so that only one result is right: " +
            "it is compared with the result of the solution. The unchanged example must give another result than the solution."
    };

    /// <summary>"Auto": the model names the language of a code task, or this for a task without code.</summary>
    private const string NoCode = "none";

    private static readonly string[] LevelNames = ["", "easy", "medium", "hard"];

    /// <summary>A lesson with less text than this gets the course's lectures as extra material.</summary>
    private const int MinOwnText = 300;

    /// <summary>1 easy … 3 hard: the level asked for, or (0) by the place of the task in the whole set.</summary>
    private static int LevelOf(int position, int total, int asked) =>
        asked > 0 ? asked : total <= 1 ? 1 : 1 + (position - 1) * 3 / total;

    public async Task<List<AiExerciseDraft>> GenerateExercisesAsync(GenerateExercisesRequest request, CancellationToken ct = default)
    {
        var count = Math.Clamp(request.Count, 1, MaxExercisesPerCall);
        var total = Math.Clamp(request.Total <= 0 ? count : request.Total, 1, MaxExercisesInSet);
        var start = Math.Clamp(request.StartLevel, 1, total);
        count = Math.Min(count, total - start + 1);
        var level = Math.Clamp(request.Difficulty, 0, 3);

        var (source, category) = await LessonMaterialAsync(request.LessonId, "The tasks practise", ct);

        // Chemistry or English has no code: there every task is a question, whatever was asked for.
        var kind = SubjectRules.TaskKind(category, request.Kind);
        var runs = kind == "auto" || CourseLessonExercise.RunnableKinds.Contains(kind);
        var mixed = kind == StudyRules.Mix;
        var spoken = mixed || CourseLessonExercise.SpokenKinds.Contains(kind);
        var env = CourseLessonExercise.Environments.Contains(request.Environment) ? request.Environment! : CourseLessonExercise.EnvEditor;
        var language = (request.CodeLanguage ?? string.Empty).Trim().ToLowerInvariant();
        if (kind == "sql" && !CourseLessonExercise.SqlDialects.Contains(language)) language = "postgresql";
        if (kind == "code" && !CourseLessonExercise.CodeLanguages.Contains(language)) language = "python";
        string[] autoLanguages = [.. CourseLessonExercise.BrowserLanguages,
            .. CourseLessonExercise.CodeLanguages.Except(CourseLessonExercise.BrowserLanguages).Intersect(request.RunnableLanguages ?? [])];
        // In "auto" the earlier SQL tasks' tables are shared too, so a lesson's SQL tasks all use one database.
        var sharedSetup = kind is "sql" or "auto" ? (request.Setup ?? string.Empty).Trim() : string.Empty;

        var system = new StringBuilder(
            "You are a teacher who writes practice tasks a student solves after a lesson. The tasks are checked automatically. " +
            (spoken
                ? $"The language of the student is {HumanLanguage(request.Language)}. " +
                  "Every task: prompt, solution and hint are short; the hint never gives the answer away. "
                : $"Write every text for the student (prompt and hint) in {HumanLanguage(request.Language)}. " +
                  "Every task: prompt = one clear task; hint = a short tip WITHOUT the answer; solution = a correct answer. ") +
            "Use only what the lesson teaches. " +
            (level > 0 ? $"Every task is {LevelNames[level]}: none is easier or harder. " : "Tasks go strictly from easy to hard. ") +
            "Never repeat a task. ");
        system.Append(kind switch
        {
            "sql" => SqlRules(language, sharedSetup.Length > 0),
            "code" => CodeRulesFor(language),
            "text" => TextRules(),
            "choice" => ChoiceRules,
            "word" => StudyRules.Card,
            "sentence" => StudyRules.Sentence(category),
            StudyRules.Mix when StudyRules.IsLanguage(category) => $"{StudyRules.Card} {StudyRules.Sentence(category)} {ChoiceRules} {TextRules()}",
            StudyRules.Mix => $"{ChoiceRules} {TextRules()}",
            _ => "Choose the kind by the lesson: \"sql\" when it is about SQL or databases (" + SqlRules("postgresql", sharedSetup.Length > 0) + "), " +
                 "\"code\" when it is about programming in one of these languages (" + AutoCodeRules(autoLanguages) + "), otherwise \"text\" (" + TextRules() + "). " +
                 OtherLanguageRule + $"codeLanguage is the language of a \"code\" task, and \"{NoCode}\" for the other kinds. " +
                 "If the lesson's language is not in the list above, every task has the kind \"text\": the prompt shows a few lines of that code and asks what the " +
                 "program prints, or asks for one missing word or one short line of code; solution lists every correct way to write it."
        });
        if (runs) system.Append(' ').Append(EnvironmentRules[env]);
        system.Append(' ').Append(SubjectRules.ForTasks(category));

        var user = new StringBuilder();
        user.Append($"Write exactly {count} tasks for this lesson. They are tasks {start}-{start + count - 1} of a set of {total}:\n");
        for (var p = start; p < start + count; p++)
            user.Append($"- task {p} of {total}: {LevelNames[LevelOf(p, total, level)]}{(mixed ? $", kind \"{StudyRules.KindOf(category, p, total)}\"" : "")}\n");
        if (request.Previous is { Count: > 0 } previous)
        {
            user.Append(level > 0 ? "\nTasks already written (do not repeat them):\n" : "\nTasks already written (do not repeat them, continue from their level):\n");
            foreach (var prev in previous.TakeLast(10)) user.Append("- ").Append(Cut(prev, 300)).Append('\n');
        }
        var instruction = Cut(request.Instruction, 1000);
        if (instruction.Length > 0)
            user.Append("\nWishes of the teacher (follow what they say about the topic and style of the tasks; " +
                        "the number and the level of the tasks are set above):\n").Append(instruction).Append('\n');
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
                    minItems = count,
                    maxItems = count,
                    items = new
                    {
                        type = "object",
                        properties = new
                        {
                            kind = new { type = "string", @enum = kind == "auto" ? ["sql", "code", "text"] : mixed ? StudyRules.Kinds(category) : new[] { kind } },
                            codeLanguage = new { type = "string", @enum = kind == "auto" ? [.. autoLanguages, NoCode] : spoken ? CourseLessonExercise.SpokenLanguages : new[] { language.Length > 0 ? language : NoCode } },
                            prompt = new { type = "string" },
                            setup = new { type = "string" },
                            solution = new { type = "string" },
                            hint = new { type = "string" }
                        },
                        required = new[] { "kind", "codeLanguage", "prompt", "setup", "solution", "hint" }
                    }
                }
            },
            required = new[] { "exercises" }
        };

        var raw = await SendAsync([new("system", system.ToString()), new("user", user.ToString())], schema, ct,
            think: request.Deep, maxTokens: 32000,
            usable: json => (JsonSerializer.Deserialize<ExercisesResponse>(json, Json)?.Exercises ?? [])
                .Any(e => !string.IsNullOrWhiteSpace(e.Prompt) && !string.IsNullOrWhiteSpace(e.Solution)));
        List<ExerciseItem> items;
        try
        {
            items = JsonSerializer.Deserialize<ExercisesResponse>(raw, Json)?.Exercises ?? [];
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Gemini returned exercises that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }

        // A lesson's SQL tasks share one database: the first tables written are used by every task without its own.
        var firstSetup = sharedSetup.Length > 0 ? sharedSetup
            : items.Select(i => (i.Setup ?? string.Empty).Trim()).FirstOrDefault(x => x.Length > 0) ?? string.Empty;
        var drafts = new List<AiExerciseDraft>();
        foreach (var item in items)
        {
            var itemKind = mixed ? StudyRules.Kinds(category).Contains(item.Kind) ? item.Kind! : CourseLessonExercise.KindText
                : kind != "auto" ? kind : item.Kind is "sql" or "code" ? item.Kind : "text";
            var itemLanguage = spoken ? (StudyRules.IsLanguage(category) ? SpokenLanguageOf(itemKind, item.CodeLanguage) : string.Empty) : kind != "auto" ? language : itemKind == "sql" ? "postgresql" : itemKind == "code" ? item.CodeLanguage ?? string.Empty : string.Empty;
            // Code in an unnamed language cannot be checked, and guessing Python would turn C# into Python.
            if (kind == "auto" && itemKind == "code" && !autoLanguages.Contains(itemLanguage)) continue;
            var solution = StripFences(item.Solution);
            var answers = itemKind == CourseLessonExercise.KindChoice ? CleanAnswers(item.Setup, ref solution) : [];
            // A test question without exactly one right answer would be unfair, so it is left out.
            if (itemKind == CourseLessonExercise.KindChoice && !ChoiceAnswers.AreValid(answers, solution)) continue;
            if (itemKind == CourseLessonExercise.KindSentence && !SentenceWords.CanBeBuilt(solution)) continue;
            var setup = itemKind switch
            {
                "sentence" => SentenceWords.CleanExtraWords(item.Setup, solution),
                "choice" => string.Join('\n', answers),
                "sql" => sharedSetup.Length > 0 ? sharedSetup : (item.Setup ?? string.Empty).Trim() is { Length: > 0 } own ? own : firstSetup,
                "code" => (item.Setup ?? string.Empty).Trim(),
                _ => string.Empty
            };
            var position = start + drafts.Count;
            var draft = new AiExerciseDraft
            {
                Kind = itemKind,
                CodeLanguage = itemLanguage,
                Environment = runs ? env : CourseLessonExercise.EnvEditor,
                Difficulty = LevelOf(position, total, level),
                Prompt = Cut(item.Prompt, 2000),
                Setup = Cut(setup, 20000),
                Solution = Cut(solution, 4000),
                Hint = Cut(HintWithoutAnswer(item.Hint, solution), 1000)
            };
            if (draft.Prompt.Length == 0 || draft.Solution.Length == 0) continue;
            drafts.Add(draft);
            if (drafts.Count == count) break;
        }
        if (drafts.Count == 0)
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        return drafts;
    }

    /// <summary>
    /// The title and text of a lesson for the model, and the category of its course. A practice lesson often has only a title or a few lines:
    /// then the course's lectures are added, and <paramref name="purpose"/> tells the model what the title is for.
    /// </summary>
    private async Task<(string Source, string Category)> LessonMaterialAsync(Guid lessonId, string purpose, CancellationToken ct)
    {
        var lesson = await _lessons.GetLessonSourceTextAsync(lessonId, MaxSourceChars, ct);
        var source = $"{lesson.Title}\n\n{lesson.Text}".Trim();
        if (lesson.Text.Length < MinOwnText)
        {
            var course = await _lessons.GetCourseMaterialAsync(lessonId, MaxSourceChars - source.Length, ct);
            if (course.Length > 0)
                source += $"\n\n{purpose} the topic \"{lesson.Title}\". Material of the course for it:\n{course}";
        }
        if (source.Length == 0)
            throw ValidationException.Field("Source", "source_required", "The lesson has no text or PDF to work from.");
        return (source, lesson.Category);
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
            think: request.Deep, maxTokens: 16000,
            usable: json => !string.IsNullOrWhiteSpace(JsonSerializer.Deserialize<ExerciseItem>(json, Json)?.Solution));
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
                Hint = Cut(HintWithoutAnswer(item.Hint, solution), 1000)
            };
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Gemini returned a fix that could not be read.");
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

        var text = (await SendAsync([new("system", system), new("user", user.ToString())], format: null, ct, think: false, maxTokens: 4000)).Trim();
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
        $"output as solution. {CodeRules.GetValueOrDefault(language, PlainProgram)} The prompt says exactly what to print and in which format. " +
        "setup is starter code for the student (it may be empty); solution is the full working program.";

    /// <summary>The rules of a code task once, then one line for each language the model may choose.</summary>
    private static string AutoCodeRules(string[] languages) =>
        "Kind \"code\": the student writes a program; it is correct when it prints exactly the same output as solution. " +
        "The prompt says exactly what to print and in which format. setup is starter code (it may be empty); solution is the full working program. " +
        PlainProgram + string.Join(' ', languages.Select(l =>
            $"{l} = {DialectNames[l]}: {CodeRules.GetValueOrDefault(l, string.Empty).Replace(PlainProgram, string.Empty)}"));

    /// <summary>The language a word or sentence is read aloud in; a typed question has none.</summary>
    private static string SpokenLanguageOf(string kind, string? language) =>
        !CourseLessonExercise.SpokenKinds.Contains(kind) ? string.Empty
        : CourseLessonExercise.SpokenLanguages.Contains(language) ? language!
        : CourseLessonExercise.SpokenLanguages[0];

    private const string ChoiceRules =
        "Kind \"choice\": a test question with four answers. setup has exactly 4 different short answers, one per line, without letters or " +
        "numbers before them; exactly ONE is right. The wrong ones are what a student gets after a typical mistake, never jokes, and all four " +
        "look alike (the same unit, a similar length). solution is a copy of the right line. " +
        "A wrong answer is wrong in its meaning or its form: never only another order of the same words, because people may say it that way too.";

    /// <summary>The four answers in a random order: models like to put the right one first. "A) 5" becomes "5".</summary>
    private static string[] CleanAnswers(string? setup, ref string solution)
    {
        var answers = ChoiceAnswers.Parse(setup);
        // Only when every line has a letter: "A. Navoi" alone is a name.
        if (answers.Length > 0 && answers.All(a => AnswerLetter.IsMatch(a)))
        {
            answers = answers.Select(a => AnswerLetter.Replace(a, string.Empty)).ToArray();
            solution = AnswerLetter.Replace(solution, string.Empty);
        }
        Random.Shared.Shuffle(answers);
        return answers;
    }

    private static readonly Regex AnswerLetter = new(@"^[A-Da-dА-Га-г1-4][).]\s+");

    /// <summary>A hint that is only the answer teaches nothing: better no hint.</summary>
    private static string HintWithoutAnswer(string? hint, string solution)
    {
        static string Plain(string text) => text.Trim().TrimEnd('.', '!', '?').ToLowerInvariant();
        var text = hint ?? string.Empty;
        return solution.Split('\n').Any(answer => Plain(answer) == Plain(text)) ? string.Empty : text;
    }

    private static string TextRules() =>
        "Kind \"text\": the prompt is a question with a short exact answer (a word, a number or a command); setup is empty; " +
        "solution lists accepted answers, one per line.";

    private static string HumanLanguage(string? code) => (code ?? "ru").ToLowerInvariant() switch
    {
        "en" => "English",
        "tg" => "Tajik (Cyrillic letters only, never Arabic script)",
        _ => "Russian"
    };

    /// <summary>Models sometimes wrap code in ``` fences.</summary>
    private static string StripFences(string? value)
    {
        var text = (value ?? string.Empty).Trim();
        var fenced = Regex.Match(text, @"^```[\w+-]*\s*\n(.*?)\n?```\s*$", RegexOptions.Singleline);
        return fenced.Success ? fenced.Groups[1].Value.Trim() : text;
    }

    private sealed record ExercisesResponse(List<ExerciseItem>? Exercises);

    private sealed record ExerciseItem(string? Kind, string? CodeLanguage, string? Prompt, string? Setup, string? Solution, string? Hint);
}
