namespace Learning.Application.DTOs.Code;

/// <summary>A language the server knows, and whether its compiler is installed on this computer.</summary>
public record CodeLanguageDto(string Id, bool Installed);
