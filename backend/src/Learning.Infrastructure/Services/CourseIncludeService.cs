using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class CourseIncludeService : ICourseIncludeService
{
    private const int MaxTitleLength = 120;

    private readonly AppDbContext _db;
    private readonly ILessonCourseService _courses;

    public CourseIncludeService(AppDbContext db, ILessonCourseService courses)
    {
        _db = db;
        _courses = courses;
    }

    public async Task<List<IncludedCourseDto>> GetAsync(Guid courseId, CancellationToken ct = default)
    {
        await EnsureCourseExistsAsync(courseId, ct);
        return await ToListAsync(courseId, await _courses.GetCoursesAsync(ct), ct);
    }

    public async Task<List<IncludedCourseDto>> GetForStudentAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        await EnsureCourseExistsAsync(courseId, ct);
        return await ToListAsync(courseId, await _courses.GetStudentCoursesAsync(userId, ct), ct);
    }

    public async Task<List<IncludedCourseDto>> AddAsync(Guid courseId, AddCourseIncludeRequest request, Actor actor, CancellationToken ct = default)
    {
        await EnsureCourseExistsAsync(courseId, ct);
        await EnsureCourseExistsAsync(request.CourseId, ct);

        var links = await _db.CourseIncludes.AsNoTracking().ToListAsync(ct);
        var inside = links.Where(i => i.ParentCourseId == courseId).ToList();
        if (inside.Any(i => i.ChildCourseId == request.CourseId))
            throw new ConflictException("This course is already inside.", "course_already_included");
        if (IsInside(links, outer: request.CourseId, inner: courseId))
            throw ValidationException.Field("CourseId", "course_include_loop", "A course cannot be inside itself.");

        var include = new CourseInclude
        {
            ParentCourseId = courseId,
            ChildCourseId = request.CourseId,
            Title = CleanTitle(request.Title),
            OrderIndex = inside.Count == 0 ? 1 : inside.Max(i => i.OrderIndex) + 1
        };
        _db.Add(include);
        Audit(_db, actor, "Create", "CourseInclude", include.Id, new { include.ParentCourseId, include.ChildCourseId, include.Title });
        await _db.SaveChangesAsync(ct);
        return await GetAsync(courseId, ct);
    }

    public async Task<List<IncludedCourseDto>> RenameAsync(Guid includeId, RenameCourseIncludeRequest request, Actor actor, CancellationToken ct = default)
    {
        var include = await FindAsync(includeId, ct);
        include.Title = CleanTitle(request.Title);
        Audit(_db, actor, "Update", "CourseInclude", include.Id, new { include.Title });
        await _db.SaveChangesAsync(ct);
        return await GetAsync(include.ParentCourseId, ct);
    }

    public async Task<List<IncludedCourseDto>> ReorderAsync(Guid courseId, ReorderRequest request, Actor actor, CancellationToken ct = default)
    {
        await EnsureCourseExistsAsync(courseId, ct);
        var links = await _db.CourseIncludes.Where(i => i.ParentCourseId == courseId).OrderBy(i => i.OrderIndex).ToListAsync(ct);
        var arranged = ItemOrder.Arrange(links, request.Ids, i => i.Id);
        for (var i = 0; i < arranged.Count; i++) arranged[i].OrderIndex = i + 1;
        Audit(_db, actor, "Reorder", "CourseInclude", courseId, new { request.Ids });
        await _db.SaveChangesAsync(ct);
        return await GetAsync(courseId, ct);
    }

    public async Task<List<IncludedCourseDto>> RemoveAsync(Guid includeId, Actor actor, CancellationToken ct = default)
    {
        var include = await FindAsync(includeId, ct);
        _db.Remove(include);
        Audit(_db, actor, "Delete", "CourseInclude", include.Id, new { include.ParentCourseId, include.ChildCourseId });
        await _db.SaveChangesAsync(ct);
        return await GetAsync(include.ParentCourseId, ct);
    }

    // ---------------- Helpers ----------------

    /// <summary>Joins the links of one course with the ready course cards. A deleted course has no card, so it is left out.</summary>
    private async Task<List<IncludedCourseDto>> ToListAsync(Guid courseId, List<LessonCourseDto> cards, CancellationToken ct)
    {
        var links = await _db.CourseIncludes.AsNoTracking()
            .Where(i => i.ParentCourseId == courseId)
            .OrderBy(i => i.OrderIndex)
            .ToListAsync(ct);
        return links
            .Join(cards, link => link.ChildCourseId, card => card.Id, (link, card) => new IncludedCourseDto
            {
                Id = link.Id,
                Title = link.Title ?? card.Title,
                Course = card
            })
            .ToList();
    }

    /// <summary>True when <paramref name="inner"/> is the outer course itself or is somewhere inside it, at any depth.</summary>
    private static bool IsInside(List<CourseInclude> links, Guid outer, Guid inner)
    {
        var seen = new HashSet<Guid>();
        var toCheck = new Queue<Guid>([outer]);
        while (toCheck.TryDequeue(out var current))
        {
            if (current == inner) return true;
            if (!seen.Add(current)) continue;
            foreach (var link in links.Where(l => l.ParentCourseId == current)) toCheck.Enqueue(link.ChildCourseId);
        }
        return false;
    }

    private static string? CleanTitle(string? title) =>
        string.IsNullOrWhiteSpace(title) ? null : Required(title, "Title", MaxTitleLength);

    private async Task<CourseInclude> FindAsync(Guid includeId, CancellationToken ct) =>
        await _db.CourseIncludes.FirstOrDefaultAsync(i => i.Id == includeId, ct)
            ?? throw new NotFoundException("CourseInclude", includeId);

    private async Task EnsureCourseExistsAsync(Guid courseId, CancellationToken ct)
    {
        if (!await _db.LessonCourses.AnyAsync(c => c.Id == courseId, ct))
            throw new NotFoundException("Course", courseId);
    }
}
