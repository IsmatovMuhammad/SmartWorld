namespace Learning.Application.DTOs.Ai;

public record LessonExampleRequest
{
    /// <summary>Language of the explanation: ru, en or tg.</summary>
    public string Language { get; init; } = "ru";
}
