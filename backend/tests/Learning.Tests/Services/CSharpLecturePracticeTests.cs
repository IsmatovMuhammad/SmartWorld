using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Learning.Application.DTOs.Ai;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>A C# lecture gets C# examples and tasks, not Python ones, whether C# can be run here or not.</summary>
public class CSharpLecturePracticeTests : IDisposable
{
    private const string KeepLanguage = "never translate it to Python or JavaScript";
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public CSharpLecturePracticeTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    private async Task<Guid> AddCSharpLectureAsync()
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C#" }, _admin);
        var withSection = await _courses.AddSectionAsync(course.Id, new SaveCourseSectionRequest { Title = "Лексия" }, _admin);
        var sectionId = withSection.Sections.Single(s => s.Title == "Лексия").Id;
        var withLesson = await _courses.AddLessonAsync(sectionId, new SaveCourseLessonRequest { Title = "if else", Content = "if (age > 18) Console.WriteLine(age);" }, _admin);
        return withLesson.Sections.Single(s => s.Id == sectionId).Lessons.Single().Id;
    }

    private GeminiAiService Ai(RecordingGemini gemini) =>
        new(new HttpClient(gemini) { BaseAddress = new Uri("https://gemini.test/") }, _courses,
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Ai:ApiKey"] = "test" }).Build(),
            NullLogger<GeminiAiService>.Instance);

    [Fact]
    public async Task Example_KeepsCSharpCodeAndIsNotMarkedAsPython()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            codeLanguage = "text",
            setup = "",
            parts = new[]
            {
                new { code = "int age = 20;", explanation = "Синну сол." },
                new { code = "if (age > 18)\n    Console.WriteLine(age);", explanation = "Шарт." }
            }
        }));

        var example = await Ai(gemini).WriteLessonExampleAsync(await AddCSharpLectureAsync(), "tg", deep: false);

        Assert.Contains(KeepLanguage, gemini.LastRequest);
        Assert.Equal("text", example.CodeLanguage);
        Assert.Equal("int age = 20;\nif (age > 18)\n    Console.WriteLine(age);", example.Code);
    }

    [Theory]
    [InlineData("tg", "Tajik (Cyrillic letters only")]
    [InlineData("en", "in English")]
    [InlineData("ru", "Пиши по-русски")]
    public async Task Lessons_AreAskedInTheChosenLanguage(string language, string expected)
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new { lessons = new[] { new { title = "Шарт", content = "if шартро месанҷад." } } }));

        var lessons = await Ai(gemini).GenerateLessonsAsync(
            new GenerateLessonsRequest { SourceLessonId = await AddCSharpLectureAsync(), Count = 1, Language = language });

        Assert.Contains(expected, gemini.LastText);
        Assert.Equal("Шарт", Assert.Single(lessons).Title);
    }

    [Fact]
    public async Task Tasks_AreAskedInTheLanguageOfTheLecture()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "text", prompt = "Чӣ чоп мешавад?", setup = "", solution = "20", hint = "Ба age нигоҳ кун." } }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddCSharpLectureAsync(), Count = 1, Kind = "auto" });

        Assert.Contains(KeepLanguage, gemini.LastRequest);
        Assert.Equal("text", Assert.Single(tasks).Kind);
    }

    [Theory]
    [InlineData("csharp", "csharp", "in C#:")]
    [InlineData("rust", "rust", "in Rust:")]
    [InlineData("cobol", "python", "in Python 3:")]
    public async Task ProgrammingTasks_AreWrittenInTheChosenLanguage(string asked, string expected, string inPrompt)
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "code", prompt = "Синнро чоп кун.", setup = "", solution = "print 20", hint = "" } }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddCSharpLectureAsync(), Count = 1, Kind = "code", CodeLanguage = asked });

        Assert.Contains(inPrompt, gemini.LastText);
        var task = Assert.Single(tasks);
        Assert.Equal(("code", expected), (task.Kind, task.CodeLanguage));
    }

    [Fact]
    public async Task PlaygroundTasks_AreAskedWithOneRightResult()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "code", prompt = "50-ро ба 100 иваз кун.", setup = "print(50)", solution = "print(100)", hint = "" } }
        }));

        await Ai(gemini).GenerateExercisesAsync(new GenerateExercisesRequest
        {
            LessonId = await AddCSharpLectureAsync(), Count = 1, Kind = "code", CodeLanguage = "python", Environment = "playground"
        });

        Assert.Contains("only one result is right", gemini.LastText);
        Assert.DoesNotContain("one possible variant", gemini.LastText);
    }

    [Fact]
    public async Task AutoTasks_AreCodeInTheLanguageOfTheLecture_WhenItCanBeRun()
    {
        var gemini = new RecordingGemini(AutoAnswer("csharp"));

        var tasks = await Ai(gemini).GenerateExercisesAsync(new GenerateExercisesRequest
        {
            LessonId = await AddCSharpLectureAsync(), Count = 1, Kind = "auto", RunnableLanguages = ["csharp", "cobol"]
        });

        Assert.Contains("csharp = C#", gemini.LastText);
        Assert.DoesNotContain("cobol", gemini.LastText);
        var task = Assert.Single(tasks);
        Assert.Equal(("code", "csharp"), (task.Kind, task.CodeLanguage));
    }

    [Fact]
    public async Task AutoTasks_InALanguageThatCannotBeRun_AreRefused()
    {
        var gemini = new RecordingGemini(AutoAnswer("csharp"));
        var request = new GenerateExercisesRequest { LessonId = await AddCSharpLectureAsync(), Count = 1, Kind = "auto" };

        await Assert.ThrowsAsync<DomainException>(() => Ai(gemini).GenerateExercisesAsync(request));

        Assert.DoesNotContain("csharp = C#", gemini.LastText);
    }

    private static string AutoAnswer(string language) => JsonSerializer.Serialize(new
    {
        exercises = new[] { new { kind = "code", codeLanguage = language, prompt = "Синнро чоп кун.", setup = "", solution = "Console.WriteLine(20);", hint = "" } }
    });
}
