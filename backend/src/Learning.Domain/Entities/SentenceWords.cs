namespace Learning.Domain.Entities;

/// <summary>
/// A task of kind "sentence": the student puts words in order. The first line of Solution is the sentence; other lines
/// are other right orders of the same words. Setup holds extra words that do not belong there, one per line.
/// </summary>
public static class SentenceWords
{
    private const int MinWords = 2;
    private const int MaxExtraWords = 3;
    private static readonly char[] Punctuation = ['.', ',', '!', '?', ';', ':', '…', '؟', '،', '。', '！', '？'];

    public static string[] Parse(string? solution) =>
        (solution ?? string.Empty).Trim().Split('\n')[0]
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)
            .Select(w => w.Trim(Punctuation)).Where(w => w.Length > 0).ToArray();

    public static bool CanBeBuilt(string? solution) => Parse(solution).Length >= MinWords;

    /// <summary>A word that is already in the sentence is left out: the student could not tell the two apart.</summary>
    public static string CleanExtraWords(string? setup, string solution) =>
        string.Join('\n', (setup ?? string.Empty)
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(w => w.Trim(Punctuation)).Where(w => w.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Except(Parse(solution), StringComparer.OrdinalIgnoreCase)
            .Take(MaxExtraWords));
}
