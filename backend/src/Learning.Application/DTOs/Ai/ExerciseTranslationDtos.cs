namespace Learning.Application.DTOs.Ai;

public record TranslateExercisesRequest
{
    /// <summary>ru, en or tg.</summary>
    public string Language { get; init; } = "ru";
}

/// <summary>A task's text in the language that was asked for. Answers: see <see cref="global::Learning.Domain.Entities.ExerciseTranslation"/>.</summary>
public record ExerciseTranslationDto(Guid ExerciseId, string Prompt, string Hint, string Answers);

/// <summary>What the AI needs to translate a task. The solution only helps it not to break the task; the setup holds the four answers of a test question.</summary>
public record ExerciseToTranslate(Guid Id, string Kind, string Prompt, string Hint, string Solution, string Setup);
