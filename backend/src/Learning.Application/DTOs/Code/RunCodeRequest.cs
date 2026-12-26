namespace Learning.Application.DTOs.Code;

/// <summary>A program to run: its language (csharp, java ...) and its text.</summary>
public record RunCodeRequest
{
    public string Language { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
}
