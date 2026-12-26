using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>Shows a course to students or hides it again.</summary>
public interface ICoursePublishService
{
    /// <summary>
    /// Published: every student sees the course. Hidden: only admins and the students who have already joined.
    /// Throws Conflict (course_empty) when a course without a lesson and without a course inside is published.
    /// </summary>
    Task<CoursePublishedDto> SetPublishedAsync(Guid courseId, bool isPublished, Actor actor, CancellationToken ct = default);
}
