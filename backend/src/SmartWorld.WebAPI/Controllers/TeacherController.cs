using SmartWorld.Application.DTOs.Journal;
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

/// <summary>
/// Teacher only. Ownership is enforced in the services: a teacher can only touch their own groups,
/// students in those groups and their homework.
/// </summary>
[Route("api/teacher")]
[Authorize(Roles = Roles.Teacher)]
public class TeacherController : ApiControllerBase
{
    private readonly IAcademicService _academic;
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;
    private readonly IClassroomService _classroom;
    private readonly IJournalService _journal;

    public TeacherController(
        IAcademicService academic,
        IStudentLearningService learning,
        IDashboardService dashboard,
        IRecordsService records,
        IClassroomService classroom,
        IJournalService journal)
    {
        _journal = journal;
        _classroom = classroom;
        _academic = academic;
        _learning = learning;
        _dashboard = dashboard;
        _records = records;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<TeacherDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkData(await _dashboard.GetTeacherDashboardAsync(CurrentUserId, ct));

    // ---------- Groups ----------

    [HttpGet("groups")]
    public async Task<ActionResult<ApiResponse<List<GroupDto>>>> Groups(CancellationToken ct) =>
        OkData(await _academic.GetTeacherGroupsAsync(CurrentActor, ct));

    [HttpGet("groups/{id:guid}")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> Group(Guid id, CancellationToken ct) =>
        OkData(await _academic.GetTeacherGroupAsync(id, CurrentActor, ct));

    [HttpPost("groups/{id:guid}/students")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> AddMember(Guid id, [FromBody] AddGroupMemberRequest request, CancellationToken ct) =>
        OkData(await _academic.AddStudentToGroupAsync(id, request.StudentId, CurrentActor, ct), "Student added to group.");

    [HttpDelete("groups/{id:guid}/students/{studentId:guid}")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> RemoveMember(Guid id, Guid studentId, CancellationToken ct) =>
        OkData(await _academic.RemoveStudentFromGroupAsync(id, studentId, CurrentActor, ct), "Student removed from group.");

    // ---------- Students ----------

    [HttpGet("students")]
    public async Task<ActionResult<ApiResponse<List<StudentProfileDto>>>> Students(CancellationToken ct) =>
        OkData(await _learning.GetTeacherStudentsAsync(CurrentActor, ct));

    [HttpGet("students/search")]
    public async Task<ActionResult<ApiResponse<List<StudentLookupDto>>>> SearchStudents([FromQuery] string q, CancellationToken ct) =>
        OkData(await _academic.SearchStudentsAsync(q, CurrentActor, ct));

    [HttpGet("students/{id:guid}")]
    public async Task<ActionResult<ApiResponse<StudentProfileDto>>> Student(Guid id, CancellationToken ct) =>
        OkData(await _learning.GetStudentProfileAsync(id, CurrentActor, ct));

    // ---------- Homework, exams ----------

    [HttpGet("groups/{id:guid}/journal")]
    public async Task<ActionResult<ApiResponse<GroupJournalDto>>> Journal(Guid id, CancellationToken ct) =>
        OkData(await _journal.GetGroupJournalAsync(id, CurrentActor, ct));

    [HttpGet("groups/{id:guid}/journal/{week:int}")]
    public async Task<ActionResult<ApiResponse<JournalWeekDto>>> JournalWeek(Guid id, int week, CancellationToken ct) =>
        OkData(await _journal.GetWeekAsync(id, week, CurrentActor, ct));

    [HttpGet("groups/{id:guid}/journal/current")]
    public async Task<ActionResult<ApiResponse<JournalWeekDto>>> JournalCurrentWeek(Guid id, CancellationToken ct) =>
        OkData(await _journal.GetWeekAsync(id, null, CurrentActor, ct));

    [HttpPut("groups/{id:guid}/journal/{week:int}")]
    public async Task<ActionResult<ApiResponse<JournalWeekDto>>> SaveJournalWeek(Guid id, int week, [FromBody] SaveJournalWeekRequest request, CancellationToken ct) =>
        OkData(await _journal.SaveWeekAsync(id, week, request, CurrentActor, ct), "Journal saved.");

    [HttpGet("homework")]
    public async Task<ActionResult<ApiResponse<List<HomeworkRecordDto>>>> Homework(CancellationToken ct) =>
        OkData(await _records.GetHomeworkAsync(CurrentActor, ct));

    [HttpPost("homework")]
    public async Task<ActionResult<ApiResponse<HomeworkRecordDto>>> CreateHomework([FromBody] HomeworkRequest request, CancellationToken ct) =>
        CreatedData(await _classroom.CreateHomeworkAsync(request, CurrentActor, ct), "Homework created.");

    [HttpPut("homework/{id:guid}")]
    public async Task<ActionResult<ApiResponse<HomeworkRecordDto>>> UpdateHomework(Guid id, [FromBody] HomeworkRequest request, CancellationToken ct) =>
        OkData(await _classroom.UpdateHomeworkAsync(id, request, CurrentActor, ct), "Homework updated.");

    [HttpDelete("homework/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteHomework(Guid id, CancellationToken ct)
    {
        await _classroom.DeleteHomeworkAsync(id, CurrentActor, ct);
        return Deleted("Homework deleted.");
    }

    [HttpGet("homework/{id:guid}/submissions")]
    public async Task<ActionResult<ApiResponse<HomeworkSubmissionsDto>>> HomeworkSubmissions(Guid id, CancellationToken ct) =>
        OkData(await _classroom.GetHomeworkSubmissionsAsync(id, CurrentActor, ct));

    [HttpPut("homework/submissions/{id:guid}/grade")]
    public async Task<ActionResult<ApiResponse<HomeworkSubmissionDto>>> GradeHomework(Guid id, [FromBody] GradeHomeworkRequest request, CancellationToken ct) =>
        OkData(await _classroom.GradeSubmissionAsync(id, request, CurrentActor, ct), "Homework graded.");

    [HttpGet("exams")]
    public async Task<ActionResult<ApiResponse<List<ExamRecordDto>>>> Exams(CancellationToken ct) =>
        OkData(await _records.GetExamsAsync(CurrentActor, ct));

    [HttpPost("exams")]
    public async Task<ActionResult<ApiResponse<ExamRecordDto>>> CreateExam([FromBody] ExamRequest request, CancellationToken ct) =>
        CreatedData(await _classroom.CreateExamAsync(request, CurrentActor, ct), "Exam created.");

    [HttpPut("exams/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ExamRecordDto>>> UpdateExam(Guid id, [FromBody] ExamRequest request, CancellationToken ct) =>
        OkData(await _classroom.UpdateExamAsync(id, request, CurrentActor, ct), "Exam updated.");

    [HttpDelete("exams/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteExam(Guid id, CancellationToken ct)
    {
        await _classroom.DeleteExamAsync(id, CurrentActor, ct);
        return Deleted("Exam deleted.");
    }

    [HttpGet("exams/{id:guid}/results")]
    public async Task<ActionResult<ApiResponse<ExamResultsDto>>> ExamResults(Guid id, CancellationToken ct) =>
        OkData(await _classroom.GetExamResultsAsync(id, CurrentActor, ct));

    [HttpPut("exams/{id:guid}/results")]
    public async Task<ActionResult<ApiResponse<ExamResultsDto>>> SaveExamResults(Guid id, [FromBody] SaveExamResultsRequest request, CancellationToken ct) =>
        OkData(await _classroom.SaveExamResultsAsync(id, request, CurrentActor, ct), "Results saved.");
}
