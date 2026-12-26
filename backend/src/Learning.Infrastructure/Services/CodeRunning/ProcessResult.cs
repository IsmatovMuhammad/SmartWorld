namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>How a started program ended.</summary>
public sealed record ProcessResult(int ExitCode, string Output, string Error, bool TimedOut);
