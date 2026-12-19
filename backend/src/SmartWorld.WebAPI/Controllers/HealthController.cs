using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Infrastructure.Data;

namespace SmartWorld.WebAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public HealthController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    /// <summary>
    /// Verifies SmartWorld API availability and PostgreSQL database connectivity.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<ApiResponse<object>>> Get(CancellationToken cancellationToken)
    {
        bool canConnect;
        try
        {
            canConnect = await _dbContext.Database.CanConnectAsync(cancellationToken);
        }
        catch
        {
            canConnect = false;
        }

        var payload = new
        {
            Application = "SmartWorld",
            Status = "Healthy",
            DatabaseConnected = canConnect,
            UtcTime = DateTime.UtcNow
        };

        return Ok(ApiResponse<object>.Ok(payload, "SmartWorld API is running."));
    }
}
