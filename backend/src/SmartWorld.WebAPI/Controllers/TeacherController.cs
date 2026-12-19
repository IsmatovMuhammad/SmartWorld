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
/// students in those groups and their own exercises.
/// </summary>
[Route("api/teacher")]
[Authorize(Roles = Roles.Teacher)]
public class TeacherController : ApiControllerBase
{
    private readonly IAcademicService _academic;
    private readonly IExerciseService _exercises;
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;

    public TeacherController(
        IAcademicService academic,
        IExerciseService exercises,
        IStudentLearningService learning,
        IDashboardService dashboard,
        IRecordsService records)
    {
        _academic = academic;
        _exercises = exercises;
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

    // ---------- Exercises & questions ----------

    [HttpGet("exercises")]
    public async Task<ActionResult<ApiResponse<List<TeacherExerciseDto>>>> Exercises(CancellationToken ct) =>
        OkData(await _exercises.GetTeacherExercisesAsync(CurrentActor, ct));

    [HttpPost("exercises")]
    public async Task<ActionResult<ApiResponse<TeacherExerciseDto>>> CreateExercise([FromBody] ExerciseRequest request, CancellationToken ct) =>
        CreatedData(await _exercises.CreateExerciseAsync(request, CurrentActor, ct), "Exercise created.");

    [HttpPut("exercises/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TeacherExerciseDto>>> UpdateExercise(Guid id, [FromBody] ExerciseRequest request, CancellationToken ct) =>
        OkData(await _exercises.UpdateExerciseAsync(id, request, CurrentActor, ct), "Exercise updated.");

    [HttpDelete("exercises/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteExercise(Guid id, CancellationToken ct)
    {
        await _exercises.DeleteExerciseAsync(id, CurrentActor, ct);
        return Deleted("Exercise deleted.");
    }

    [HttpPost("exercises/{id:guid}/questions")]
    public async Task<ActionResult<ApiResponse<TeacherExerciseDto>>> AddQuestion(Guid id, [FromBody] QuestionRequest request, CancellationToken ct) =>
        CreatedData(await _exercises.AddQuestionAsync(id, request, CurrentActor, ct), "Question added.");

    [HttpPut("questions/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TeacherExerciseDto>>> UpdateQuestion(Guid id, [FromBody] QuestionRequest request, CancellationToken ct) =>
        OkData(await _exercises.UpdateQuestionAsync(id, request, CurrentActor, ct), "Question updated.");

    [HttpDelete("questions/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TeacherExerciseDto>>> DeleteQuestion(Guid id, CancellationToken ct) =>
        OkData(await _exercises.DeleteQuestionAsync(id, CurrentActor, ct), "Question deleted.");

    // ---------- Read-only records ----------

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
}
