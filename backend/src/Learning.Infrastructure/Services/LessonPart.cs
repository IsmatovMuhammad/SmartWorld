using System.Text.RegularExpressions;

namespace Learning.Infrastructure.Services;

/// <summary>
/// One part of a lesson as the network returns it. The model loses line breaks in a long text, so it gives the parts
/// separately and the server puts them together.
/// </summary>
/// <param name="Items">A list under the text: words, rules or the steps of an example.</param>
/// <param name="Numbered">True when the items are steps that go in order.</param>
public sealed record LessonPart(string? Heading, string? Text, List<string>? Items, bool Numbered)
{
    /// <summary>The model sometimes writes "- " or "1. " itself.</summary>
    private static readonly Regex OwnMark = new(@"^\s*(?:[-*•]|\d{1,2}[.)])\s+");

    /// <summary>The whole lesson with headings and lists, the way the lesson page reads them.</summary>
    public static string Join(IEnumerable<LessonPart> parts) =>
        string.Join("\n\n", parts.Select(p => p.ToText()).Where(text => text.Length > 0));

    private string ToText()
    {
        var items = (Items ?? [])
            .Select(item => OwnMark.Replace(item ?? string.Empty, string.Empty).Trim())
            .Where(item => item.Length > 0)
            .Select((item, index) => Numbered ? $"{index + 1}. {item}" : $"- {item}");
        var body = string.Join("\n", new[] { (Text ?? string.Empty).Trim() }.Concat(items).Where(line => line.Length > 0));
        var heading = (Heading ?? string.Empty).Trim().TrimStart('#').Trim();
        // A heading with nothing under it says nothing.
        if (body.Length == 0) return string.Empty;
        return heading.Length > 0 ? $"## {heading}\n{body}" : body;
    }
}
