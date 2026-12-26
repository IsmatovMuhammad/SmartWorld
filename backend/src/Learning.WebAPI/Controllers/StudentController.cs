using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Dashboard;
using Learning.Application.DTOs.Learning;
using Learning.Application.DTOs.Management;
using Learning.Application.DTOs.Practice;
using Learning.Application.DTOs.Records;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Student only. Every endpoint is scoped to the calling student's own data.</summary>
[Route("api/student")]
[Authorize(Roles = Roles.Student)]
public class StudentController : ApiControllerBase
{
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IPaymentService _payments;
    private readonly ILearningPathService _path;
    private readonly IPracticeService _practice;
    private readonly IAiUsageService _aiUsage;

    public StudentController(IStudentLearningService learning, IDashboardService dashboard, IPaymentService payments, ILearningPathService path,
        IPracticeService practice, IAiUsageService aiUsage)
    {
        _aiUsage = aiUsage;
        _practice = practice;
        _path = path;
        _payments = payments;
        _learning = learning;
        _dashboard = dashboard;
    }

    [HttpGet("activity")]
    public async Task<ActionResult<ApiResponse<StudentActivityDto>>> Activity([FromQuery] string? period, CancellationToken ct) =>
        OkData(await _dashboard.GetStudentActivityAsync(CurrentUserId, period, ct));

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<StudentDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkData(await _dashboard.GetStudentDashboardAsync(CurrentUserId, ct));

    [HttpGet("progress")]
    public async Task<ActionResult<ApiResponse<StudentProgressDto>>> Progress(CancellationToken ct) =>
        OkData(await _learning.GetMyProgressAsync(CurrentUserId, ct));

    [HttpGet("path")]
    public async Task<ActionResult<ApiResponse<LearningPathDto>>> LearningPath(CancellationToken ct) =>
        OkData(await _path.GetPathAsync(CurrentUserId, ct));

    [HttpGet("path/levels/{id:int}")]
    public async Task<ActionResult<ApiResponse<PathLevelDto>>> PathLevel(int id, CancellationToken ct) =>
        OkData(await _path.GetLevelAsync(CurrentUserId, id, ct));

    [HttpPost("path/levels/{id:int}/complete")]
    public async Task<ActionResult<ApiResponse<PathLevelResultDto>>> CompletePathLevel(int id, [FromBody] CompletePathLevelRequest request, CancellationToken ct) =>
        OkData(await _path.CompleteLevelAsync(CurrentUserId, id, request, ct), "Level completed.");

    [HttpGet("payments")]
    public async Task<ActionResult<ApiResponse<List<PaymentRecordDto>>>> Payments(CancellationToken ct) =>
        OkData(await _payments.GetMyInvoicesAsync(CurrentUserId, ct));

    [HttpGet("balance")]
    public async Task<ActionResult<ApiResponse<StudentBalanceDto>>> Balance(CancellationToken ct) =>
        OkData(await _payments.GetMyBalanceAsync(CurrentUserId, ct));

    // ---------- Words & Leo ----------

    [HttpGet("words")]
    public async Task<ActionResult<ApiResponse<WordsProgressDto>>> Words(CancellationToken ct) =>
        OkData(await _practice.GetWordsAsync(CurrentUserId, ct));

    [HttpPost("words/answer")]
    public async Task<ActionResult<ApiResponse<WordsProgressDto>>> AnswerWord([FromBody] AnswerWordRequest request, CancellationToken ct) =>
        OkData(await _practice.AnswerWordAsync(CurrentUserId, request, ct));

    [HttpPost("words/import")]
    public async Task<ActionResult<ApiResponse<WordsProgressDto>>> ImportWords([FromBody] WordsProgressDto request, CancellationToken ct) =>
        OkData(await _practice.ImportWordsAsync(CurrentUserId, request, ct));

    [HttpGet("leo/messages")]
    public async Task<ActionResult<ApiResponse<List<LeoChatMessageDto>>>> LeoMessages(CancellationToken ct) =>
        OkData(await _practice.GetLeoChatAsync(CurrentUserId, ct));

    [HttpPost("leo/messages")]
    public async Task<ActionResult<ApiResponse<List<LeoChatMessageDto>>>> AppendLeoMessages([FromBody] AppendLeoMessagesRequest request, CancellationToken ct)
    {
        await _aiUsage.UseAsync(CurrentUserId, ct);
        try
        {
            return OkData(await _practice.AppendLeoChatAsync(CurrentUserId, request, ct));
        }
        catch
        {
            await _aiUsage.ReturnAsync(CurrentUserId, CancellationToken.None);
            throw;
        }
    }

    [HttpDelete("leo/messages")]
    public async Task<ActionResult<ApiResponse<object>>> ClearLeoMessages(CancellationToken ct)
    {
        await _practice.ClearLeoChatAsync(CurrentUserId, ct);
        return Deleted("Conversation cleared.");
    }
}
