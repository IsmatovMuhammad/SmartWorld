namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>One command: a program ("g++") and its arguments. "./main.exe" is a file an earlier step made.</summary>
public sealed record CodeStep(string Program, params string[] Arguments)
{
    public bool IsOwnFile => Program.StartsWith("./", StringComparison.Ordinal);
}
