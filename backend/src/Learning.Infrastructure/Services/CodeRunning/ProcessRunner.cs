using System.Diagnostics;
using System.Text;

namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>Starts one program in a folder, reads what it prints, and stops it when it takes too long.</summary>
public static class ProcessRunner
{
    private const int MaxOutput = 64_000;

    /// <summary>The program sees only these variables: the server's own (keys, passwords) stay hidden.</summary>
    private static readonly string[] AllowedVariables =
    [
        "SystemRoot", "SystemDrive", "windir", "ComSpec", "PATHEXT", "TEMP", "TMP", "USERPROFILE", "HOME", "LOCALAPPDATA", "APPDATA",
        "ProgramData", "ProgramFiles", "ProgramFiles(x86)", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "JAVA_HOME"
    ];

    public static async Task<ProcessResult> RunAsync(string program, IEnumerable<string> arguments, string folder, TimeSpan limit, CancellationToken ct)
    {
        using var process = new Process { StartInfo = Describe(program, [.. arguments], folder) };
        process.Start();
        process.StandardInput.Close();
        using var timer = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timer.CancelAfter(limit);
        var output = ReadAsync(process.StandardOutput);
        var error = ReadAsync(process.StandardError);
        var timedOut = false;
        try
        {
            await process.WaitForExitAsync(timer.Token);
        }
        catch (OperationCanceledException)
        {
            timedOut = true;
        }
        finally
        {
            // Also after a normal end: the program may have started others that still run.
            Stop(process);
        }
        ct.ThrowIfCancellationRequested();
        return new ProcessResult(timedOut ? -1 : process.ExitCode, await output, await error, timedOut);
    }

    private static ProcessStartInfo Describe(string program, string[] arguments, string folder)
    {
        var info = new ProcessStartInfo
        {
            WorkingDirectory = folder,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        if (OperatingSystem.IsWindows())
        {
            // chcp 65001 switches the hidden console to UTF-8; without it Tajik and Russian letters come out broken.
            // The student's code is never part of this line: it is in a file.
            info.FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe");
            info.Arguments = $"/d /s /c \"chcp 65001>nul & call {Quote(program)} {string.Join(' ', arguments.Select(Quote))}\"";
        }
        else
        {
            info.FileName = program;
            foreach (var argument in arguments) info.ArgumentList.Add(argument);
        }

        info.Environment.Clear();
        foreach (var name in AllowedVariables)
            if (Environment.GetEnvironmentVariable(name) is { } value)
                info.Environment[name] = value;
        // The compiler's own folder first: g++ needs the files next to it. The known folders last: R needs the files of MSYS2.
        info.Environment["PATH"] = ProgramFinder.Join(Path.GetDirectoryName(program), ProgramFinder.SearchPath(), string.Join(Path.PathSeparator, ProgramFinder.Folders()));
        // Go from MSYS2 does not know where its own library is.
        var goRoot = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(program)!, "..", "lib", "go"));
        if (Path.GetFileNameWithoutExtension(program) == "go" && Directory.Exists(goRoot)) info.Environment["GOROOT"] = goRoot;
        info.Environment["DOTNET_CLI_TELEMETRY_OPTOUT"] = "1";
        info.Environment["DOTNET_NOLOGO"] = "1";
        return info;
    }

    private static string Quote(string text) => text.Contains(' ') ? $"\"{text}\"" : text;

    /// <summary>Reads to the end but keeps only the beginning: an endless loop may print gigabytes.</summary>
    private static async Task<string> ReadAsync(StreamReader reader)
    {
        var text = new StringBuilder();
        var buffer = new char[4096];
        int read;
        while ((read = await reader.ReadAsync(buffer)) > 0)
            text.Append(buffer, 0, Math.Min(read, MaxOutput - text.Length));
        return text.ToString();
    }

    private static void Stop(Process process)
    {
        try
        {
            process.Kill(entireProcessTree: true);
        }
        catch (InvalidOperationException)
        {
            // It has already ended.
        }
    }
}
