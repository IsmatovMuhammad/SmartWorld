namespace Learning.Infrastructure.Services.CodeRunning;

/// <summary>How a language is run: the file its code is saved to, and the steps. The last step runs the program, the ones before it compile.</summary>
public sealed record CodeToolchain(string FileName, params CodeStep[] Steps)
{
    /// <summary>Another program the language cannot work without: Scala needs Java, Elixir needs Erlang.</summary>
    public string? Needs { get; init; }
}
