using System.Net;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Code;
using Learning.Application.Interfaces;
using Learning.Domain.Exceptions;

namespace Learning.WebAPI.Controllers;

/// <summary>
/// Runs practice programs in C#, Java, C++ and others. The programs are not isolated from the computer, so it works only
/// in Development and only for requests from this same computer (localhost).
/// </summary>
[Route("api/code")]
[Authorize]
public class CodeController : ApiControllerBase
{
    private readonly ICodeRunner _runner;
    private readonly IWebHostEnvironment _environment;

    public CodeController(ICodeRunner runner, IWebHostEnvironment environment)
    {
        _runner = runner;
        _environment = environment;
    }

    private bool IsAllowed =>
        _environment.IsDevelopment() && HttpContext.Connection.RemoteIpAddress is { } address && IPAddress.IsLoopback(address);

    /// <summary>The languages that can be run here; none on a public site.</summary>
    [HttpGet("languages")]
    public ActionResult<ApiResponse<List<CodeLanguageDto>>> GetLanguages() =>
        OkData(IsAllowed ? _runner.GetLanguages() : []);

    [HttpPost("run")]
    public async Task<ActionResult<ApiResponse<CodeRunResultDto>>> Run([FromBody] RunCodeRequest request, CancellationToken ct)
    {
        if (!IsAllowed) throw new DomainException("Programs run only on localhost.", "code_runner_off");
        return OkData(await _runner.RunAsync(request, ct));
    }
}
