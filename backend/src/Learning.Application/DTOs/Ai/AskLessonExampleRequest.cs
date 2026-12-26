namespace Learning.Application.DTOs.Ai;

/// <summary>A student did not understand a place in the saved example and asks about it.</summary>
public record AskLessonExampleRequest
{
    public string Language { get; init; } = "ru";
    /// <summary>The line the student clicked; without it the question is about the whole example.</summary>
    public int? Line { get; init; }
    public string Question { get; init; } = string.Empty;
}
