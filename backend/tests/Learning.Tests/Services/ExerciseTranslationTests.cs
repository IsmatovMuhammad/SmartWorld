using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

public class ExerciseTranslationTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public ExerciseTranslationTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    private ExerciseTranslationService Service(RecordingGemini gemini) => new(_database.Db,
        new GeminiAiService(new HttpClient(gemini) { BaseAddress = new Uri("https://gemini.test/") }, _courses,
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Ai:ApiKey"] = "test" }).Build(),
            NullLogger<GeminiAiService>.Instance),
        _courses);

    private async Task<Guid> AddLessonAsync()
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "C++" }, _admin);
        var section = (await _courses.AddSectionAsync(course.Id, new SaveCourseSectionRequest { Title = "Дарсҳо" }, _admin)).Sections.Single(s => s.Title == "Дарсҳо");
        var detail = await _courses.AddLessonAsync(section.Id, new SaveCourseLessonRequest { Title = "cout", Content = "cout" }, _admin);
        var lessonId = detail.Sections.Single(s => s.Id == section.Id).Lessons.Single().Id;
        _database.Db.CourseLessonExercises.AddRange(
            new CourseLessonExercise { LessonId = lessonId, OrderIndex = 1, Kind = "code", CodeLanguage = "cpp", Prompt = "Выведите 100.", Solution = "cout << 100;", Hint = "cout" },
            new CourseLessonExercise { LessonId = lessonId, OrderIndex = 2, Kind = "code", CodeLanguage = "cpp", Prompt = "Выведите 200.", Solution = "cout << 200;" });
        await _database.Db.SaveChangesAsync();
        return lessonId;
    }

    private static RecordingGemini Answer(params object[] tasks) => new(JsonSerializer.Serialize(new { tasks }));

    [Fact]
    public async Task Tasks_AreTranslatedOnceAndThenReadFromTheDatabase()
    {
        var lessonId = await AddLessonAsync();
        var gemini = Answer(new { number = 2, prompt = "200-ро чоп кунед.", hint = "" }, new { number = 1, prompt = "100-ро чоп кунед.", hint = "cout" });
        var silent = new RecordingGemini("not used");

        var first = await Service(gemini).GetAsync(null, lessonId, "tg");
        var second = await Service(silent).GetAsync(null, lessonId, "tg");

        Assert.Contains("Tajik", gemini.LastText);
        Assert.Equal(["100-ро чоп кунед.", "200-ро чоп кунед."], first.Select(x => x.Prompt).Order());
        Assert.Equal(first.OrderBy(x => x.Prompt), second.OrderBy(x => x.Prompt));
        Assert.Empty(silent.LastRequest);
    }

    [Fact]
    public async Task HalfTranslatedLesson_IsNotSaved()
    {
        var lessonId = await AddLessonAsync();

        await Assert.ThrowsAsync<DomainException>(() => Service(Answer(new { number = 1, prompt = "100", hint = "" })).GetAsync(null, lessonId, "tg"));

        Assert.Empty(_database.Db.ExerciseTranslations);
    }

    private async Task<Guid> AddTestLessonAsync()
    {
        var lessonId = await AddLessonAsync();
        _database.Db.CourseLessonExercises.RemoveRange(_database.Db.CourseLessonExercises);
        _database.Db.CourseLessonExercises.AddRange(
            new CourseLessonExercise { LessonId = lessonId, OrderIndex = 1, Kind = "choice", Prompt = "Нархи нав?", Setup = "30 сомонӣ\n40 сомонӣ\n50 сомонӣ\n75 сомонӣ", Solution = "40 сомонӣ" },
            new CourseLessonExercise { LessonId = lessonId, OrderIndex = 2, Kind = "text", Prompt = "Чанд сомонӣ?", Solution = "800\n800 сомонӣ" });
        await _database.Db.SaveChangesAsync();
        return lessonId;
    }

    [Fact]
    public async Task TestQuestion_GetsItsAnswersTranslatedInTheSameOrder()
    {
        var lessonId = await AddTestLessonAsync();
        var gemini = Answer(
            new { number = 1, prompt = "Новая цена?", hint = "", answers = new[] { "30 сомони", "40 сомони", "50 сомони", "75 сомони" } },
            new { number = 2, prompt = "Сколько сомони?", hint = "", answers = new[] { "800", "800 сомони" } });

        var translated = await Service(gemini).GetAsync(null, lessonId, "ru");

        Assert.Equal("30 сомони\n40 сомони\n50 сомони\n75 сомони", translated.Single(x => x.Prompt == "Новая цена?").Answers);
        Assert.Equal("800\n800 сомони", translated.Single(x => x.Prompt == "Сколько сомони?").Answers);
    }

    [Theory]
    [InlineData("ru", "сомони")]
    [InlineData("en", "somoni")]
    public async Task Money_IsWrittenAsInTheChosenLanguage(string language, string somoni)
    {
        var lessonId = await AddTestLessonAsync();
        var gemini = Answer(
            new { number = 1, prompt = "50 сомонӣ?", hint = "", answers = new[] { "30 сомонӣ", "40 сомонӣ", "50 сомонӣ", "75 сомонӣ" } },
            new { number = 2, prompt = "?", hint = "", answers = Array.Empty<string>() });

        var translated = await Service(gemini).GetAsync(null, lessonId, language);

        Assert.Equal($"30 {somoni}\n40 {somoni}\n50 {somoni}\n75 {somoni}", translated.Single(x => x.Prompt == $"50 {somoni}?").Answers);
        Assert.Equal($"800\n800 {somoni}", translated.Single(x => x.Prompt == "?").Answers);
    }

    [Fact]
    public async Task Formula_StaysAsInTheTask_WhenTheAiMixesItUp()
    {
        var lessonId = await AddTestLessonAsync();
        var question = _database.Db.CourseLessonExercises.Single(x => x.Kind == "choice");
        (question.Setup, question.Solution) = ("S = v × t\nv = S ÷ t\nt = S ÷ v\nt = S × v", "t = S ÷ v");
        await _database.Db.SaveChangesAsync();
        var gemini = Answer(
            new { number = 1, prompt = "Какая формула?", hint = "", answers = new[] { "S = v × t", "v = S ÷ t", "t = S ÷ v", "t = S × t" } },
            new { number = 2, prompt = "Сколько сомони?", hint = "", answers = new[] { "800" } });

        var translated = await Service(gemini).GetAsync(null, lessonId, "ru");

        Assert.Equal(question.Setup, translated.Single(x => x.Prompt == "Какая формула?").Answers);
    }

    [Theory]
    [InlineData("40 сомони")]
    [InlineData("45 сомони")]
    public async Task TestQuestion_WithALostOrChangedAnswer_IsNotSaved(string third)
    {
        var lessonId = await AddTestLessonAsync();
        var gemini = Answer(
            new { number = 1, prompt = "Новая цена?", hint = "", answers = new[] { "30 сомони", "40 сомони", third, "75 сомони" } },
            new { number = 2, prompt = "Сколько сомони?", hint = "", answers = new[] { "800" } });

        await Assert.ThrowsAsync<DomainException>(() => Service(gemini).GetAsync(null, lessonId, "ru"));

        Assert.Empty(_database.Db.ExerciseTranslations);
    }

    [Fact]
    public async Task UnknownLanguage_IsRefused() =>
        await Assert.ThrowsAsync<ValidationException>(() => Service(Answer()).GetAsync(null, Guid.NewGuid(), "de"));
}
