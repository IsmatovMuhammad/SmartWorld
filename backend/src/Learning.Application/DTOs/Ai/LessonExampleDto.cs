namespace Learning.Application.DTOs.Ai;

/// <summary>The saved AI example of a lesson: the code and its explanation, step by step.</summary>
public record LessonExampleDto
{
    public Guid LessonId { get; init; }
    public string Language { get; init; } = "ru";
    /// <summary>A SQL dialect, python, javascript, or "text" when the lesson is not about code.</summary>
    public string CodeLanguage { get; init; } = string.Empty;
    public string Setup { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public List<LessonExampleStepDto> Steps { get; init; } = [];
}
