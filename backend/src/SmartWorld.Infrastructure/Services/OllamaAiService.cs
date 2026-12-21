using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SmartWorld.Application.DTOs.Ai;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Exceptions;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Talks to Ollama's chat API (Ai:BaseUrl, default http://localhost:11434) with the model Ai:Model.
/// Nothing leaves this computer: the model runs locally.
/// </summary>
public partial class OllamaAiService : IAiService
{
    /// <summary>The longest piece of a lecture sent to the model (the model's memory is limited).</summary>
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
    private readonly ILogger<OllamaAiService> _logger;
    private readonly string _model;
    /// <summary>
    /// How long Ollama keeps the model in memory after a request (Ai:KeepAlive): -1 (the default) keeps it
    /// loaded for good, so no request waits for the model to load (about 8 s on a laptop); "30m", "2h" or 0 also work.
    /// </summary>
    private readonly object _keepAlive;
    /// <summary>
    /// The model's memory per request (lecture + thinking + answer). The warm-up must load the model with the same
    /// size, or Ollama loads it again.
    /// </summary>
    private const int ContextSize = 16384;

    public OllamaAiService(HttpClient http, ILessonCourseService lessons, IConfiguration configuration, ILogger<OllamaAiService> logger)
    {
        _http = http;
        _lessons = lessons;
        _logger = logger;
        _model = configuration["Ai:Model"] is { Length: > 0 } m ? m : "qwen3.5:4b";
        var keepAlive = configuration["Ai:KeepAlive"];
        _keepAlive = string.IsNullOrWhiteSpace(keepAlive) ? -1
            : int.TryParse(keepAlive, out var seconds) ? seconds
            : keepAlive.Trim();
    }

    public async Task<bool> WarmUpAsync(CancellationToken ct = default)
    {
        try
        {
            // A request without a prompt only loads the model into memory.
            var body = new WarmUpRequest(_model, _keepAlive, new Dictionary<string, object> { ["num_ctx"] = ContextSize });
            using var response = await _http.PostAsJsonAsync("api/generate", body, Json, ct);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            return false;
        }
    }

