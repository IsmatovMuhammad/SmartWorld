using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: show a finished course to students, or hide it again.</summary>
[Route("api/admin/lesson-courses")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AdminCoursePublishController : ApiControllerBase
{
    private readonly ICoursePublishService _publishing;

    public AdminCoursePublishController(ICoursePublishService publishing) => _publishing = publishing;

    [HttpPut("{id:guid}/published")]
    public async Task<ActionResult<ApiResponse<CoursePublishedDto>>> SetPublished(Guid id, [FromBody] PublishCourseRequest request, CancellationToken ct) =>
        OkData(await _publishing.SetPublishedAsync(id, request.IsPublished, CurrentActor, ct), "Saved.");
}
