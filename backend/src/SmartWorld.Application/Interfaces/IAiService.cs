using SmartWorld.Application.DTOs.Ai;

namespace SmartWorld.Application.Interfaces;

/// <summary>
/// The local neural network (Ollama on this computer) used by admins and the SuperAdmin:
/// a voice assistant and a "terminal" that writes lessons from a lecture.
/// Throws a DomainException with code ai_unavailable when Ollama does not answer.
/// </summary>
public interface IAiService
{
    Task<AiStatusDto> GetStatusAsync(CancellationToken ct = default);
    /// <summary>Loads the model into memory ahead of the first request; false when Ollama does not answer.</summary>
    Task<bool> WarmUpAsync(CancellationToken ct = default);
    Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct = default);
    /// <summary>Writes the text a lecture is read aloud with, as a teacher would tell it. Nothing is saved.</summary>
    Task<AiNarrationDto> GenerateNarrationAsync(GenerateNarrationRequest request, CancellationToken ct = default);
    /// <summary>Suggests terminal exercises (SQL queries or typed answers) for a lesson; nothing is saved.</summary>
    Task<List<AiExerciseDraft>> GenerateExercisesAsync(GenerateExercisesRequest request, CancellationToken ct = default);
    /// <summary>Rewrites a task whose model answer does not run, using the error it gave.</summary>
    Task<AiExerciseDraft> FixExerciseAsync(FixExerciseRequest request, CancellationToken ct = default);
    /// <summary>For a student: names the line with the mistake and explains why the attempt is wrong, without the answer.</summary>
    Task<AiExplanationDto> ExplainMistakeAsync(ExplainMistakeRequest request, CancellationToken ct = default);

    Task<List<AiLessonDraft>> GenerateLessonsAsync(GenerateLessonsRequest request, CancellationToken ct = default);
}
