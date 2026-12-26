using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>One conversation of an admin with the AI assistant, kept so it can be read and continued later.</summary>
public class AiConversation : BaseEntity
{
    public Guid UserId { get; set; }
    /// <summary>The beginning of the first question.</summary>
    public string Title { get; set; } = string.Empty;
    /// <summary>"ru" or "en": the language of the answers.</summary>
    public string Language { get; set; } = "ru";
    public DateTime LastMessageAt { get; set; } = DateTime.UtcNow;

    public ICollection<AiConversationMessage> Messages { get; set; } = new List<AiConversationMessage>();
}

/// <summary>One line of a conversation with the AI assistant.</summary>
public class AiConversationMessage : BaseEntity
{
    public Guid ConversationId { get; set; }
    /// <summary>"user" or "assistant".</summary>
    public string Role { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;

    public AiConversation Conversation { get; set; } = null!;
}
