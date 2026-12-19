using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.Interfaces;

namespace SmartWorld.WebAPI.Controllers;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected Guid CurrentUserId
    {
        get
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub")
                ?? throw new UnauthorizedAccessException("User identity claim is missing.");
            return Guid.Parse(claim);
        }
    }

    protected Actor CurrentActor => new(
        CurrentUserId,
        User.FindFirstValue(ClaimTypes.Role) ?? string.Empty,
        User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email"),
        HttpContext.Connection.RemoteIpAddress?.ToString());

    protected ActionResult<ApiResponse<T>> OkData<T>(T data, string message = "Success") =>
        Ok(ApiResponse<T>.Ok(data, message));

    protected ActionResult<ApiResponse<T>> CreatedData<T>(T data, string message = "Created successfully") =>
        StatusCode(StatusCodes.Status201Created, ApiResponse<T>.Created(data, message));

    protected ActionResult<ApiResponse<object>> Deleted(string message = "Deleted successfully") =>
        Ok(ApiResponse<object>.Ok(new { deleted = true }, message));
}
