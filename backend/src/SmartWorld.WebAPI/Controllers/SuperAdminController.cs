using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Dashboard;
using SmartWorld.Application.DTOs.Management;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;

namespace SmartWorld.WebAPI.Controllers;

/// <summary>SuperAdmin only: manage Admin accounts and view institution-wide data.</summary>
[Route("api/superadmin")]
[Authorize(Roles = Roles.SuperAdmin)]
public class SuperAdminController : ApiControllerBase
{
    private readonly IUserManagementService _users;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;

    public SuperAdminController(IUserManagementService users, IDashboardService dashboard, IRecordsService records)
    {
        _users = users;
        _dashboard = dashboard;
        _records = records;
    }

    [HttpGet("overview")]
    public async Task<ActionResult<ApiResponse<SuperAdminOverviewDto>>> Overview(CancellationToken ct) =>
        OkData(await _dashboard.GetSuperAdminOverviewAsync(ct));

    [HttpGet("finance")]
    public async Task<ActionResult<ApiResponse<FinanceSummaryDto>>> Finance(CancellationToken ct) =>
        OkData(await _dashboard.GetFinanceSummaryAsync(ct));

    [HttpGet("admins")]
    public async Task<ActionResult<ApiResponse<List<ManagedUserDto>>>> GetAdmins(CancellationToken ct) =>
        OkData(await _users.GetAdminsAsync(ct));

    [HttpPost("admins")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> CreateAdmin([FromBody] CreateUserRequest request, CancellationToken ct) =>
        CreatedData(await _users.CreateAdminAsync(request, CurrentActor, ct), "Admin created.");

    [HttpPut("admins/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> UpdateAdmin(Guid id, [FromBody] UpdateUserRequest request, CancellationToken ct) =>
        OkData(await _users.UpdateAdminAsync(id, request, CurrentActor, ct), "Admin updated.");

    [HttpDelete("admins/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteAdmin(Guid id, CancellationToken ct)
    {
        await _users.DeleteAdminAsync(id, CurrentActor, ct);
        return Deleted("Admin deleted.");
    }

    [HttpGet("users")]
    public async Task<ActionResult<ApiResponse<List<SystemUserDto>>>> Users(CancellationToken ct) =>
        OkData(await _users.GetAllUsersAsync(ct));

    [HttpGet("audit-logs")]
    public async Task<ActionResult<ApiResponse<List<AuditLogRecordDto>>>> AuditLogs(CancellationToken ct) =>
        OkData(await _records.GetAuditLogsAsync(ct));

    [HttpPut("settings/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SystemSettingRecordDto>>> UpdateSetting(Guid id, [FromBody] UpdateSettingRequest request, CancellationToken ct) =>
        OkData(await _records.UpdateSettingAsync(id, request.Value, CurrentActor, ct), "Setting updated.");

    [HttpGet("settings")]
    public async Task<ActionResult<ApiResponse<List<SystemSettingRecordDto>>>> Settings(CancellationToken ct) =>
        OkData(await _records.GetSettingsAsync(ct));

    [HttpGet("coins")]
    public async Task<ActionResult<ApiResponse<List<StudentCoinsDto>>>> StudentCoins([FromQuery] string? q, [FromQuery] string? field, CancellationToken ct) =>
        OkData(await _records.SearchStudentCoinsAsync(q, field, ct));

    [HttpPost("coins/{studentId:guid}/reset")]
    public async Task<ActionResult<ApiResponse<StudentCoinsDto>>> ResetCoins(Guid studentId, CancellationToken ct) =>
        OkData(await _records.ResetStudentCoinsAsync(studentId, CurrentActor, ct), "Coins reset.");
}

/// <summary>Branches: SuperAdmin manages them, Admin can view them.</summary>
[Route("api/branches")]
[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin)]
public class BranchesController : ApiControllerBase
{
    private readonly IBranchService _branches;

    public BranchesController(IBranchService branches) => _branches = branches;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<BranchDto>>>> GetAll(CancellationToken ct) =>
        OkData(await _branches.GetAllAsync(ct));

    [HttpPost]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<ActionResult<ApiResponse<BranchDto>>> Create([FromBody] BranchRequest request, CancellationToken ct) =>
        CreatedData(await _branches.CreateAsync(request, CurrentActor, ct), "Branch created.");

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<ActionResult<ApiResponse<BranchDto>>> Update(Guid id, [FromBody] BranchRequest request, CancellationToken ct) =>
        OkData(await _branches.UpdateAsync(id, request, CurrentActor, ct), "Branch updated.");

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<ActionResult<ApiResponse<object>>> Delete(Guid id, CancellationToken ct)
    {
        await _branches.DeleteAsync(id, CurrentActor, ct);
        return Deleted("Branch deleted.");
    }
}
