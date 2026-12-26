using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Learning.Application.DTOs.Ai;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>The example of a lesson: writing the code with its explanation, and answering questions about it.</summary>
public partial class GeminiAiService
{
    /// <summary>For a lesson that is not about code: the example is a few sentences or a short dialogue.</summary>
    private const string PlainText = "text";
    private const int MaxExampleCode = 4000;

    public async Task<AiLessonExampleDraft> WriteLessonExampleAsync(Guid lessonId, string language, bool deep, CancellationToken ct = default)
    {
        var (source, _) = await LessonMaterialAsync(lessonId, "The example shows", ct);
        var system =
            "You are a kind teacher. After a lecture you write ONE short example for the student and explain how it works. " +
            "The student is an absolute beginner who never saw code and knows no terms, but is not a small child: explain from zero, " +
            "in the friendly tone of one person to another, without baby talk and diminutives. " +
            "The example is about ordinary life, something people really keep in a program: students of a course, goods and prices in a shop, " +
            "orders in a cafe, contacts in a phone, books, films, bank payments. If the lecture has its own example, stay with its topic. " +
            "Names and values are realistic (Ali, Madina, 'Coffee', 25). Never toys, dolls or fairy tales. " +
            "Show only what the lecture teaches. " +
            "codeLanguage: choose it by the lecture (postgresql unless the lecture names another database; python or javascript " +
            "when the lecture teaches that language; \"text\" when the lecture is not about code, then the example is a few sentences, one per line). " +
            OtherLanguageRule + "For such a lecture codeLanguage is \"text\" and the parts are still real code in the lecture's language. " +
            "parts: the example cut into 3-5 pieces in order, one new idea in each. code = one or more WHOLE lines, with their indentation; " +
            "all pieces put together, one after another, are the complete working example of 4-15 lines. " +
            $"explanation = 3-7 short sentences in {HumanLanguage(language)}. It is read aloud by a voice while the student watches the code appear. " +
            "First say in everyday words what we do here and what for, with one comparison from everyday life (a notebook, a list of contacts, a price list). " +
            "Then go through the piece from left to right and name EVERY word, name, number and sign that is new: what it is called, " +
            "what it means and why it stands there. Example of the level, for CREATE TABLE Student (id INT, name VARCHAR(50)): " +
            "\"We make a new table and call it Student. A table is like a page with columns, and we keep students in it. In the brackets we " +
            "say what we write about each student. The first column is id: the student's number. INT means a whole number, like 1, 2 or 3. The second " +
            "column is name. VARCHAR means text, and 50 means not longer than fifty letters.\" " +
            "Explain a word once; later pieces only remind of it. Never use a term you have not explained. " +
            "Speak warmly, straight to the student. Write signs as words (bracket, comma, star), since the text is heard. But copy words and names of the code " +
            "exactly as they are in the code, in Latin letters (CREATE TABLE, INT, id): never spell their sound in other letters. No markdown. " +
            "setup: only for SQL, CREATE TABLE and INSERT for the tables the example reads, with 5-10 rows, plain column types " +
            "(INT, VARCHAR(n), DECIMAL(p,s), DATE); empty when the example creates its own tables or is not SQL. " +
            "SQL must show something at the end: if the example creates a table, the next piece INSERTs 2-3 rows into it, and the LAST piece " +
            "is always a SELECT that shows the rows, even when the lecture is only about creating tables. " + CodeRules["python"] + " " + CodeRules["javascript"];

        var schema = new
        {
            type = "object",
            properties = new
            {
                codeLanguage = new { type = "string", @enum = (string[])[.. CourseLessonExercise.SqlDialects, .. CourseLessonExercise.BrowserLanguages, PlainText] },
                setup = new { type = "string" },
                parts = new
                {
                    type = "array",
                    minItems = 2,
                    maxItems = 10,
                    items = new
                    {
                        type = "object",
                        properties = new { code = new { type = "string" }, explanation = new { type = "string" } },
                        required = new[] { "code", "explanation" }
                    }
                }
            },
            required = new[] { "codeLanguage", "setup", "parts" }
        };

        var raw = await SendAsync([new("system", system), new("user", $"Lecture:\n{source}")], schema, ct,
            think: deep, maxTokens: 16000, usable: json => ToExample(json) is not null);
        try
        {
            return ToExample(raw) ?? throw new JsonException("No example in the answer.");
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Gemini returned an example that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }
    }

