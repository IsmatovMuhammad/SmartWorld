using Learning.Infrastructure.Services.CodeRunning;
using Xunit;

namespace Learning.Tests.Services;

public class ProgramFinderTests
{
    [Fact]
    public void Join_KeepsEveryFolderOnceAndInOrder()
    {
        var s = Path.PathSeparator;

        var path = ProgramFinder.Join($"one{s}\"two\"{s}", null, $"ONE{s}three");

        Assert.Equal($"one{s}two{s}three", path);
    }
}
