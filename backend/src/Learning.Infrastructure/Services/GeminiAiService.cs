using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Learning.Application.DTOs.Ai;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>
/// Talks to Google's Gemini API with the key Ai:ApiKey (or the environment variable GEMINI_API_KEY) and the model Ai:Model.
/// The text of a request (questions, lessons, a student's code) leaves this server and goes to Google.
/// </summary>
public partial class GeminiAiService : IAiService
{
    public const string DefaultBaseUrl = "https://generativelanguage.googleapis.com/";
    private const string DefaultModel = "gemini-3.8-flash";
    private const string DefaultFallbackModel = "gemini-3.5-flash-lite";
    /// <summary>The longest piece of a lecture sent to the model.</summary>
    private const int MaxSourceChars = 12000;
    private const int MaxMessages = 20;
    private const int MaxMessageChars = 4000;
    private const int MaxTitle = 120;
    private const int MaxContent = 6000;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private readonly HttpClient _http;
    private readonly ILessonCourseService _lessons;
    private readonly ILogger<GeminiAiService> _logger;
    private readonly string _model;
    /// <summary>Answers when the main model is overloaded or its request limit is used up (Ai:FallbackModel).</summary>
    private readonly string _fallbackModel;
    private readonly string _apiKey;

    public GeminiAiService(HttpClient http, ILessonCourseService lessons, IConfiguration configuration, ILogger<GeminiAiService> logger)
    {
        _http = http;
        _lessons = lessons;
        _logger = logger;
        _model = configuration["Ai:Model"] is { Length: > 0 } m ? m.Trim() : DefaultModel;
        _fallbackModel = configuration["Ai:FallbackModel"] is { Length: > 0 } f ? f.Trim() : DefaultFallbackModel;
        _apiKey = (configuration["Ai:ApiKey"] is { Length: > 0 } key ? key : configuration["GEMINI_API_KEY"] ?? string.Empty).Trim();
    }

