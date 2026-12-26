using System.Collections.Concurrent;

namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>Finds an installed compiler: in the usual folders of Git and MSYS2 first, then in PATH.</summary>
public static class ProgramFinder
{
    private static readonly string[] Extensions = OperatingSystem.IsWindows() ? [".exe", ".cmd", ".bat"] : [""];
    private static readonly ConcurrentDictionary<string, string> Found = new();

    public static string? Find(string program)
    {
        if (Found.TryGetValue(program, out var known)) return known;
        var path = Folders()
            .SelectMany(folder => Extensions.Select(extension => Path.Combine(folder, program + extension)))
            .FirstOrDefault(File.Exists);
        // Only a found program is remembered, so one installed later is noticed.
        if (path is not null) Found[program] = path;
        return path;
    }

    public static IEnumerable<string> Folders()
    {
        if (OperatingSystem.IsWindows())
        {
            // Git's bash must win over System32\bash.exe, which only starts Linux (WSL).
            var git = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Git");
            yield return Path.Combine(git, "bin");
            yield return Path.Combine(git, "usr", "bin");
            yield return @"C:\msys64\ucrt64\bin";
            yield return @"C:\msys64\mingw64\bin";
        }
        foreach (var folder in SearchPath().Split(Path.PathSeparator))
            yield return folder;
    }

    /// <summary>
    /// The folders of PATH. A started program keeps the PATH it began with, so on Windows the saved one is read too: a
    /// language installed now works without a restart of the server.
    /// </summary>
    public static string SearchPath() => OperatingSystem.IsWindows()
        ? Join(
            Environment.GetEnvironmentVariable("PATH"),
            Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.User),
            Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.Machine))
        : Join(Environment.GetEnvironmentVariable("PATH"));

    /// <summary>Several PATH values as one, each folder once and in the same order.</summary>
    public static string Join(params string?[] paths) => string.Join(
        Path.PathSeparator,
        paths
            .SelectMany(path => (path ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(folder => folder.Trim('"'))
            .Distinct(StringComparer.OrdinalIgnoreCase));
}
