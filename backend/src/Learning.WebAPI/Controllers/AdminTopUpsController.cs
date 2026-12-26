using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: check the money students sent through Alif. Every answer is the list after the change.</summary>
[Route("api/admin/top-ups")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AdminTopUpsController : ApiControllerBase
{
    private readonly ITopUpService _topUps;

    public AdminTopUpsController(ITopUpService topUps) => _topUps = topUps;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<TopUpDto>>>> GetAll(CancellationToken ct) =>
        OkData(await _topUps.GetAllAsync(ct));

    [HttpPost("{id:guid}/approve")]
    public async Task<ActionResult<ApiResponse<List<TopUpDto>>>> Approve(Guid id, [FromBody] ApproveTopUpRequest request, CancellationToken ct)
    {
        await _topUps.ApproveAsync(id, request, CurrentActor, ct);
        return OkData(await _topUps.GetAllAsync(ct), "Money added to the balance.");
    }

    [HttpPost("{id:guid}/reject")]
    public async Task<ActionResult<ApiResponse<List<TopUpDto>>>> Reject(Guid id, [FromBody] RejectTopUpRequest request, CancellationToken ct)
    {
        await _topUps.RejectAsync(id, request, CurrentActor, ct);
        return OkData(await _topUps.GetAllAsync(ct), "Request rejected.");
    }
}
