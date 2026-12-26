using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>
/// Courses placed inside other courses ("SQL" and "C#" inside ".NET").
/// Every change returns the new list, so the page can redraw it.
/// </summary>
public interface ICourseIncludeService
{
    Task<List<IncludedCourseDto>> GetAsync(Guid courseId, CancellationToken ct = default);
    /// <summary>The same list with the student's progress in each course.</summary>
    Task<List<IncludedCourseDto>> GetForStudentAsync(Guid userId, Guid courseId, CancellationToken ct = default);
    /// <summary>Throws Conflict when the course is already inside, and Validation when a course would end up inside itself.</summary>
    Task<List<IncludedCourseDto>> AddAsync(Guid courseId, AddCourseIncludeRequest request, Actor actor, CancellationToken ct = default);
    Task<List<IncludedCourseDto>> RenameAsync(Guid includeId, RenameCourseIncludeRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Saves the order of the courses inside; the ids are those of the links.</summary>
    Task<List<IncludedCourseDto>> ReorderAsync(Guid courseId, ReorderRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Takes the course out of the outer one. The course and its lessons stay.</summary>
    Task<List<IncludedCourseDto>> RemoveAsync(Guid includeId, Actor actor, CancellationToken ct = default);
}
