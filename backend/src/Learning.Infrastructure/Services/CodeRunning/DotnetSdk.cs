using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>
/// C# and Visual Basic: "dotnet run" needs a project and several seconds, so the compiler inside the .NET SDK is
/// started directly. It needs three small files next to the program; this class writes them.
/// </summary>
public static class DotnetSdk
{
    // Placeholders in CodeToolchains, replaced by Resolve with the real paths of this computer.
    public const string CSharpCompiler = "{csc}";
    public const string VisualBasicCompiler = "{vbc}";
    public const string VisualBasicRuntime = "{vbruntime}";
    public const string UsingsFile = "usings.cs";

    private static readonly string RuntimeFolder = RuntimeEnvironment.GetRuntimeDirectory();
    private static readonly string? CompilerFolder = FindCompilerFolder();

    public static bool IsInstalled => CompilerFolder is not null;

    public static bool IsNeededFor(string language) => language is "csharp" or "vb";

    public static string Resolve(string argument) => argument switch
    {
        CSharpCompiler => Path.Combine(CompilerFolder!, "csc.dll"),
        VisualBasicCompiler => Path.Combine(CompilerFolder!, "vbc.dll"),
        VisualBasicRuntime => "-vbruntime:" + Path.Combine(RuntimeFolder, "Microsoft.VisualBasic.Core.dll"),
        _ => argument
    };

    public static async Task WriteFilesAsync(string folder, CancellationToken ct)
    {
        var options = new StringBuilder("-nologo\n-utf8output\n-preferreduilang:en-US\n-out:main.dll\n");
        foreach (var library in Directory.GetFiles(RuntimeFolder, "*.dll").Where(IsLibrary))
            options.Append($"-r:\"{library}\"\n");
        await File.WriteAllTextAsync(Path.Combine(folder, "options.rsp"), options.ToString(), ct);

        // The same namespaces a new console project gets by itself (ImplicitUsings).
        await File.WriteAllTextAsync(Path.Combine(folder, UsingsFile),
            "global using System;\nglobal using System.IO;\nglobal using System.Linq;\nglobal using System.Collections.Generic;\n" +
            "global using System.Net.Http;\nglobal using System.Threading;\nglobal using System.Threading.Tasks;\n", ct);

        var major = Environment.Version.Major;
        var runtime = new { tfm = $"net{major}.0", framework = new { name = "Microsoft.NETCore.App", version = $"{major}.0.0" } };
        await File.WriteAllTextAsync(Path.Combine(folder, "main.runtimeconfig.json"), JsonSerializer.Serialize(new { runtimeOptions = runtime }), ct);
    }

    /// <summary>The folder also has C++ files (System.IO.Compression.Native.dll ...), which the compiler cannot read.</summary>
    private static bool IsLibrary(string path)
    {
        var name = Path.GetFileName(path);
        return !name.Contains(".Native", StringComparison.OrdinalIgnoreCase)
            && (name.StartsWith("System.", StringComparison.Ordinal) || name.StartsWith("Microsoft.CSharp", StringComparison.Ordinal)
                || name.StartsWith("Microsoft.VisualBasic", StringComparison.Ordinal) || name.StartsWith("Microsoft.Win32", StringComparison.Ordinal)
                || name is "mscorlib.dll" or "netstandard.dll");
    }

    /// <summary>dotnet/shared/Microsoft.NETCore.App/10.0.x is this program's runtime; the SDKs are in dotnet/sdk.</summary>
    private static string? FindCompilerFolder()
    {
        var sdks = Path.GetFullPath(Path.Combine(RuntimeFolder, "../../../sdk"));
        if (!Directory.Exists(sdks)) return null;
        return Directory.GetDirectories(sdks)
            .Where(d => Path.GetFileName(d).StartsWith($"{Environment.Version.Major}.", StringComparison.Ordinal))
            .Select(d => Path.Combine(d, "Roslyn", "bincore"))
            .LastOrDefault(d => File.Exists(Path.Combine(d, "csc.dll")));
    }
}
