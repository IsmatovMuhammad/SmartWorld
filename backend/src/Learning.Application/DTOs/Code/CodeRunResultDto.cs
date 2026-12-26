namespace Learning.Application.DTOs.Code;

/// <summary>What a program printed. <see cref="Error"/> is empty when it worked, and "timeout" when it ran too long.</summary>
public record CodeRunResultDto
{
    public string Output { get; init; } = string.Empty;
    public string Error { get; init; } = string.Empty;
    /// <summary>Line of the program the error points at, when the compiler tells it.</summary>
    public int? ErrorLine { get; init; }
}
