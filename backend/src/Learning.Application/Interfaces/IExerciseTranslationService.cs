using Learning.Application.DTOs.Ai;

namespace Learning.Application.Interfaces;

/// <summary>The practice tasks of a lesson in another language. The AI translates them once, then the saved text is used.</summary>
public interface IExerciseTranslationService
{
    /// <summary>With a student's id the lesson must be open for that student.</summary>
    Task<List<ExerciseTranslationDto>> GetAsync(Guid? studentUserId, Guid lessonId, string language, CancellationToken ct = default);
}
