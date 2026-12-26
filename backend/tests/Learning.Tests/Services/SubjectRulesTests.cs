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

/// <summary>Programming, the clusters and languages each make their lessons and tasks in their own way.</summary>
public class SubjectRulesTests : IDisposable
{
    private const string ExamRule = "entrance exam";
    private const string LanguageRule = "course of a foreign language";
    private readonly TestDatabase _database = new();
    private readonly LessonCourseService _courses;
    private readonly Actor _admin;

    public SubjectRulesTests()
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = "admin" };
        _database.Db.Users.Add(user);
        _database.Db.SaveChanges();
        _admin = new Actor(user.Id, Roles.Admin, "admin@example.com", null);
        _courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
    }

    public void Dispose() => _database.Dispose();

    private async Task<LessonCourseDetailDto> AddCourseAsync(string category)
    {
        var course = await _courses.CreateCourseAsync(new SaveLessonCourseRequest { Title = "Course", Category = category }, _admin);
        return await _courses.AddSectionAsync(course.Id, new SaveCourseSectionRequest { Title = "Topic" }, _admin);
    }

    private async Task<Guid> AddLessonAsync(string category)
    {
        var sectionId = (await AddCourseAsync(category)).Sections.Single(s => s.Title == "Topic").Id;
        var course = await _courses.AddLessonAsync(sectionId, new SaveCourseLessonRequest { Title = "One", Content = "The text of the lesson." }, _admin);
        return course.Sections.Single(s => s.Id == sectionId).Lessons.Single().Id;
    }

    private Task<LessonCourseDetailDto> SaveAsync(Guid lessonId, params SaveLessonExercise[] exercises) =>
        _courses.SetExercisesAsync(lessonId, new SaveLessonExercisesRequest { Exercises = [.. exercises] }, _admin);

    private GeminiAiService Ai(RecordingGemini gemini) =>
        new(new HttpClient(gemini) { BaseAddress = new Uri("https://gemini.test/") }, _courses,
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Ai:ApiKey"] = "test" }).Build(),
            NullLogger<GeminiAiService>.Instance);

    [Theory]
    [InlineData("cluster1", "text", ExamRule)]
    [InlineData("languages", "code", LanguageRule)]
    public async Task OtherSubjects_GetOnlyQuestions_WhateverIsAsked(string category, string kind, string rule)
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "sql", codeLanguage = "postgresql", prompt = "2 + 2?", setup = "", solution = "4", hint = "" } }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync(category), Count = 1, Kind = kind });

        Assert.Equal("text", Assert.Single(tasks).Kind);
        Assert.Contains(rule, gemini.LastText);
        Assert.DoesNotContain("SELECT", gemini.LastText);
    }

    private static RecordingGemini Test(string answers, string solution) => new(JsonSerializer.Serialize(new
    {
        exercises = new[] { new { kind = "sql", codeLanguage = "none", prompt = "2 + 2?", setup = answers, solution, hint = "" } }
    }));

    [Theory]
    [InlineData("choice", "4\n5\n6\n8", "4")]
    [InlineData("choice", "A) 5\nB) 4\nC) 6\nD) 8", "B) 4")]
    public async Task Clusters_GetATest_WithFourAnswers(string kind, string answers, string solution)
    {
        var gemini = Test(answers, solution);

        var task = Assert.Single(await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync("cluster1"), Count = 1, Kind = kind }));

        Assert.Equal("choice", task.Kind);
        Assert.Equal("4", task.Solution);
        Assert.Equal(["4", "5", "6", "8"], task.Setup.Split('\n').Order());
        Assert.Contains(ExamRule, gemini.LastText);
        Assert.DoesNotContain("SELECT", gemini.LastText);
    }

    [Theory]
    [InlineData("5\n6\n7\n8", "4")]
    [InlineData("4\n5\n6", "4")]
    [InlineData("4\n4\n5\n6", "4")]
    public async Task ATestQuestion_WithoutOneRightAnswerOfFour_IsRefused(string answers, string solution)
    {
        var lessonId = await AddLessonAsync("cluster1");
        var question = new SaveLessonExercise { Kind = "choice", Prompt = "2 + 2?", Setup = answers, Solution = solution };

        await Assert.ThrowsAsync<DomainException>(() => Ai(Test(answers, solution)).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = lessonId, Count = 1, Kind = "choice" }));
        var error = await Assert.ThrowsAsync<ValidationException>(() => SaveAsync(lessonId, question));

        Assert.Equal("choice_answers", error.Code);
    }

    [Fact]
    public async Task Test_IsSaved_ButNotTogetherWithCode()
    {
        var lessonId = await AddLessonAsync("cluster1");
        var question = new SaveLessonExercise { Kind = "choice", Prompt = "2 + 2?", Setup = " 4 \n5\n\n6\n8", Solution = "4" };
        var code = new SaveLessonExercise { Kind = "code", CodeLanguage = "python", Prompt = "Print 4", Solution = "print(4)" };

        var saved = (await SaveAsync(lessonId, question)).Sections.SelectMany(s => s.Lessons).Single().Exercises.Single();
        var error = await Assert.ThrowsAsync<ValidationException>(() => SaveAsync(lessonId, question, code));

        Assert.Equal("choice", saved.Kind);
        Assert.Equal("4\n5\n6\n8", saved.Setup);
        Assert.Equal("kinds_mixed", error.Code);
    }

    [Fact]
    public async Task Languages_GetCards_ThenSentences_ThenQuestions()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[]
            {
                new { kind = "word", codeLanguage = "de", prompt = "der Apfel", setup = "x", solution = "себ", hint = "Der Apfel ist rot." },
                new { kind = "sentence", codeLanguage = "de", prompt = "Ман себ мехӯрам.", setup = "Apfel\ntrinke\ntrinke.", solution = "Ich esse einen Apfel.", hint = "" },
                new { kind = "sentence", codeLanguage = "de", prompt = "Себ", setup = "", solution = "Apfel", hint = "" },
                new { kind = "text", codeLanguage = "de", prompt = "Ich ___ einen Apfel.", setup = "", solution = "esse", hint = "" }
            }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync("languages"), Count = 4, Kind = "auto" });

        Assert.Equal(["word", "sentence", "text"], tasks.Select(t => t.Kind));
        Assert.Equal(["de", "de", ""], tasks.Select(t => t.CodeLanguage));
        Assert.Equal(["", "trinke", ""], tasks.Select(t => t.Setup));
        Assert.Contains("task 1 of 4: easy, kind \"word\"", gemini.LastText);
        Assert.DoesNotContain("SELECT", gemini.LastText);
    }

    [Fact]
    public async Task Clusters_GetATestAndQuestions_WithoutCards()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[]
            {
                new { kind = "word", codeLanguage = "ru", prompt = "Масса", setup = "", solution = "Мера инертности тела", hint = "" },
                new { kind = "choice", codeLanguage = "ru", prompt = "2 + 2?", setup = "4\n5\n6\n8", solution = "4", hint = "" },
                new { kind = "text", codeLanguage = "ru", prompt = "3 + 3?", setup = "", solution = "6", hint = "" }
            }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync("cluster1"), Count = 5, Kind = "auto" });

        Assert.DoesNotContain("word", tasks.Select(t => t.Kind));
        Assert.All(tasks, t => Assert.Equal("", t.CodeLanguage));
        Assert.Contains("task 1 of 5: easy, kind \"choice\"", gemini.LastText);
        Assert.DoesNotContain("kind \"word\"", gemini.LastText, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("task 3 of 5: medium, kind \"choice\"", gemini.LastText);
        Assert.DoesNotContain("kind \"sentence\"\n", gemini.LastText);
    }

    [Fact]
    public async Task CardsSentencesAndTests_AreSavedTogether_ButNotWithCode()
    {
        var lessonId = await AddLessonAsync("languages");
        var word = new SaveLessonExercise { Kind = "word", CodeLanguage = "de", Prompt = "der Apfel", Solution = "себ" };
        var sentence = new SaveLessonExercise { Kind = "sentence", CodeLanguage = "xx", Prompt = "Ман себ мехӯрам.", Solution = "I eat an apple." };
        var test = new SaveLessonExercise { Kind = "choice", Prompt = "2 + 2?", Setup = "4\n5\n6\n8", Solution = "4" };

        var code = new SaveLessonExercise { Kind = "code", CodeLanguage = "python", Prompt = "Print 4", Solution = "print(4)" };

        var saved = (await SaveAsync(lessonId, word, sentence, test)).Sections.SelectMany(s => s.Lessons).Single().Exercises;
        var mixed = await Assert.ThrowsAsync<ValidationException>(() => SaveAsync(lessonId, word, code));
        var tooShort = await Assert.ThrowsAsync<ValidationException>(() => SaveAsync(lessonId, sentence with { Solution = "Apple!" }));

        Assert.Equal(["word:de", "sentence:en", "choice:"], saved.Select(e => $"{e.Kind}:{e.CodeLanguage}"));
        Assert.Equal("kinds_mixed", mixed.Code);
        Assert.Equal("sentence_short", tooShort.Code);
    }

    [Fact]
    public async Task Clusters_RefuseCards_AndKeepSentencesWithoutAVoice()
    {
        var lessonId = await AddLessonAsync("cluster1");
        var card = new SaveLessonExercise { Kind = "word", CodeLanguage = "tg", Prompt = "Фоиз", Solution = "Садяк" };
        var sentence = new SaveLessonExercise { Kind = "sentence", CodeLanguage = "tg", Prompt = "Фоиз чист?", Solution = "Фоиз садяки адад аст" };

        var error = await Assert.ThrowsAsync<ValidationException>(() => SaveAsync(lessonId, card));
        var saved = (await SaveAsync(lessonId, sentence)).Sections.SelectMany(s => s.Lessons).Single().Exercises;

        Assert.Equal("cards_only_languages", error.Code);
        Assert.Equal("sentence:", Assert.Single(saved.Select(e => $"{e.Kind}:{e.CodeLanguage}")));
    }

    [Fact]
    public async Task Programming_KeepsItsCodeTasks()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "code", codeLanguage = "python", prompt = "Print 4", setup = "", solution = "print(4)", hint = "" } }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync("programming"), Count = 1, Kind = "code", CodeLanguage = "python" });

        Assert.Equal("code", Assert.Single(tasks).Kind);
        Assert.DoesNotContain(ExamRule, gemini.LastText);
        Assert.DoesNotContain(LanguageRule, gemini.LastText);
    }

    [Theory]
    [InlineData("ru")]
    [InlineData("tg")]
    public async Task Lessons_FollowTheCategory_OfTheLecture_OrOfTheOpenCourse(string language)
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new { lessons = new[] { new { title = "One", content = "Text" } } }));

        await Ai(gemini).GenerateLessonsAsync(new GenerateLessonsRequest { SourceLessonId = await AddLessonAsync("cluster2"), Count = 1, Language = language });
        Assert.Contains(ExamRule, gemini.LastText);

        await Ai(gemini).GenerateLessonsAsync(new GenerateLessonsRequest { SourceText = "Present Simple", Category = "languages", Count = 1, Language = language });
        // A topic alone has no facts in it, so the model must not be told to keep to the material.
        Assert.DoesNotContain("do not invent facts", gemini.LastText);
        Assert.DoesNotContain("не выдумывай", gemini.LastText);
        Assert.Contains(LanguageRule, gemini.LastText);
    }

    [Fact]
    public async Task ALessonInParts_GetsItsHeadingsAndLists()
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            lessons = new[]
            {
                new
                {
                    title = "Дар мағоза",
                    parts = new object[]
                    {
                        new { heading = "## Калимаҳо", text = "", items = new[] { "- хлеб — нон", "молоко — шир" }, numbered = false },
                        new { heading = "Мисол", text = "Дар мағоза:", items = new[] { "1. Салом диҳед", "Нонро пурсед" }, numbered = true },
                        new { heading = "Холӣ", text = " ", items = Array.Empty<string>(), numbered = false }
                    }
                }
            }
        }));

        var lessons = await Ai(gemini).GenerateLessonsAsync(new GenerateLessonsRequest { SourceText = "Дар мағоза", Category = "languages", Count = 1, Language = "tg" });

        Assert.Equal("## Калимаҳо\n- хлеб — нон\n- молоко — шир\n\n## Мисол\nДар мағоза:\n1. Салом диҳед\n2. Нонро пурсед", Assert.Single(lessons).Content);
    }

    [Theory]
    [InlineData("Я хочу купить воду.", "")]
    [InlineData("«Мехоҳам» — «хочу».", "«Мехоҳам» — «хочу».")]
    public async Task AHint_ThatIsTheAnswer_IsLeftOut(string hint, string expected)
    {
        var gemini = new RecordingGemini(JsonSerializer.Serialize(new
        {
            exercises = new[] { new { kind = "text", codeLanguage = "", prompt = "Тарҷума кунед", setup = "", solution = "Хочу купить воду\nя хочу купить воду", hint } }
        }));

        var tasks = await Ai(gemini).GenerateExercisesAsync(
            new GenerateExercisesRequest { LessonId = await AddLessonAsync("languages"), Kind = "text", Count = 1 });

        Assert.Equal(expected, Assert.Single(tasks).Hint);
    }

    [Fact]
    public async Task AiPracticeSection_IsOnlyForProgramming()
    {
        var programming = await AddCourseAsync("programming");
        var cluster = await AddCourseAsync("cluster1");
        var request = new SaveCourseSectionRequest { Title = "AI", IsAiPractice = true };

        var updated = await _courses.AddSectionAsync(programming.Id, request, _admin);
        var add = await Assert.ThrowsAsync<ValidationException>(() => _courses.AddSectionAsync(cluster.Id, request, _admin));
        var change = await Assert.ThrowsAsync<ValidationException>(() => _courses.UpdateSectionAsync(cluster.Sections[0].Id, request, _admin));

        Assert.Contains(updated.Sections, s => s.Title == "AI" && s.IsAiPractice);
        Assert.Equal("ai_practice_only_programming", add.Code);
        Assert.Equal("ai_practice_only_programming", change.Code);
    }
}
