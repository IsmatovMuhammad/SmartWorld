using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Student: the courses inside a course, with their own progress in each, and buying them all together.</summary>
[Route("api/student/lesson-courses")]
[Authorize(Roles = Roles.Student)]
public class StudentCourseIncludesController : ApiControllerBase
{
    private readonly ICourseIncludeService _includes;
    private readonly ICourseBundleService _bundles;

    public StudentCourseIncludesController(ICourseIncludeService includes, ICourseBundleService bundles)
    {
        _includes = includes;
        _bundles = bundles;
    }

    [HttpGet("{id:guid}/includes")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Get(Guid id, CancellationToken ct) =>
        OkData(await _includes.GetForStudentAsync(CurrentUserId, id, ct));

    /// <summary>Buys this course and all the courses inside it for the lower price.</summary>
    [HttpPost("{id:guid}/bundle")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> BuyBundle(Guid id, [FromBody] EnrollCourseRequest request, CancellationToken ct) =>
        OkData(await _bundles.BuyAsync(CurrentUserId, id, request.Price, ct), "Enrolled.");
}
