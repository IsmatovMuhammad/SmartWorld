using System.Net;
using System.Text;
using System.Text.Json;

namespace Learning.Tests.TestData;

/// <summary>Stands in for Gemini: keeps the request it got and always gives the same answer.</summary>
public sealed class RecordingGemini(string answer) : HttpMessageHandler
{
    public string LastRequest { get; private set; } = string.Empty;

    /// <summary>The last request with its letters readable: JSON writes Cyrillic as \\u codes.</summary>
    public string LastText => System.Text.RegularExpressions.Regex.Unescape(LastRequest);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        LastRequest = request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
        var body = JsonSerializer.Serialize(new { candidates = new[] { new { content = new { parts = new[] { new { text = answer } } } } } });
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
    }
}
