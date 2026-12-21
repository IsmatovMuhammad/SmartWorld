using SmartWorld.Application.DTOs.Journal;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Dashboard;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.DTOs.Management;
using SmartWorld.Application.DTOs.Practice;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;

namespace SmartWorld.WebAPI.Controllers;

/// <summary>Student only. Every endpoint is scoped to the calling student's own data.</summary>
[Route("api/student")]
[Authorize(Roles = Roles.Student)]
public class StudentController : ApiControllerBase
{
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;
    private readonly IPaymentService _payments;
    private readonly ILearningPathService _path;
    private readonly IClassroomService _classroom;
    private readonly IPracticeService _practice;
    private readonly IJournalService _journal;

    public StudentController(IStudentLearningService learning, IDashboardService dashboard, IRecordsService records, IPaymentService payments, ILearningPathService path,
        IClassroomService classroom, IPracticeService practice, IJournalService journal)
    {
        _journal = journal;
        _classroom = classroom;
        _practice = practice;
        _path = path;
        _payments = payments;
        _learning = learning;
        _dashboard = dashboard;
        _records = records;
    }

    [HttpGet("activity")]
    public async Task<ActionResult<ApiResponse<StudentActivityDto>>> Activity([FromQuery] string? period, CancellationToken ct) =>
        OkData(await _dashboard.GetStudentActivityAsync(CurrentUserId, period, ct));

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<StudentDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkData(await _dashboard.GetStudentDashboardAsync(CurrentUserId, ct));

    [HttpGet("journal")]
    public async Task<ActionResult<ApiResponse<StudentJournalDto>>> Journal(CancellationToken ct) =>
        OkData(await _journal.GetMyJournalAsync(CurrentUserId, ct));

    [HttpGet("progress")]
    public async Task<ActionResult<ApiResponse<StudentProgressDto>>> Progress(CancellationToken ct) =>
        OkData(await _learning.GetMyProgressAsync(CurrentUserId, ct));

    [HttpGet("courses")]
    public async Task<ActionResult<ApiResponse<List<StudentCourseDto>>>> Courses(CancellationToken ct) =>
        OkData(await _learning.GetMyCoursesAsync(CurrentUserId, ct));

    [HttpGet("path")]
    public async Task<ActionResult<ApiResponse<LearningPathDto>>> LearningPath(CancellationToken ct) =>
        OkData(await _path.GetPathAsync(CurrentUserId, ct));

    [HttpGet("path/levels/{id:int}")]
    public async Task<ActionResult<ApiResponse<PathLevelDto>>> PathLevel(int id, CancellationToken ct) =>
        OkData(await _path.GetLevelAsync(CurrentUserId, id, ct));

    [HttpPost("path/levels/{id:int}/complete")]
    public async Task<ActionResult<ApiResponse<PathLevelResultDto>>> CompletePathLevel(int id, [FromBody] CompletePathLevelRequest request, CancellationToken ct) =>
        OkData(await _path.CompleteLevelAsync(CurrentUserId, id, request, ct), "Level completed.");

    [HttpGet("coins")]
    public async Task<ActionResult<ApiResponse<List<CoinTransactionDto>>>> Coins(CancellationToken ct) =>
        OkData(await _learning.GetMyCoinTransactionsAsync(CurrentUserId, ct));

    [HttpGet("coins/wallet")]
    public async Task<ActionResult<ApiResponse<CoinWalletDto>>> CoinWallet(CancellationToken ct) =>
        OkData(await _payments.GetCoinWalletAsync(CurrentUserId, ct));

    [HttpGet("payments")]
    public async Task<ActionResult<ApiResponse<List<PaymentRecordDto>>>> Payments(CancellationToken ct) =>
        OkData(await _payments.GetMyInvoicesAsync(CurrentUserId, ct));

    [HttpPost("coins/convert")]
    public async Task<ActionResult<ApiResponse<CoinWalletDto>>> ConvertCoins([FromBody] ConvertCoinsRequest request, CancellationToken ct) =>
        OkData(await _payments.ConvertCoinsAsync(CurrentUserId, request, ct), "Coins converted.");

    [HttpGet("homework")]
    public async Task<ActionResult<ApiResponse<List<HomeworkRecordDto>>>> Homework(CancellationToken ct) =>
        OkData(await _records.GetHomeworkAsync(CurrentActor, ct));

    [HttpPost("homework/{id:guid}/submit")]
    public async Task<ActionResult<ApiResponse<HomeworkRecordDto>>> SubmitHomework(Guid id, [FromBody] SubmitHomeworkRequest request, CancellationToken ct) =>
        OkData(await _classroom.SubmitHomeworkAsync(id, request, CurrentActor, ct), "Homework submitted.");

    [HttpPost("homework/{id:guid}/levels/{levelId}/submit")]
    public async Task<ActionResult<ApiResponse<HomeworkRecordDto>>> SubmitHomeworkLevel(Guid id, string levelId, [FromBody] SubmitLevelRequest request, CancellationToken ct) =>
        OkData(await _classroom.SubmitLevelAsync(id, levelId, request, CurrentActor, ct), "Level submitted.");

    [HttpGet("exams")]
    public async Task<ActionResult<ApiResponse<List<ExamRecordDto>>>> Exams(CancellationToken ct) =>
        OkData(await _records.GetExamsAsync(CurrentActor, ct));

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
    public async Task<ActionResult<ApiResponse<List<LeoChatMessageDto>>>> AppendLeoMessages([FromBody] AppendLeoMessagesRequest request, CancellationToken ct) =>
        OkData(await _practice.AppendLeoChatAsync(CurrentUserId, request, ct));

    [HttpDelete("leo/messages")]
    public async Task<ActionResult<ApiResponse<object>>> ClearLeoMessages(CancellationToken ct)
    {
        await _practice.ClearLeoChatAsync(CurrentUserId, ct);
        return Deleted("Conversation cleared.");
    }
}
