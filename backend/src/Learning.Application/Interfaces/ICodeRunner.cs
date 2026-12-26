using Learning.Application.DTOs.Code;

namespace Learning.Application.Interfaces;

/// <summary>Runs programs in the languages a browser cannot run (C#, Java, C++ ...).</summary>
public interface ICodeRunner
{
    List<CodeLanguageDto> GetLanguages();
    Task<CodeRunResultDto> RunAsync(RunCodeRequest request, CancellationToken ct = default);
}
