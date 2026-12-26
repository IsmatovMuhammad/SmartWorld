namespace Learning.Application.DTOs.Ai;

/// <summary>What lines FirstLine..LastLine of an example do.</summary>
public record LessonExampleStepDto
{
    public int FirstLine { get; init; }
    public int LastLine { get; init; }
    public string Text { get; init; } = string.Empty;
}
