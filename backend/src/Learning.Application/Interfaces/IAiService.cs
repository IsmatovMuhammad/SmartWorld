using Learning.Application.DTOs.Ai;

namespace Learning.Application.Interfaces;

/// <summary>
/// The neural network (Google Gemini) used by admins and the SuperAdmin:
/// a voice assistant and a "terminal" that writes lessons from a lecture.
/// Throws a DomainException with code ai_unavailable when Gemini does not answer or the key is
/// missing, ai_quota when the request limit is used up, and ai_busy when Gemini is overloaded.
/// </summary>
public interface IAiService
{
    Task<AiStatusDto> GetStatusAsync(CancellationToken ct = default);
    Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct = default);
    /// <summary>Writes the text a lecture is read aloud with, as a teacher would tell it. Nothing is saved.</summary>
    Task<AiNarrationDto> GenerateNarrationAsync(GenerateNarrationRequest request, CancellationToken ct = default);
    /// <summary>Suggests terminal exercises (SQL queries or typed answers) for a lesson; nothing is saved.</summary>
    Task<List<AiExerciseDraft>> GenerateExercisesAsync(GenerateExercisesRequest request, CancellationToken ct = default);
    /// <summary>Rewrites a task whose model answer does not run, using the error it gave.</summary>
    Task<AiExerciseDraft> FixExerciseAsync(FixExerciseRequest request, CancellationToken ct = default);
    /// <summary>Writes the text of tasks in another language (ru, en, tg); code and results stay the same. Nothing is saved.</summary>
    Task<List<ExerciseTranslationDto>> TranslateExercisesAsync(IReadOnlyList<ExerciseToTranslate> tasks, string language, CancellationToken ct = default);
    /// <summary>For a student: names the line with the mistake and explains why the attempt is wrong, without the answer.</summary>
    Task<AiExplanationDto> ExplainMistakeAsync(ExplainMistakeRequest request, CancellationToken ct = default);

    /// <summary>
    /// Writes one example from a lesson and explains it step by step; nothing is saved. With deep the model thinks
    /// first: better, but it can take two minutes.
    /// </summary>
    Task<AiLessonExampleDraft> WriteLessonExampleAsync(Guid lessonId, string language, bool deep, CancellationToken ct = default);
    /// <summary>For a student: explains a place of the saved example further, starting from its saved explanation.</summary>
    Task<AiChatResponse> ExplainExampleAsync(LessonExampleDto example, AskLessonExampleRequest request, CancellationToken ct = default);
    /// <summary>Reads a text aloud with a neural voice, always the same one; returns a WAV file. Nothing is saved.</summary>
    Task<byte[]> SpeakAsync(string text, string language, CancellationToken ct = default);

    Task<List<AiLessonDraft>> GenerateLessonsAsync(GenerateLessonsRequest request, CancellationToken ct = default);
}
