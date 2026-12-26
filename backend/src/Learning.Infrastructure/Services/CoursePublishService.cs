using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class CoursePublishService : ICoursePublishService
{
    private readonly AppDbContext _db;

    public CoursePublishService(AppDbContext db) => _db = db;

    public async Task<CoursePublishedDto> SetPublishedAsync(Guid courseId, bool isPublished, Actor actor, CancellationToken ct = default)
    {
        var course = await _db.LessonCourses.FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
        if (isPublished && !await HasContentAsync(courseId, ct))
            throw new ConflictException("Add a lesson before publishing the course.", "course_empty");

        course.IsPublished = isPublished;
        Audit(_db, actor, isPublished ? "Publish" : "Hide", "LessonCourse", course.Id, new { course.Title });
        await _db.SaveChangesAsync(ct);
        return new CoursePublishedDto(course.Id, course.IsPublished);
    }

    /// <summary>A course like ".NET" may have no lessons of its own, only other courses inside.</summary>
    private async Task<bool> HasContentAsync(Guid courseId, CancellationToken ct) =>
        await _db.CourseLessons.AnyAsync(l => l.CourseId == courseId, ct)
        || await _db.CourseIncludes.AnyAsync(i => i.ParentCourseId == courseId, ct);
}
