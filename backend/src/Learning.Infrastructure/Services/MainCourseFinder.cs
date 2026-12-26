using Microsoft.EntityFrameworkCore;
using Learning.Application.Interfaces;
using Learning.Infrastructure.Data;

namespace Learning.Infrastructure.Services;

/// <summary>Finds the course a student is studying the most, so the home page can continue with it.</summary>
public class MainCourseFinder
{
    /// <summary>Only the last weeks count, so the answer changes when the student moves on to another course.</summary>
    private const int RecentDays = 30;

    private readonly AppDbContext _db;
    private readonly ILessonCourseService _courses;

    public MainCourseFinder(AppDbContext db, ILessonCourseService courses)
    {
        _db = db;
        _courses = courses;
    }

    /// <summary>The course with the most lessons finished lately; the newest activity decides a tie. Null means English.</summary>
    public async Task<Guid?> FindAsync(Guid userId, Guid studentId, bool englishFinished, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-RecentDays);
        var lessons = await _db.CourseLessonCompletions.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .Select(c => new { c.Lesson.CourseId, At = c.CompletedAt })
            .ToListAsync(ct);
        var joined = await _db.LessonCourseEnrollments.AsNoTracking()
            .Where(e => e.StudentId == studentId)
            .ToDictionaryAsync(e => e.CourseId, e => e.EnrolledAt, ct);
        var english = await _db.PathLevelCompletions.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .Select(c => c.CompletedAt)
            .ToListAsync(ct);

        // A finished course has no next lesson, and one with only its free lesson tried is not the student's course yet.
        var unfinished = (await _courses.GetStudentCoursesAsync(userId, ct)).Where(c => c.IsEnrolled && c.CompletedLessons < c.LessonCount);
        var candidates = unfinished
            .Select(c => Activity(c.Id, lessons.Where(l => l.CourseId == c.Id).Select(l => l.At).ToList(), joined.GetValueOrDefault(c.Id)))
            .ToList();
        if (!englishFinished) candidates.Add(Activity(null, english, default));

        return candidates
            .Where(c => c.Last > default(DateTime))
            .OrderByDescending(c => c.Recent)
            .ThenByDescending(c => c.Last)
            .FirstOrDefault().CourseId;

        (Guid? CourseId, int Recent, DateTime Last) Activity(Guid? courseId, List<DateTime> finished, DateTime joinedAt) =>
            (courseId, finished.Count(at => at >= since), finished.Append(joinedAt).Max());
    }
}