    public async Task<AiStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(5));
            var tags = await _http.GetFromJsonAsync<TagsResponse>("api/tags", Json, timeout.Token);
            var installed = tags?.Models?.Any(x => x.Name == _model || x.Model == _model) ?? false;
            return new AiStatusDto { Available = installed, Model = _model };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            return new AiStatusDto { Available = false, Model = _model };
        }
    }

    public async Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct = default)
    {
        var english = IsEnglish(request.Language);
        var system = english
            ? "You are the SmartWorld assistant for the staff of a learning centre (admins and teachers). " +
              "Answer in English, clearly and briefly: 2-6 sentences. Do not use markdown, lists with symbols or emoji: " +
              "the answer is read aloud by a voice."
            : "Ты — голосовой помощник SmartWorld для сотрудников учебного центра (администраторов и преподавателей). " +
              "Отвечай по-русски, понятно и коротко: 2–6 предложений. Не используй markdown, символы списков и эмодзи: " +
              "ответ читается вслух голосом.";

        if (request.LessonId is { } lessonId)
        {
            var source = await _lessons.GetLessonSourceTextAsync(lessonId, MaxSourceChars, ct);
            system += english
                ? $"\n\nThe conversation is about the lesson \"{source.Title}\". Its text:\n{source.Text}"
                : $"\n\nРазговор идёт об уроке «{source.Title}». Его текст:\n{source.Text}";
        }

        var messages = new List<OllamaMessage> { new("system", system) };
        foreach (var m in request.Messages.TakeLast(MaxMessages))
        {
            var text = (m.Content ?? string.Empty).Trim();
            if (text.Length == 0) continue;
            if (text.Length > MaxMessageChars) text = text[..MaxMessageChars];
            messages.Add(new OllamaMessage(m.Role == "assistant" ? "assistant" : "user", text));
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

    public async Task<List<AiLessonDraft>> GenerateLessonsAsync(GenerateLessonsRequest request, CancellationToken ct = default)
    {
        var english = IsEnglish(request.Language);
        // 0 = the network decides how many lessons the material needs (or takes the number from the wishes).
        var count = request.Count <= 0 ? 0 : Math.Clamp(request.Count, 1, 10);
        var howManyEn = count > 0
            ? $"Make exactly {count} lessons"
            : "Make as many lessons as this material needs, from 1 to 10 (one lesson per main topic; if the teacher's wishes name a number of lessons, make exactly that many),";
        var howManyRu = count > 0
            ? $"Сделай ровно {count} уроков"
            : "Сделай столько уроков, сколько нужно для этого материала, от 1 до 10 (один урок на каждую главную тему; если в пожеланиях преподавателя указано число уроков, сделай ровно столько),";

        string source;
        if (request.SourceLessonId is { } lessonId)
        {
            var lesson = await _lessons.GetLessonSourceTextAsync(lessonId, MaxSourceChars, ct);
            source = $"{lesson.Title}\n\n{lesson.Text}".Trim();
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

        var system = english
            ? "You are a methodologist who writes lessons for students. Write in English. " +
              "Each lesson has a short title (up to 8 words) and a text of 5-12 sentences that explains the topic simply, " +
              "with an example. Use only facts from the given material; do not invent facts. " +
              "Practice tasks for the students are made separately for every lesson, so never write a lesson that only lists " +
              "tasks or exercises: if the teacher asks for tasks, write normal lessons that teach what the tasks need."
            : "Ты — методист, который пишет уроки для студентов. Пиши по-русски. " +
              "У каждого урока короткое название (до 8 слов) и текст из 5–12 предложений, который просто объясняет тему " +
              "и приводит пример. Используй только факты из данного материала, не выдумывай. " +
              "Практические задания для студентов делаются отдельно к каждому уроку, поэтому никогда не пиши урок, который " +
              "просто перечисляет задания или упражнения: если преподаватель просит задания, пиши обычные уроки, которые учат тому, что нужно для заданий.";
        var user = english
            ? $"{howManyEn} in a logical order from this material." +
              (instruction.Length > 0 ? $"\nWishes of the teacher: {instruction}" : "") + $"\n\nMaterial:\n{source}"
            : $"{howManyRu} по порядку из этого материала." +
              (instruction.Length > 0 ? $"\nПожелания преподавателя: {instruction}" : "") + $"\n\nМатериал:\n{source}";

        var schema = new
        {
            type = "object",
            properties = new
            {
                lessons = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object",
                        properties = new { title = new { type = "string" }, content = new { type = "string" } },
                        required = new[] { "title", "content" }
                    }
                }
            },
            required = new[] { "lessons" }
        };

        var raw = await SendAsync([new("system", system), new("user", user)], schema, ct, think: request.Deep, maxTokens: 12000);
        try
        {
            var parsed = JsonSerializer.Deserialize<DraftsResponse>(raw, Json);
            var drafts = (parsed?.Lessons ?? [])
                .Select(d => new AiLessonDraft
                {
                    Title = Cut(d.Title, MaxTitle),
                    Content = Cut(d.Content, MaxContent)
                })
                .Where(d => d.Title.Length > 0)
                .Take(count > 0 ? count : 10)
                .ToList();
            if (drafts.Count == 0) throw new JsonException("No lessons in the answer.");
            return drafts;
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Ollama returned lessons that could not be read.");
            throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
        }
    }

    /// <param name="think">Lets the model reason before it answers (the reasoning is not returned): slower, fewer mistakes.</param>
    /// <param name="maxTokens">Stops a runaway answer (thinking included).</param>
    /// <remarks>
    /// A small model that thinks and must also follow a JSON schema at the same time tends to leave the fields
    /// empty. So when it thinks, the schema is given in the text and the JSON is cut out of its answer; if that
    /// JSON is broken, the request is repeated once without thinking and with the schema enforced.
    /// </remarks>
    private async Task<string> SendAsync(List<OllamaMessage> messages, object? format, CancellationToken ct,
        bool think = false, int? maxTokens = null)
    {
        if (!think || format is null) return await SendCoreAsync(messages, format, ct, think, maxTokens);

        var asked = messages.ToList();
        var last = asked[^1];
        asked[^1] = last with
        {
            Content = last.Content + "\n\nAnswer ONLY with one JSON object that matches this JSON schema, with every field filled in, and no other text:\n" +
                      JsonSerializer.Serialize(format, Json)
        };
        var answer = await SendCoreAsync(asked, null, ct, think: true, maxTokens);
        var json = CutJson(answer);
        if (json is not null) return json;
        _logger.LogInformation("The thinking answer had no valid JSON; asking again without thinking.");
        return await SendCoreAsync(messages, format, ct, think: false, maxTokens);
    }

    /// <summary>The first {...} of a text that parses as JSON, or null.</summary>
    private static string? CutJson(string text)
    {
        var start = text.IndexOf('{');
        var end = text.LastIndexOf('}');
        if (start < 0 || end <= start) return null;
        var json = text[start..(end + 1)];
        try
        {
            using var _ = JsonDocument.Parse(json);
            return json;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private async Task<string> SendCoreAsync(List<OllamaMessage> messages, object? format, CancellationToken ct,
        bool think, int? maxTokens)
    {
        var options = new Dictionary<string, object> { ["num_ctx"] = ContextSize, ["temperature"] = think ? 0.6 : 0.4 };
        if (maxTokens is { } max) options["num_predict"] = max;
        var body = new OllamaChatRequest(_model, messages, Stream: false, Think: think, format, options, _keepAlive);
        try
        {
            using var response = await _http.PostAsJsonAsync("api/chat", body, Json, ct);
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync(ct);
                _logger.LogWarning("Ollama answered {Status}: {Detail}", (int)response.StatusCode, detail);
                throw new DomainException($"The neural network is not ready (model {_model}).", "ai_unavailable",
                    new Dictionary<string, string> { ["model"] = _model });
            }
            var result = await response.Content.ReadFromJsonAsync<OllamaChatResponse>(Json, ct);
            return result?.Message?.Content ?? string.Empty;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            _logger.LogWarning(ex, "Ollama is not reachable.");
            throw new DomainException("The neural network (Ollama) is not running on the server.", "ai_unavailable",
                new Dictionary<string, string> { ["model"] = _model });
        }
    }

    private static bool IsEnglish(string? language) => string.Equals(language, "en", StringComparison.OrdinalIgnoreCase);

    private static string Cut(string? value, int max)
    {
        var text = (value ?? string.Empty).Trim();
        return text.Length > max ? text[..max].TrimEnd() : text;
    }

    private sealed record OllamaMessage(string Role, string Content);

    private sealed record OllamaChatRequest(
        string Model, List<OllamaMessage> Messages, bool Stream, bool Think, object? Format, Dictionary<string, object> Options,
        [property: JsonPropertyName("keep_alive")] object KeepAlive);

    private sealed record WarmUpRequest(
        string Model, [property: JsonPropertyName("keep_alive")] object KeepAlive, Dictionary<string, object> Options);

    private sealed record OllamaChatResponse(OllamaMessage? Message);

    private sealed record TagsResponse(List<TagModel>? Models);

    private sealed record TagModel(string? Name, string? Model);

    private sealed record DraftsResponse(List<DraftItem>? Lessons);

    private sealed record DraftItem(string? Title, string? Content);

}