    public async Task<AiStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        if (_apiKey.Length == 0) return new AiStatusDto { Available = false, Model = _model };
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(10));
            // Reading the model's card checks the key and the model without spending the free requests.
            using var response = await _http.SendAsync(NewRequest(HttpMethod.Get, $"v1beta/models/{_model}"), timeout.Token);
            return new AiStatusDto { Available = response.IsSuccessStatusCode, Model = _model };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            return new AiStatusDto { Available = false, Model = _model };
        }
    }

    public async Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct = default)
    {
        var english = IsEnglish(request.Language);
        var system = english
            ? "You are the Learning assistant for the staff of a learning centre (administrators). " +
              "Answer in English, clearly and briefly: 2-6 sentences. Do not use markdown, lists with symbols or emoji: " +
              "the answer is read aloud by a voice. You do not add anything to the courses in this conversation, but the page can: when asked to make " +
              "a lesson, an AI practice or a voice-over, tell them to press the button with that name above the message box."
            : "Ты — голосовой помощник Learning для сотрудников учебного центра (администраторов и преподавателей). " +
              "Отвечай по-русски, понятно и коротко: 2–6 предложений. Не используй markdown, символы списков и эмодзи: " +
              "ответ читается вслух голосом. В этом разговоре ты ничего не добавляешь в курсы, но это умеет страница: если просят сделать " +
              "урок, практику с AI или озвучку, скажи нажать кнопку с этим названием над полем сообщения.";

        if (request.LessonId is { } lessonId)
        {
            var source = await _lessons.GetLessonSourceTextAsync(lessonId, MaxSourceChars, ct);
            system += english
                ? $"\n\nThe conversation is about the lesson \"{source.Title}\". Its text:\n{source.Text}"
                : $"\n\nРазговор идёт об уроке «{source.Title}». Его текст:\n{source.Text}";
        }

        var messages = new List<ChatLine> { new("system", system) };
        foreach (var m in request.Messages.TakeLast(MaxMessages))
        {
            var text = (m.Content ?? string.Empty).Trim();
            if (text.Length == 0) continue;
            if (text.Length > MaxMessageChars) text = text[..MaxMessageChars];
            // A conversation sent to Gemini starts with the user.
            if (messages.Count == 1 && m.Role == "assistant") continue;
            messages.Add(new ChatLine(m.Role == "assistant" ? "assistant" : "user", text));
        }
        if (messages.Count == 1 || messages[^1].Role != "user")
            throw ValidationException.Field("Messages", "message_required", "Write or say a question.");

        var reply = await SendAsync(messages, format: null, ct);
        return new AiChatResponse { Reply = reply.Trim() };
    }

    public async Task<AiNarrationDto> GenerateNarrationAsync(GenerateNarrationRequest request, CancellationToken ct = default)
    {
        var english = IsEnglish(request.Language);
        var lesson = await _lessons.GetLessonSourceTextAsync(request.LessonId, MaxSourceChars, ct);
        var material = $"{lesson.Title}\n\n{lesson.Text}".Trim();
        var system = english
            ? "You are a friendly teacher who records an audio lecture. Write in English the text you will say aloud: " +
              "greet the students, explain the material step by step in simple spoken language with short examples, " +
              "and end with a short summary. Plain text only: no markdown, lists, symbols, tables, code or emoji. " +
              "Write numbers and abbreviations the way they are spoken. 250-600 words. Use only facts from the material."
            : "Ты — дружелюбный преподаватель, который записывает аудио-лекцию. Напиши по-русски текст, который ты " +
              "произнесёшь вслух: поприветствуй студентов, объясни материал по шагам простой разговорной речью с короткими " +
              "примерами и закончи кратким итогом. Только обычный текст: без markdown, списков, символов, таблиц, кода и эмодзи. " +
              "Английские термины оставляй, но поясняй по-русски. 250–600 слов. Используй только факты из материала.";
        var user = english ? $"Material of the lecture:\n{material}" : $"Материал лекции:\n{material}";
        var text = await SendAsync([new("system", system), new("user", user)], format: null, ct);
        text = System.Text.RegularExpressions.Regex.Replace(text, @"[*#`_>|]+", string.Empty).Trim();
        if (text.Length == 0)
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        return new AiNarrationDto { Text = Cut(text, 20000) };
    }

    /// <summary>A typed text up to this length only names a topic; a longer one is the material itself.</summary>
    private const int MaxTopicLength = 300;

    public async Task<List<AiLessonDraft>> GenerateLessonsAsync(GenerateLessonsRequest request, CancellationToken ct = default)
    {
        // Tajik lessons are asked for in English too: only the language of the answer changes.
        var english = IsEnglish(request.Language) || IsTajik(request.Language);
        // 0 = the network decides how many lessons the material needs (or takes the number from the wishes).
        var count = request.Count <= 0 ? 0 : Math.Clamp(request.Count, 1, 10);
        var howManyEn = count == 1
            ? "Make exactly ONE lesson, not more: one item in \"lessons\". If the wishes name a topic, the lesson is about it, " +
              "otherwise it covers the main ideas of the whole material,"
            : count > 0
            ? $"Make exactly {count} lessons, not more and not fewer: split the material between them,"
            : "Make as many lessons as this material needs, from 1 to 10 (one lesson per main topic; if the teacher's wishes name a number of lessons, make exactly that many),";
        var howManyRu = count == 1
            ? "Сделай ровно ОДИН урок, не больше: один элемент в \"lessons\". Если в пожеланиях названа тема, урок о ней, " +
              "иначе он охватывает главные мысли всего материала,"
            : count > 0
            ? $"Сделай уроки, их число ровно {count}, не больше и не меньше: раздели материал между ними,"
            : "Сделай столько уроков, сколько нужно для этого материала, от 1 до 10 (один урок на каждую главную тему; если в пожеланиях преподавателя указано число уроков, сделай ровно столько),";

        string source;
        var category = request.Category ?? LessonCourse.CategoryProgramming;
        if (request.SourceLessonId is { } lessonId)
        {
            var lesson = await _lessons.GetLessonSourceTextAsync(lessonId, MaxSourceChars, ct);
            source = $"{lesson.Title}\n\n{lesson.Text}".Trim();
            category = lesson.Category;
        }
        else
        {
            source = (request.SourceText ?? string.Empty).Trim();
            if (source.Length > MaxSourceChars) source = source[..MaxSourceChars];
        }
        if (source.Length == 0)
            throw ValidationException.Field("Source", "source_required", "Choose a lecture or write a topic.");

        var instruction = (request.Instruction ?? string.Empty).Trim();
        if (instruction.Length > 1000) instruction = instruction[..1000];

        // "Fractions" has no facts to keep to: the lesson needs what every textbook says.
        var onlyTopic = request.SourceLessonId is null && source.Length <= MaxTopicLength;
        var factsEn = onlyTopic
            ? "The material only names the topic: teach it with well-known facts from school and university textbooks, and leave out what you are not sure of. "
            : "Use only facts from the given material; do not invent facts. ";
        var factsRu = onlyTopic
            ? "Материал только называет тему: учи ей по общеизвестным фактам из школьных и вузовских учебников и не пиши то, в чём не уверен. "
            : "Используй только факты из данного материала, не выдумывай. ";

        var system = english
            ? $"You are a methodologist who writes lessons for students. Write every title and text in {HumanLanguage(request.Language)}, " +
              "whatever the language of the material; copy program code exactly as it is. " +
              "Each lesson has a short title (up to 8 words) and a text of 5-12 sentences that explains the topic simply, " +
              "with an example. " + factsEn +
              "Practice tasks for the students are made separately for every lesson, so never write a lesson that only lists " +
              "tasks or exercises: if the teacher asks for tasks, write normal lessons that teach what the tasks need."
            : "Ты — методист, который пишет уроки для студентов. Пиши по-русски. " +
              "У каждого урока короткое название (до 8 слов) и текст из 5–12 предложений, который просто объясняет тему " +
              "и приводит пример. " + factsRu +
              "Практические задания для студентов делаются отдельно к каждому уроку, поэтому никогда не пиши урок, который " +
              "просто перечисляет задания или упражнения: если преподаватель просит задания, пиши обычные уроки, которые учат тому, что нужно для заданий.";
        system = $"{system} {SubjectRules.ForLessons(category)}".Trim();
        var user = english
            ? $"{howManyEn} in a logical order from this material." +
              (instruction.Length > 0 ? $"\nWishes of the teacher: {instruction}" : "") + $"\n\nMaterial:\n{source}"
            : $"{howManyRu} по порядку из этого материала." +
              (instruction.Length > 0 ? $"\nПожелания преподавателя: {instruction}" : "") + $"\n\nМатериал:\n{source}";

        // A lesson of code stays one text; the others come in parts, so that no heading or list is lost.
        object lessonSchema = SubjectRules.HasCode(category)
            ? new
            {
                type = "object",
                properties = new { title = new { type = "string" }, content = new { type = "string" } },
                required = new[] { "title", "content" }
            }
            : new
            {
                type = "object",
                properties = new { title = new { type = "string" }, parts = new { type = "array", minItems = 3, maxItems = 8, items = PartSchema } },
                required = new[] { "title", "parts" }
            };
        var schema = new
        {
            type = "object",
            properties = new
            {
                lessons = new
                {
                    type = "array",
                    minItems = count > 0 ? count : 1,
                    maxItems = count > 0 ? count : 10,
                    items = lessonSchema
                }
            },
            required = new[] { "lessons" }
        };

        var raw = await SendAsync([new("system", system), new("user", user)], schema, ct, think: request.Deep, maxTokens: 32000,
            usable: json => (JsonSerializer.Deserialize<DraftsResponse>(json, Json)?.Lessons ?? [])
                .Count(d => !string.IsNullOrWhiteSpace(d.Title) && d.Text.Length > 0) >= Math.Max(1, count));
        try
        {
            var parsed = JsonSerializer.Deserialize<DraftsResponse>(raw, Json);
            var drafts = (parsed?.Lessons ?? [])
                .Select(d => new AiLessonDraft
                {
                    Title = Cut(d.Title, MaxTitle),
                    Content = Cut(d.Text, MaxContent)
                })
                .Where(d => d.Title.Length > 0)
                .Take(count > 0 ? count : 10)
                .ToList();
            if (drafts.Count == 0) throw new JsonException("No lessons in the answer.");
            return drafts;
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Gemini returned lessons that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }
    }

    /// <param name="think">Lets the model reason longer before it answers: slower, fewer mistakes.</param>
    /// <param name="maxTokens">Stops a runaway answer (thinking included).</param>
    /// <param name="usable">Whether the JSON holds what was asked for; if not, the request is repeated once.</param>
    private async Task<string> SendAsync(List<ChatLine> messages, object? format, CancellationToken ct,
        bool think = false, int? maxTokens = null, Func<string, bool>? usable = null)
    {
        var answer = await SendCoreAsync(messages, format, ct, think, maxTokens);
        if (format is null || usable is null || IsUsable(answer, usable)) return answer;
        _logger.LogInformation("The answer had no usable JSON; asking again.");
        return await SendCoreAsync(messages, format, ct, think, maxTokens);
    }

    private static bool IsUsable(string json, Func<string, bool> usable)
    {
        try
        {
            return usable(json);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private async Task<string> SendCoreAsync(List<ChatLine> messages, object? format, CancellationToken ct, bool think, int? maxTokens)
    {
        if (_apiKey.Length == 0) throw Unavailable("The Gemini API key is not set on the server.");

        var system = string.Join("\n\n", messages.Where(m => m.Role == "system").Select(m => m.Content));
        var body = new GeminiRequest(
            system.Length > 0 ? new GeminiContent(null, [new GeminiPart(system)]) : null,
            messages.Where(m => m.Role != "system")
                .Select(m => new GeminiContent(m.Role == "assistant" ? "model" : "user", [new GeminiPart(m.Content)]))
                .ToList(),
            new GeminiConfig(
                format is null ? null : "application/json", format, maxTokens,
                new GeminiThinking(think ? "medium" : "low")));
        try
        {
            var model = _model;
            while (true)
            {
                using var request = NewRequest(HttpMethod.Post, $"v1beta/models/{model}:generateContent");
                request.Content = JsonContent.Create(body, options: Json);
                // An overloaded main model may also just hang: then the fallback answers.
                using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
                limit.CancelAfter(TimeSpan.FromSeconds(model == _fallbackModel ? 180 : think ? 120 : 15));
                HttpResponseMessage answer;
                try
                {
                    answer = await _http.SendAsync(request, limit.Token);
                }
                catch (OperationCanceledException) when (limit.IsCancellationRequested && !ct.IsCancellationRequested)
                {
                    _logger.LogWarning("Gemini ({Model}) did not answer in time.", model);
                    if (model == _fallbackModel) throw Unavailable("Gemini is not reachable.");
                    model = _fallbackModel;
                    continue;
                }
                using var response = answer;
                if (response.IsSuccessStatusCode)
                {
                    var result = await response.Content.ReadFromJsonAsync<GeminiResponse>(Json, ct);
                    var candidate = result?.Candidates?.FirstOrDefault();
                    var text = string.Concat((candidate?.Content?.Parts ?? []).Where(p => p.Thought != true).Select(p => p.Text));
                    if (text.Trim().Length == 0)
                    {
                        _logger.LogWarning("Gemini gave no text: finish {Finish}, block {Block}.",
                            candidate?.FinishReason, result?.PromptFeedback?.BlockReason);
                        throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
                    }
                    return text;
                }

                var status = (int)response.StatusCode;
                _logger.LogWarning("Gemini ({Model}) answered {Status}: {Detail}", model, status, Cut(await response.Content.ReadAsStringAsync(ct), 500));
                if (status != 429 && status < 500) throw Unavailable("Gemini refused the request.");
                if (model == _fallbackModel)
                    throw status == 429
                        ? new DomainException("The Gemini request limit is used up for now.", "ai_quota")
                        : new DomainException("Gemini is busy.", "ai_busy");
                model = _fallbackModel;
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            _logger.LogWarning(ex, "Gemini is not reachable.");
            throw Unavailable("Gemini is not reachable.");
        }
    }

    private HttpRequestMessage NewRequest(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, path);
        // In a header, not in the address: addresses are written to logs.
        request.Headers.TryAddWithoutValidation("x-goog-api-key", _apiKey);
        return request;
    }

    private DomainException Unavailable(string message) =>
        new(message, "ai_unavailable", new Dictionary<string, string> { ["model"] = _model });

    private static bool IsEnglish(string? language) => string.Equals(language, "en", StringComparison.OrdinalIgnoreCase);

    private static bool IsTajik(string? language) => string.Equals(language, "tg", StringComparison.OrdinalIgnoreCase);

    private static string Cut(string? value, int max)
    {
        var text = (value ?? string.Empty).Trim();
        return text.Length > max ? text[..max].TrimEnd() : text;
    }

    /// <summary>One line of a request: role is "system", "user" or "assistant".</summary>
    private sealed record ChatLine(string Role, string Content);

    private sealed record GeminiRequest(GeminiContent? SystemInstruction, List<GeminiContent> Contents, GeminiConfig GenerationConfig);

    private sealed record GeminiContent(string? Role, List<GeminiPart>? Parts);

    private sealed record GeminiPart(string? Text, bool? Thought = null);

    private sealed record GeminiConfig(
        string? ResponseMimeType, object? ResponseJsonSchema, int? MaxOutputTokens, GeminiThinking ThinkingConfig);

    private sealed record GeminiThinking(string ThinkingLevel);

    private sealed record GeminiResponse(List<GeminiCandidate>? Candidates, GeminiFeedback? PromptFeedback);

    private sealed record GeminiCandidate(GeminiContent? Content, string? FinishReason);

    private sealed record GeminiFeedback(string? BlockReason);

    private sealed record DraftsResponse(List<DraftItem>? Lessons);

    private sealed record DraftItem(string? Title, string? Content, List<LessonPart>? Parts)
    {
        public string Text => Parts is { Count: > 0 } ? LessonPart.Join(Parts) : (Content ?? string.Empty).Trim();
    }

    private static readonly object PartSchema = new
    {
        type = "object",
        properties = new
        {
            heading = new { type = "string" },
            text = new { type = "string" },
            items = new { type = "array", items = new { type = "string" } },
            numbered = new { type = "boolean" }
        },
        required = new[] { "heading", "text", "items", "numbered" }
    };
}
