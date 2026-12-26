using Microsoft.Extensions.Logging.Abstractions;
using Learning.Application.DTOs.Code;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Services.CodeRunning;

namespace Learning.Tests.Services;

/// <summary>Runs real small programs. A language whose compiler is not on this computer is skipped.</summary>
public class LocalCodeRunnerTests
{
    private readonly LocalCodeRunner _runner = new(NullLogger<LocalCodeRunner>.Instance);

    private bool Installed(string language) => _runner.GetLanguages().Single(l => l.Id == language).Installed;

    private Task<CodeRunResultDto> RunAsync(string language, string code) => _runner.RunAsync(new RunCodeRequest { Language = language, Code = code });

    [Fact]
    public void EveryLanguage_IsRunByTheBrowserOrHasCommands() =>
        Assert.Equal(
            CourseLessonExercise.CodeLanguages.Except(CourseLessonExercise.BrowserLanguages).Order(),
            CodeToolchains.All.Keys.Order());

    [Theory]
    [InlineData("csharp", "var names = new List<string> { \"Ҷавоб\", \"Ғалла\" };\nConsole.WriteLine(string.Join(\", \", names.Where(n => n.Length > 1)));")]
    [InlineData("vb", "Imports System\nModule Program\n  Sub Main()\n    Console.WriteLine(\"Ҷавоб, Ғалла\")\n  End Sub\nEnd Module")]
    [InlineData("fsharp", "printfn \"Ҷавоб, %s\" \"Ғалла\"")]
    [InlineData("typescript", "const word: string = 'Ғалла';\nconsole.log(`Ҷавоб, ${word}`);")]
    [InlineData("cpp", "#include <iostream>\nint main() { std::cout << \"Ҷавоб, Ғалла\" << std::endl; }")]
    [InlineData("c", "#include <stdio.h>\nint main(void) { printf(\"Ҷавоб, Ғалла\\n\"); return 0; }")]
    [InlineData("perl", "print \"Ҷавоб, Ғалла\\n\";")]
    [InlineData("go", "package main\nimport \"fmt\"\nfunc main() { fmt.Println(\"Ҷавоб, Ғалла\") }")]
    [InlineData("rust", "fn main() { println!(\"Ҷавоб, {}\", \"Ғалла\"); }")]
    [InlineData("php", "<?php\necho \"Ҷавоб, Ғалла\\n\";")]
    [InlineData("ruby", "puts \"Ҷавоб, Ғалла\"")]
    [InlineData("lua", "print(\"Ҷавоб, Ғалла\")")]
    [InlineData("r", "cat(\"Ҷавоб, Ғалла\\n\")")]
    [InlineData("bash", "word=Ғалла\necho \"Ҷавоб, $word\"")]
    [InlineData("powershell", "$word = 'Ғалла'\nWrite-Output \"Ҷавоб, $word\"")]
    public async Task Program_PrintsItsOutput(string language, string code)
    {
        if (!Installed(language)) return;

        var result = await RunAsync(language, code);

        Assert.Equal(string.Empty, result.Error);
        Assert.Equal("Ҷавоб, Ғалла", result.Output.Trim());
    }

    [Theory]
    [InlineData("csharp", "Console.WriteLine(1);\nint x = \"a\";", "CS0029")]
    [InlineData("csharp", "int[] a = [1];\nConsole.WriteLine(a[3]);", "IndexOutOfRangeException")]
    [InlineData("cpp", "#include <iostream>\nint main() { std::cout << y; }", "y")]
    [InlineData("typescript", "const a: number = 1;\nthrow new Error('bad');", "bad")]
    [InlineData("perl", "my $a = 1;\ndie 'bad';", "bad")]
    [InlineData("powershell", "$a = 1\nthrow 'bad'", "bad")]
    public async Task Mistake_IsShownWithItsLineAndWithoutTheServersFolder(string language, string code, string expected)
    {
        if (!Installed(language)) return;

        var result = await RunAsync(language, code);

        Assert.Contains(expected, result.Error);
        Assert.Equal(2, result.ErrorLine);
        Assert.DoesNotContain("learning-code-", result.Error);
    }

    [Fact]
    public async Task EndlessLoop_IsStopped()
    {
        if (!Installed("typescript")) return;

        var result = await RunAsync("typescript", "while (true) {}");

        Assert.Equal("timeout", result.Error);
    }

    [Fact]
    public async Task Program_DoesNotSeeTheServersVariables()
    {
        if (!Installed("typescript")) return;
        Environment.SetEnvironmentVariable("LEARNING_TEST_SECRET", "secret");

        var result = await RunAsync("typescript", "console.log(process.env.LEARNING_TEST_SECRET ?? 'hidden');");

        Assert.Equal("hidden", result.Output.Trim());
    }

    [Fact]
    public async Task UnknownLanguage_IsRefused() =>
        await Assert.ThrowsAsync<ValidationException>(() => RunAsync("cobol", "x"));
}
