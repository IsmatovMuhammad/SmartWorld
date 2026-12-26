using Learning.Application.DTOs.Ai;
using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>
/// The AI example of a lesson. The AI writes the code and its explanation once, they are saved, and every
/// student sees the saved version. Questions about a line are answered from the saved explanation.
/// </summary>
public interface ILessonExampleService
{
    /// <summary>Admin: the saved example, or null when there is none yet.</summary>
    Task<LessonExampleDto?> GetAsync(Guid lessonId, string language, CancellationToken ct = default);
    /// <summary>Admin: the AI writes a new example, which replaces the saved one.</summary>
    Task<LessonExampleDto> GenerateAsync(Guid lessonId, string language, Actor actor, CancellationToken ct = default);
    Task DeleteAsync(Guid lessonId, string language, Actor actor, CancellationToken ct = default);

    /// <summary>Student: the saved example; the first student of a lesson makes the AI write it.</summary>
    Task<LessonExampleDto> OpenForStudentAsync(Guid userId, Guid lessonId, string language, CancellationToken ct = default);
    /// <summary>Answers a question about the saved example. With a student's id the lesson must be open for them, and it counts as one AI answer.</summary>
    Task<AiChatResponse> AskAsync(Guid? studentUserId, Guid lessonId, AskLessonExampleRequest request, CancellationToken ct = default);
    /// <summary>
    /// The voice that explains the whole example, all steps in one recording. It is made once and saved as a file for everyone.
    /// With a student's id the lesson must be open for them.
    /// </summary>
    Task<LessonFileContent> GetVoiceAsync(Guid? studentUserId, Guid lessonId, string language, CancellationToken ct = default);
}
