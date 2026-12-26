namespace Learning.Domain.Entities;

/// <summary>The answers of a task of kind "choice": Setup holds them one per line, and Solution repeats the right one.</summary>
public static class ChoiceAnswers
{
    public const int Count = 4;

    public static string[] Parse(string? setup) =>
        (setup ?? string.Empty).Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    /// <summary>Four different answers, and the right one is among them.</summary>
    public static bool AreValid(string[] answers, string solution) =>
        answers.Length == Count && answers.Distinct().Count() == Count && answers.Contains(solution);
}
