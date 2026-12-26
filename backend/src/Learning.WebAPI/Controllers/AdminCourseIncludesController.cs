using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: place courses inside another course ("SQL" and "C#" inside ".NET").</summary>
[Route("api/admin/lesson-courses")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AdminCourseIncludesController : ApiControllerBase
{
    private readonly ICourseIncludeService _includes;
    private readonly ICourseBundleService _bundles;

    public AdminCourseIncludesController(ICourseIncludeService includes, ICourseBundleService bundles)
    {
        _includes = includes;
        _bundles = bundles;
    }

    [HttpGet("{id:guid}/includes")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Get(Guid id, CancellationToken ct) =>
        OkData(await _includes.GetAsync(id, ct));

    [HttpPost("{id:guid}/includes")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Add(Guid id, [FromBody] AddCourseIncludeRequest request, CancellationToken ct) =>
        CreatedData(await _includes.AddAsync(id, request, CurrentActor, ct), "Course added.");

    [HttpPut("includes/{includeId:guid}")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Rename(Guid includeId, [FromBody] RenameCourseIncludeRequest request, CancellationToken ct) =>
        OkData(await _includes.RenameAsync(includeId, request, CurrentActor, ct), "Name saved.");

    [HttpPut("{id:guid}/includes/order")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Reorder(Guid id, [FromBody] ReorderRequest request, CancellationToken ct) =>
        OkData(await _includes.ReorderAsync(id, request, CurrentActor, ct), "Order saved.");

    [HttpDelete("includes/{includeId:guid}")]
    public async Task<ActionResult<ApiResponse<List<IncludedCourseDto>>>> Remove(Guid includeId, CancellationToken ct) =>
        OkData(await _includes.RemoveAsync(includeId, CurrentActor, ct), "Course removed.");

    /// <summary>The lower price for this course and all the courses inside it; null takes the discount away.</summary>
    [HttpPut("{id:guid}/bundle-price")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> SetBundlePrice(Guid id, [FromBody] SetBundlePriceRequest request, CancellationToken ct) =>
        OkData(await _bundles.SetPriceAsync(id, request.Price, CurrentActor, ct), "Price saved.");
}
