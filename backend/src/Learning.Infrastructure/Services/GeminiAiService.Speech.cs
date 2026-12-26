using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>The voice of the teacher: turns a text into speech with Gemini's neural voices.</summary>
public partial class GeminiAiService
{
    private const string SpeechModel = "gemini-3.8-flash-tts";
    /// <summary>Has its own request limit, so it helps when the main one is used up. It does not speak Tajik.</summary>
    private const string FallbackSpeechModel = "gemini-3.8-flash-lite-tts";
    /// <summary>One of Gemini's ready voices, a warm one.</summary>
    private const string Voice = "Sulafat";
    private const string SpeechStyle = "a warm, patient teacher explaining to a small child, slow, clear and cheerful";

    public async Task<byte[]> SpeakAsync(string text, string language, CancellationToken ct = default)
    {
        if (_apiKey.Length == 0) throw Unavailable("The Gemini API key is not set on the server.");
        string[] models = language == "tg" ? [SpeechModel] : [SpeechModel, FallbackSpeechModel];
        var status = 0;
        try
        {
            foreach (var model in models)
            {
                using var request = NewRequest(HttpMethod.Post, "v1beta/interactions");
                // The style is separate from the text: only the text is spoken.
                request.Content = JsonContent.Create(new
                {
                    model,
                    input = new[]
                    {
                        new
                        {
                            type = "user_input",
                            content = new[]
                            {
                                new { type = "text", text, annotations = new[] { new { type = "speech_metadata", style = SpeechStyle } } }
                            }
                        }
                    },
                    response_format = new { type = "audio" },
                    generation_config = new { speech_config = new[] { new { voice = Voice } } }
                });
                using var response = await _http.SendAsync(request, ct);
                if (response.IsSuccessStatusCode)
                {
                    using var answer = JsonDocument.Parse(await response.Content.ReadAsStreamAsync(ct));
                    return ReadAudio(answer.RootElement)
                        ?? throw new DomainException("The neural network answered in a wrong format. Try again.", "ai_bad_answer");
                }
                status = (int)response.StatusCode;
                _logger.LogWarning("Gemini voice ({Model}) answered {Status}: {Detail}", model, status, Cut(await response.Content.ReadAsStringAsync(ct), 500));
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            _logger.LogWarning(ex, "Gemini voice is not reachable.");
            throw Unavailable("Gemini is not reachable.");
        }
        throw status == 429
            ? new DomainException("The Gemini request limit is used up for now.", "ai_quota")
            : new DomainException("Gemini is busy.", "ai_busy");
    }

    /// <summary>The first sound in steps[].content[]: a WAV file in base64.</summary>
    private static byte[]? ReadAudio(JsonElement answer)
    {
        if (!answer.TryGetProperty("steps", out var steps)) return null;
        foreach (var step in steps.EnumerateArray())
        {
            if (!step.TryGetProperty("content", out var content)) continue;
            foreach (var part in content.EnumerateArray())
                if (part.TryGetProperty("type", out var type) && type.GetString() == "audio" && part.TryGetProperty("data", out var data))
                    return data.GetBytesFromBase64();
        }
        return null;
    }
}
