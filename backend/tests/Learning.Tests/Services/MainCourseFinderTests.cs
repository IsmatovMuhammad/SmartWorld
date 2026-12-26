using Microsoft.Extensions.Configuration;
using Learning.Domain.Entities;
using Learning.Infrastructure.Services;
using Learning.Tests.TestData;

namespace Learning.Tests.Services;

/// <summary>The course shown on the student's home page: the one they study the most.</summary>
public class MainCourseFinderTests : IDisposable
{
    private readonly TestDatabase _database = new();
    private readonly MainCourseFinder _finder;

    public MainCourseFinderTests()
    {
        var courses = new LessonCourseService(_database.Db, new ConfigurationBuilder().Build());
        _finder = new MainCourseFinder(_database.Db, courses);
    }

    public void Dispose() => _database.Dispose();

    private Task<Student> AddStudentAsync() => _database.AddStudentAsync("+992 90 111 22 33");

    /// <summary>A course with some lessons, of which the student finished one on each of the given days ago.</summary>
    private Task<Guid> AddCourseAsync(Student student, int lessons, params int[] finishedDaysAgo) =>
        AddCourseAsync(student, lessons, joined: finishedDaysAgo.Length > 0, finishedDaysAgo);

    private async Task<Guid> AddCourseAsync(Student student, int lessons, bool joined, int[] finishedDaysAgo)
    {
        var course = new LessonCourse { Title = "Course", IsPublished = true };
        var section = new CourseSection { Course = course, Title = "Lessons", OrderIndex = 1 };
        for (var i = 0; i < lessons; i++)
            course.Lessons.Add(new CourseLesson { Course = course, Section = section, Title = $"Lesson {i}", OrderIndex = i + 1 });
        _database.Db.Add(course);
        _database.Db.AddRange(course.Lessons.Zip(finishedDaysAgo, (lesson, days) =>
            new CourseLessonCompletion { StudentId = student.Id, Lesson = lesson, CompletedAt = DateTime.UtcNow.AddDays(-days) }));
        // Joined long ago, so only the lessons decide.
        if (joined) _database.Db.Add(new LessonCourseEnrollment { StudentId = student.Id, Course = course, EnrolledAt = DateTime.UtcNow.AddDays(-200) });
        await _database.Db.SaveChangesAsync();
        return course.Id;
    }

    private async Task AddEnglishAsync(Student student, int daysAgo)
    {
        _database.Db.Add(new PathLevelCompletion { StudentId = student.Id, LevelId = 1, CompletedAt = DateTime.UtcNow.AddDays(-daysAgo) });
        await _database.Db.SaveChangesAsync();
    }

    [Fact]
    public async Task CourseWithTheMostRecentLessons_Wins()
    {
        var student = await AddStudentAsync();
        await AddCourseAsync(student, 5, 1);
        var most = await AddCourseAsync(student, 5, 5, 4);
        await AddEnglishAsync(student, 0);

        Assert.Equal(most, await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }

    [Fact]
    public async Task OnlyTheFreeLessonTried_IsNotTheMainCourse()
    {
        var student = await AddStudentAsync();
        await AddCourseAsync(student, 5, joined: false, [0]);

        Assert.Null(await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }

    [Fact]
    public async Task OldLessons_DoNotCount()
    {
        var student = await AddStudentAsync();
        await AddCourseAsync(student, 5, 90, 91, 92);
        var now = await AddCourseAsync(student, 5, 2);

        Assert.Equal(now, await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }

    [Fact]
    public async Task EqualCount_NewestActivityDecides()
    {
        var student = await AddStudentAsync();
        var course = await AddCourseAsync(student, 5, 1);
        await AddEnglishAsync(student, 3);

        Assert.Equal(course, await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }

    [Fact]
    public async Task FinishedCourse_GivesWayToAnother()
    {
        var student = await AddStudentAsync();
        await AddCourseAsync(student, 2, 1, 1);
        var open = await AddCourseAsync(student, 5, 3);

        Assert.Equal(open, await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }

    [Fact]
    public async Task NoLessonsYet_JoinedCourseIsShown()
    {
        var student = await AddStudentAsync();
        var course = await AddCourseAsync(student, 3);
        Assert.Null(await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));

        _database.Db.Add(new LessonCourseEnrollment { StudentId = student.Id, CourseId = course });
        await _database.Db.SaveChangesAsync();

        Assert.Equal(course, await _finder.FindAsync(student.UserId, student.Id, englishFinished: false));
    }
}
