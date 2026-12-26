namespace Learning.Application.DTOs.Ai;

/// <summary>An example the neural network has written from a lesson; it is not saved yet.</summary>
public record AiLessonExampleDraft
{
    public string CodeLanguage { get; init; } = string.Empty;
    public string Setup { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public List<LessonExampleStepDto> Steps { get; init; } = [];
}
