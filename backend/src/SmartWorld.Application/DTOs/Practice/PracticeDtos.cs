namespace SmartWorld.Application.DTOs.Practice;

// "Words" spaced repetition and the practice conversation with Leo.

public record WordCardStateDto
{
    public int Box { get; init; }
    /// <summary>yyyy-MM-dd</summary>
    public string Due { get; init; } = string.Empty;
}

public record WordsProgressDto
{
    public Dictionary<string, WordCardStateDto> Cards { get; init; } = [];
    /// <summary>Days with practice, yyyy-MM-dd, oldest first.</summary>
    public List<string> Days { get; init; } = [];
}

public record AnswerWordRequest
{
    public string Word { get; init; } = string.Empty;
    public bool Known { get; init; }
    /// <summary>The student's local date (yyyy-MM-dd); must be within a day of the server date.</summary>
    public string? Today { get; init; }
}

public record LeoChatMessageDto
{
    public Guid? Id { get; init; }
    public string Role { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string? Say { get; init; }
    public DateTime? CreatedAt { get; init; }
}

public record AppendLeoMessagesRequest
{
    public List<LeoChatMessageDto> Messages { get; init; } = [];
}
