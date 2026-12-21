namespace SmartWorld.Application.DTOs.Ai;

/// <summary>Whether the local neural network (Ollama) answers, and which model it runs.</summary>
public record AiStatusDto
{
    public bool Available { get; init; }
    public string Model { get; init; } = string.Empty;
}

/// <summary>One line of a conversation: role is "user" or "assistant".</summary>
public record AiChatMessage
{
    public string Role { get; init; } = "user";
    public string Content { get; init; } = string.Empty;
}

public record AiChatRequest
{
    public List<AiChatMessage> Messages { get; init; } = [];
    /// <summary>"ru" or "en": the language of the answer.</summary>
    public string Language { get; init; } = "ru";
    /// <summary>Optional lesson the conversation is about; its text and PDF are given to the model.</summary>
    public Guid? LessonId { get; init; }
}

public record AiChatResponse
{
    public string Reply { get; init; } = string.Empty;
}

public record GenerateLessonsRequest
{
    /// <summary>A lecture to build the lessons from (its text and PDF files).</summary>
    public Guid? SourceLessonId { get; init; }
    /// <summary>Or a topic / text typed by the admin.</summary>
    public string? SourceText { get; init; }
    /// <summary>What the admin asked for, for example "5 уроков с примерами".</summary>
    public string? Instruction { get; init; }
    public int Count { get; init; } = 3;
    public string Language { get; init; } = "ru";
}

/// <summary>A lesson suggested by the neural network; the admin reviews it before it is added.</summary>
public record AiLessonDraft
{
    public string Title { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
}

public record GenerateNarrationRequest
{
    public Guid LessonId { get; init; }
    public string Language { get; init; } = "ru";
}

public record AiNarrationDto
{
    public string Text { get; init; } = string.Empty;
}

/// <summary>The text of a lesson for the neural network: its own text plus the text of its PDF files.</summary>
public sealed record LessonSourceText(string Title, string Text);
