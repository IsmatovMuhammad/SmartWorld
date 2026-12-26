using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using Learning.Application.DTOs.Code;
using Learning.Application.Interfaces;
using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>
/// Runs a program with the compilers installed on this computer. There is NO sandbox: the program can do everything the
/// server's user can. So this is only for localhost (CodeController checks it); a public site needs isolated containers.
/// </summary>
public sealed class LocalCodeRunner : ICodeRunner
{
    private const int MaxCodeLength = 20_000;
    private const int MaxErrorLength = 4_000;
    private static readonly TimeSpan CompileLimit = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan RunLimit = TimeSpan.FromSeconds(10);
    /// <summary>At most three programs at once; the others wait their turn.</summary>
    private static readonly SemaphoreSlim Places = new(3);

    private readonly ILogger<LocalCodeRunner> _logger;

    public LocalCodeRunner(ILogger<LocalCodeRunner> logger) => _logger = logger;

    public List<CodeLanguageDto> GetLanguages() =>
        CodeToolchains.All.Select(x => new CodeLanguageDto(x.Key, IsInstalled(x.Key, x.Value))).ToList();

    public async Task<CodeRunResultDto> RunAsync(RunCodeRequest request, CancellationToken ct = default)
    {
        if (!CodeToolchains.All.TryGetValue(request.Language, out var toolchain))
            throw ValidationException.Field("Language", "invalid_input", "This language is not supported.");
        if (string.IsNullOrWhiteSpace(request.Code))
            throw ValidationException.Field("Code", "code_required", "Write the code first.");
        if (request.Code.Length > MaxCodeLength)
            throw ValidationException.Field("Code", "too_long", $"Code must be at most {MaxCodeLength} characters.",
                new Dictionary<string, string> { ["max"] = MaxCodeLength.ToString() });
        if (!IsInstalled(request.Language, toolchain))
            throw new DomainException("The compiler of this language is not installed on the server.", "code_not_installed");

        await Places.WaitAsync(ct);
        var folder = Directory.CreateTempSubdirectory("learning-code-").FullName;
        try
        {
            await WriteCodeAsync(request, toolchain, folder, ct);
            return await RunStepsAsync(toolchain, folder, ct);
        }
        finally
        {
            Delete(folder);
            Places.Release();
        }
    }

    private static bool IsInstalled(string language, CodeToolchain toolchain) =>
        (!DotnetSdk.IsNeededFor(language) || DotnetSdk.IsInstalled)
        && (toolchain.Needs is null || ProgramFinder.Find(toolchain.Needs) is not null)
        && toolchain.Steps.All(step => step.IsOwnFile || ProgramFinder.Find(step.Program) is not null);

    private static async Task WriteCodeAsync(RunCodeRequest request, CodeToolchain toolchain, string folder, CancellationToken ct)
    {
        // Windows PowerShell reads a file as UTF-8 only when it starts with a mark (BOM); bash and PHP break on that mark.
        var encoding = new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: request.Language == "powershell");
        await File.WriteAllTextAsync(Path.Combine(folder, toolchain.FileName), request.Code.Replace("\r\n", "\n"), encoding, ct);
        if (DotnetSdk.IsNeededFor(request.Language)) await DotnetSdk.WriteFilesAsync(folder, ct);
    }

    private static async Task<CodeRunResultDto> RunStepsAsync(CodeToolchain toolchain, string folder, CancellationToken ct)
    {
        foreach (var step in toolchain.Steps)
        {
            var isLast = step == toolchain.Steps[^1];
            var program = step.IsOwnFile ? Path.Combine(folder, step.Program[2..]) : ProgramFinder.Find(step.Program)!;
            var result = await ProcessRunner.RunAsync(program, step.Arguments.Select(DotnetSdk.Resolve), folder, isLast ? RunLimit : CompileLimit, ct);
            // What a compiler prints is not the program's output.
            var output = isLast ? result.Output : string.Empty;
            if (result.TimedOut) return new CodeRunResultDto { Output = output, Error = "timeout" };
            if (result.ExitCode != 0) return Failed(output, isLast ? result.Error : result.Output + result.Error, result.ExitCode, toolchain, folder);
            if (isLast) return new CodeRunResultDto { Output = output };
        }
        throw new InvalidOperationException("A language has no steps.");
    }

    private static CodeRunResultDto Failed(string output, string error, int exitCode, CodeToolchain toolchain, string folder)
    {
        var text = WithoutFolder(error, folder).Trim();
        if (text.Length > MaxErrorLength) text = text[..MaxErrorLength];
        // "main.cs(3,5)", "main.cpp:3:5", "main.cs:line 3", "main.pl line 3", "main.sh: line 3"
        var place = Regex.Match(text, Regex.Escape(toolchain.FileName) + @"(?:\(|:line |: line | line |:)(\d{1,5})", RegexOptions.IgnoreCase);
        return new CodeRunResultDto
        {
            Output = output,
            Error = text.Length > 0 ? text : $"The program ended with code {exitCode}.",
            ErrorLine = place.Success ? int.Parse(place.Groups[1].Value) : null
        };
    }

    /// <summary>The student sees "main.cs", not the path of a folder on the server.</summary>
    private static string WithoutFolder(string text, string folder)
    {
        var slashes = folder.Replace('\\', '/');
        foreach (var path in new[] { new Uri(folder).AbsoluteUri + "/", folder + Path.DirectorySeparatorChar, slashes + "/" })
            text = text.Replace(path, string.Empty, StringComparison.OrdinalIgnoreCase);
        return text;
    }

    private void Delete(string folder)
    {
        try
        {
            Directory.Delete(folder, recursive: true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            // A stopped program may hold its file for a moment. Windows cleans the temp folder later.
            _logger.LogWarning(ex, "The folder of a finished program could not be deleted.");
        }
    }
}
