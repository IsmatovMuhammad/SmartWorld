using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Student: top up the balance with Alif and see what happened to the earlier requests.</summary>
[Route("api/student/top-ups")]
[Authorize(Roles = Roles.Student)]
public class StudentTopUpsController : ApiControllerBase
{
    private readonly ITopUpService _topUps;

    public StudentTopUpsController(ITopUpService topUps) => _topUps = topUps;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<TopUpPageDto>>> Get(CancellationToken ct) =>
        OkData(await _topUps.GetMineAsync(CurrentUserId, ct));

    [HttpPost]
    public async Task<ActionResult<ApiResponse<TopUpPageDto>>> Create([FromBody] CreateTopUpRequest request, CancellationToken ct) =>
        CreatedData(await _topUps.CreateAsync(CurrentUserId, request, ct), "Request sent.");
}
