using Learning.Application.DTOs.Ai;

namespace Learning.Application.Interfaces;

/// <summary>The history of the AI assistant. Every user sees only their own conversations.</summary>
public interface IAiConversationService
{
    /// <summary>The latest conversations, newest first, without their messages.</summary>
    Task<List<AiConversationDto>> GetAllAsync(Guid userId, CancellationToken ct = default);
    Task<AiConversationDetailDto> GetAsync(Guid userId, Guid id, CancellationToken ct = default);
    /// <summary>Starts a conversation named after its first question; the question itself is saved when it is asked.</summary>
    Task<AiConversationDto> CreateAsync(Guid userId, CreateAiConversationRequest request, CancellationToken ct = default);
    /// <summary>Asks the neural network. With a ConversationId the question and the answer are saved to it.</summary>
    Task<AiChatResponse> ChatAsync(Guid userId, AiChatRequest request, CancellationToken ct = default);
    Task DeleteAsync(Guid userId, Guid id, CancellationToken ct = default);
}
