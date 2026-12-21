using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>One line of a student's practice conversation with Leo.</summary>
public class LeoChatEntry : BaseEntity
{
    public Guid StudentId { get; set; }
    /// <summary>"user" or "assistant".</summary>
    public string Role { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    /// <summary>What Leo says aloud, when it differs from the written reply.</summary>
    public string? Say { get; set; }

    public Student Student { get; set; } = null!;
}
