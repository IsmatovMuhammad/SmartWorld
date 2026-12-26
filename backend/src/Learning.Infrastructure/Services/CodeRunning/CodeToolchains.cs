namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>The commands of every language. A new language is one more line here (and in CourseLessonExercise.CodeLanguages).</summary>
public static class CodeToolchains
{
    private static readonly CodeStep RunExe = new("./main.exe");

    public static readonly IReadOnlyDictionary<string, CodeToolchain> All = new Dictionary<string, CodeToolchain>
    {
        ["csharp"] = new("main.cs",
            new("dotnet", "exec", DotnetSdk.CSharpCompiler, "@options.rsp", "-debug:embedded", "main.cs", DotnetSdk.UsingsFile),
            new("dotnet", "exec", "main.dll")),
        ["vb"] = new("main.vb",
            new("dotnet", "exec", DotnetSdk.VisualBasicCompiler, "@options.rsp", "-nostdlib", "-define:_MYTYPE=\\\"Empty\\\"", DotnetSdk.VisualBasicRuntime, "main.vb"),
            new("dotnet", "exec", "main.dll")),
        ["fsharp"] = new("main.fsx", new CodeStep("dotnet", "fsi", "--quiet", "--nologo", "--preferreduilang:en-US", "main.fsx")),
        ["typescript"] = new("main.ts", new CodeStep("node", "main.ts")),
        ["cpp"] = new("main.cpp", new("g++", "-std=c++20", "-static", "main.cpp", "-o", "main.exe"), RunExe),
        ["c"] = new("main.c", new("gcc", "-static", "main.c", "-o", "main.exe", "-lm"), RunExe),
        ["java"] = new("Main.java", new CodeStep("java", "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "Main.java")),
        ["kotlin"] = new("main.kt",
            new("kotlinc", "main.kt", "-include-runtime", "-d", "main.jar"),
            new("java", "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "-jar", "main.jar")),
        ["scala"] = new("main.scala", new CodeStep("scala", "main.scala")) { Needs = "java" },
        ["groovy"] = new("main.groovy", new CodeStep("groovy", "main.groovy")) { Needs = "java" },
        ["go"] = new("main.go", new("go", "build", "-o", "main.exe", "main.go"), RunExe),
        ["rust"] = new("main.rs", new("rustc", "main.rs", "-o", "main.exe"), RunExe),
        ["swift"] = new("main.swift", new("swiftc", "main.swift", "-o", "main.exe"), RunExe),
        ["dart"] = new("main.dart", new CodeStep("dart", "run", "main.dart")),
        ["php"] = new("main.php", new CodeStep("php", "main.php")),
        ["ruby"] = new("main.rb", new CodeStep("ruby", "main.rb")),
        ["perl"] = new("main.pl", new CodeStep("perl", "main.pl")),
        ["lua"] = new("main.lua", new CodeStep("lua", "main.lua")),
        ["r"] = new("main.R", new CodeStep("Rscript", "main.R")),
        ["julia"] = new("main.jl", new CodeStep("julia", "main.jl")),
        ["haskell"] = new("main.hs", new CodeStep("runghc", "main.hs")),
        ["elixir"] = new("main.exs", new CodeStep("elixir", "main.exs")) { Needs = "erl" },
        ["pascal"] = new("main.pas", new("fpc", "-omain.exe", "main.pas"), RunExe),
        ["bash"] = new("main.sh", new CodeStep("bash", "main.sh")),
        ["powershell"] = new("main.ps1", new CodeStep("powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", "main.ps1"))
    };
}
