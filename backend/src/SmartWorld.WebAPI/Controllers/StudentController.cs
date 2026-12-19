using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Dashboard;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.DTOs.Management;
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

    public StudentController(IStudentLearningService learning, IDashboardService dashboard, IRecordsService records, IPaymentService payments)
    {
        _payments = payments;
        _learning = learning;
        _dashboard = dashboard;
        _records = records;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<StudentDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkData(await _dashboard.GetStudentDashboardAsync(CurrentUserId, ct));

    [HttpGet("progress")]
    public async Task<ActionResult<ApiResponse<StudentProgressDto>>> Progress(CancellationToken ct) =>
        OkData(await _learning.GetMyProgressAsync(CurrentUserId, ct));

    [HttpGet("courses")]
    public async Task<ActionResult<ApiResponse<List<StudentCourseDto>>>> Courses(CancellationToken ct) =>
        OkData(await _learning.GetMyCoursesAsync(CurrentUserId, ct));

    [HttpGet("lessons")]
    public async Task<ActionResult<ApiResponse<List<LessonDto>>>> Lessons(CancellationToken ct) =>
        OkData(await _learning.GetMyLessonsAsync(CurrentUserId, ct));

    [HttpPost("lessons/{id:guid}/complete")]
    public async Task<ActionResult<ApiResponse<LessonDto>>> CompleteLesson(Guid id, CancellationToken ct) =>
        OkData(await _learning.CompleteLessonAsync(CurrentUserId, id, ct), "Lesson marked as completed.");

    [HttpGet("exercises")]
    public async Task<ActionResult<ApiResponse<List<StudentExerciseSummaryDto>>>> Exercises(CancellationToken ct) =>
        OkData(await _learning.GetMyExercisesAsync(CurrentUserId, ct));

    [HttpGet("exercises/{id:guid}")]
    public async Task<ActionResult<ApiResponse<StudentExerciseDto>>> Exercise(Guid id, CancellationToken ct) =>
        OkData(await _learning.GetExerciseAsync(CurrentUserId, id, ct));

    [HttpPost("exercises/{id:guid}/submit")]
    public async Task<ActionResult<ApiResponse<ExerciseResultDto>>> Submit(Guid id, [FromBody] SubmitExerciseRequest request, CancellationToken ct) =>
        OkData(await _learning.SubmitExerciseAsync(CurrentUserId, id, request, ct), "Exercise submitted.");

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

    [HttpGet("schedules")]
    public async Task<ActionResult<ApiResponse<List<ScheduleRecordDto>>>> Schedules(CancellationToken ct) =>
        OkData(await _records.GetSchedulesAsync(CurrentActor, ct));

    [HttpGet("attendance")]
    public async Task<ActionResult<ApiResponse<List<AttendanceRecordDto>>>> Attendance(CancellationToken ct) =>
        OkData(await _records.GetAttendanceAsync(CurrentActor, ct));

    [HttpGet("homework")]
    public async Task<ActionResult<ApiResponse<List<HomeworkRecordDto>>>> Homework(CancellationToken ct) =>
        OkData(await _records.GetHomeworkAsync(CurrentActor, ct));

    [HttpGet("exams")]
    public async Task<ActionResult<ApiResponse<List<ExamRecordDto>>>> Exams(CancellationToken ct) =>
        OkData(await _records.GetExamsAsync(CurrentActor, ct));

    [HttpGet("certificates")]
    public async Task<ActionResult<ApiResponse<List<CertificateRecordDto>>>> Certificates(CancellationToken ct) =>
        OkData(await _records.GetMyCertificatesAsync(CurrentUserId, ct));
}

/// <summary>Any signed-in user: own messages and notifications.</summary>
[Route("api/me")]
[Authorize]
public class MeController : ApiControllerBase
{
    private readonly IRecordsService _records;

    public MeController(IRecordsService records) => _records = records;

    [HttpGet("messages")]
    public async Task<ActionResult<ApiResponse<List<MessageRecordDto>>>> Messages(CancellationToken ct) =>
        OkData(await _records.GetMyMessagesAsync(CurrentUserId, ct));

    [HttpGet("notifications")]
    public async Task<ActionResult<ApiResponse<List<NotificationRecordDto>>>> Notifications(CancellationToken ct) =>
        OkData(await _records.GetMyNotificationsAsync(CurrentUserId, ct));
}
