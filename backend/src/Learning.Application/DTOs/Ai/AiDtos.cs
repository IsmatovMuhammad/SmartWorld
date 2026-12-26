namespace Learning.Application.DTOs.Ai;

/// <summary>Whether the neural network (Gemini) answers, and which model it runs.</summary>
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
    /// <summary>The saved conversation the last question and its answer are added to; without it nothing is saved.</summary>
    public Guid? ConversationId { get; init; }
}

public record AiChatResponse
{
    public string Reply { get; init; } = string.Empty;
}

/// <summary>One line of the assistant's history.</summary>
public record AiConversationDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Language { get; init; } = "ru";
    public DateTime LastMessageAt { get; init; }
}

public record AiConversationDetailDto
{
    public Guid Id { get; init; }
    public string Language { get; init; } = "ru";
    public List<AiChatMessage> Messages { get; init; } = [];
}

public record CreateAiConversationRequest
{
    /// <summary>The first question; its beginning becomes the title.</summary>
    public string Question { get; init; } = string.Empty;
    public string Language { get; init; } = "ru";
}

public record GenerateLessonsRequest
{
    /// <summary>A lecture to build the lessons from (its text and PDF files).</summary>
    public Guid? SourceLessonId { get; init; }
    /// <summary>Or a topic / text typed by the admin.</summary>
    public string? SourceText { get; init; }
    /// <summary>The category of the open course, for a typed topic; a lecture has the category of its own course.</summary>
    public string? Category { get; init; }
    /// <summary>What the admin asked for, for example "5 уроков с примерами".</summary>
    public string? Instruction { get; init; }
    /// <summary>How many lessons to write; 0 lets the network decide from the material (1–10).</summary>
    public int Count { get; init; }
    /// <summary>Lets the model think before it writes: slower, but better lessons.</summary>
    public bool Deep { get; init; } = true;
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
public sealed record LessonSourceText(string Title, string Text, string Category);

/// <summary>
/// Asks the neural network for practice tasks on a lesson. Kind: "sql", "code", "text" or "auto".
/// A long set is written in parts: <see cref="StartLevel"/> is the place of the first task in the whole set of
/// <see cref="Total"/>, so the tasks keep going from easy to hard; <see cref="Previous"/> are tasks already written.
/// </summary>
public record GenerateExercisesRequest
{
    public Guid LessonId { get; init; }
    public int Count { get; init; } = 3;
    public string Kind { get; init; } = "auto";
    /// <summary>SQL dialect (postgresql, mysql, sqlite, sqlserver, oracle) or a programming language (python, csharp ...).</summary>
    public string? CodeLanguage { get; init; }
    /// <summary>Kind "auto": the languages that can be run here besides Python and JavaScript. A lecture in one of them gets code tasks.</summary>
    public List<string>? RunnableLanguages { get; init; }
    /// <summary>editor, ide or playground.</summary>
    public string? Environment { get; init; }
    public int StartLevel { get; init; } = 1;
    public int Total { get; init; }
    public List<string>? Previous { get; init; }
    /// <summary>Tables the earlier parts already use, so every SQL task of the lesson works on one database.</summary>
    public string? Setup { get; init; }
    /// <summary>1 easy, 2 medium, 3 hard for every task of the set; 0 goes from easy to hard.</summary>
    public int Difficulty { get; init; }
    /// <summary>What the admin asked for, for example "3 лёгкие задачи на JOIN"; the numbers in it are already in the fields above.</summary>
    public string? Instruction { get; init; }
    /// <summary>Lets the model think before it answers: slower, but fewer mistakes.</summary>
    public bool Deep { get; init; } = true;
    public string Language { get; init; } = "ru";
}

/// <summary>An exercise the neural network suggests; the admin checks it before saving.</summary>
public record AiExerciseDraft
{
    public string Kind { get; init; } = "text";
    public string CodeLanguage { get; init; } = string.Empty;
    public string Environment { get; init; } = "editor";
    public int Difficulty { get; init; } = 1;
    public string Prompt { get; init; } = string.Empty;
    public string Setup { get; init; } = string.Empty;
    public string Solution { get; init; } = string.Empty;
    public string Hint { get; init; } = string.Empty;
}

/// <summary>A task whose model answer does not run: the error is sent back to the model to fix it.</summary>
public record FixExerciseRequest
{
    public AiExerciseDraft Exercise { get; init; } = new();
    public string Error { get; init; } = string.Empty;
    public bool Deep { get; init; } = true;
    public string Language { get; init; } = "ru";
}

/// <summary>A task with its model answer, read for the AI that explains a student's mistake.</summary>
public sealed record ExerciseForAi(string Kind, string CodeLanguage, string Prompt, string Setup, string Solution);

/// <summary>
/// A student's wrong attempt. <see cref="Error"/> is the engine's message, <see cref="ErrorLine"/> its line,
/// <see cref="Difference"/> what the browser found when it compared the result with the expected one.
/// </summary>
public record ExplainMistakeRequest
{
    public Guid ExerciseId { get; init; }
    public string Code { get; init; } = string.Empty;
    public string? Error { get; init; }
    public int? ErrorLine { get; init; }
    public string? Difference { get; init; }
    /// <summary>ru, en or tg.</summary>
    public string Language { get; init; } = "ru";
}

public record AiExplanationDto
{
    public string Text { get; init; } = string.Empty;
    /// <summary>The line the AI points to, when it names one.</summary>
    public int? Line { get; init; }
}