    public async Task<AiChatResponse> ExplainExampleAsync(LessonExampleDto example, AskLessonExampleRequest request, CancellationToken ct = default)
    {
        var question = Cut(request.Question, 1000);
        if (question.Length == 0)
            throw ValidationException.Field("Question", "message_required", "Write a question.");

        var system =
            "You are a kind teacher. The student reads an example whose explanation is already saved, and did not understand something. " +
            $"Answer in {HumanLanguage(request.Language)}, in 2-6 short sentences, in very simple words, as to somebody who sees code for the first time, but without baby talk, with a comparison from everyday life " +
            "when it helps. Start from the saved explanation of the place the student asks about and explain it further; never contradict it. " +
            "Talk about the names and values of this very example. If the question is not about the example or its topic, say kindly " +
            "that you can only help with this lesson. No markdown.";

        var user = new StringBuilder();
        if (example.Setup.Length > 0) user.Append($"Tables:\n{Cut(example.Setup, 3000)}\n\n");
        user.Append("The saved example (line numbers on the left):\n");
        user.AppendJoin('\n', example.Code.Split('\n').Select((line, i) => $"{i + 1}| {line}"));
        user.Append("\n\nThe saved explanation:\n");
        foreach (var step in example.Steps) user.Append($"- lines {step.FirstLine}-{step.LastLine}: {step.Text}\n");
        var asked = example.Steps.FirstOrDefault(s => request.Line >= s.FirstLine && request.Line <= s.LastLine);
        if (asked is not null)
            user.Append($"\nThe student asks about line {request.Line}. Its saved explanation: {asked.Text}\n");
        user.Append($"\nQuestion of the student:\n{question}");

        var reply = await SendAsync([new("system", system), new("user", user.ToString())], format: null, ct, maxTokens: 4000);
        return new AiChatResponse { Reply = Cut(reply, 3000) };
    }

    /// <summary>
    /// Joins the parts into one program and counts the lines of each part here: models often miscount lines.
    /// Null when the answer has no usable example.
    /// </summary>
    private static AiLessonExampleDraft? ToExample(string json)
    {
        var answer = JsonSerializer.Deserialize<ExampleResponse>(json, Json);
        var lines = new List<string>();
        var steps = new List<LessonExampleStepDto>();
        foreach (var part in answer?.Parts ?? [])
        {
            // Only empty lines around the part are cut: the spaces before the first line are its indentation.
            var code = (part.Code ?? string.Empty).Replace("\r\n", "\n").Trim('\n').TrimEnd();
            var text = Cut(part.Explanation, 1500);
            if (code.Trim().Length == 0 || text.Length == 0) continue;
            var first = lines.Count + 1;
            lines.AddRange(code.Split('\n'));
            steps.Add(new LessonExampleStepDto { FirstLine = first, LastLine = lines.Count, Text = text });
        }

        var all = string.Join('\n', lines);
        if (steps.Count == 0 || all.Length > MaxExampleCode) return null;
        var language = (answer!.CodeLanguage ?? string.Empty).Trim().ToLowerInvariant();
        var isSql = CourseLessonExercise.SqlDialects.Contains(language);
        return new AiLessonExampleDraft
        {
            CodeLanguage = isSql || CourseLessonExercise.BrowserLanguages.Contains(language) ? language : PlainText,
            Setup = isSql ? Cut(StripFences(answer.Setup), 20000) : string.Empty,
            Code = all,
            Steps = steps
        };
    }

    private sealed record ExampleResponse(string? CodeLanguage, string? Setup, List<ExamplePart>? Parts);

    private sealed record ExamplePart(string? Code, string? Explanation);
}
