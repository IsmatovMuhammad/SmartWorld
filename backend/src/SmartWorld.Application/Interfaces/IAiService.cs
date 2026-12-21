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
    Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct = default);
    /// <summary>Writes the text a lecture is read aloud with, as a teacher would tell it. Nothing is saved.</summary>
    Task<AiNarrationDto> GenerateNarrationAsync(GenerateNarrationRequest request, CancellationToken ct = default);
    Task<List<AiLessonDraft>> GenerateLessonsAsync(GenerateLessonsRequest request, CancellationToken ct = default);
}
