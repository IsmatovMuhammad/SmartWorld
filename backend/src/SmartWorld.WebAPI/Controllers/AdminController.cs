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

/// <summary>Admin only: manage students, teachers, courses (with lessons) and groups.</summary>
[Route("api/admin")]
[Authorize(Roles = Roles.Admin)]
public class AdminController : ApiControllerBase
{
    private readonly IUserManagementService _users;
    private readonly IAcademicService _academic;
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;
    private readonly IPaymentService _payments;

    public AdminController(
        IUserManagementService users,
        IAcademicService academic,
        IStudentLearningService learning,
        IDashboardService dashboard,
        IRecordsService records,
        IPaymentService payments)
    {
        _payments = payments;
        _users = users;
        _academic = academic;
        _learning = learning;
        _dashboard = dashboard;
        _records = records;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<AdminDashboardDto>>> Dashboard(CancellationToken ct) =>
        OkData(await _dashboard.GetAdminDashboardAsync(ct));

    // ---------- Students ----------

    [HttpGet("students")]
    public async Task<ActionResult<ApiResponse<List<ManagedUserDto>>>> GetStudents(CancellationToken ct) =>
        OkData(await _users.GetStudentsAsync(ct));

    [HttpGet("students/{id:guid}")]
    public async Task<ActionResult<ApiResponse<StudentProfileDto>>> GetStudent(Guid id, CancellationToken ct) =>
        OkData(await _learning.GetStudentProfileAsync(id, CurrentActor, ct));

    [HttpPost("students")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> CreateStudent([FromBody] CreateUserRequest request, CancellationToken ct) =>
        CreatedData(await _users.CreateStudentAsync(request, CurrentActor, ct), "Student created.");

    [HttpPut("students/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> UpdateStudent(Guid id, [FromBody] UpdateUserRequest request, CancellationToken ct) =>
        OkData(await _users.UpdateStudentAsync(id, request, CurrentActor, ct), "Student updated.");

    [HttpDelete("students/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteStudent(Guid id, CancellationToken ct)
    {
        await _users.DeleteStudentAsync(id, CurrentActor, ct);
        return Deleted("Student deleted.");
    }

    // ---------- Teachers ----------

    [HttpGet("teachers")]
    public async Task<ActionResult<ApiResponse<List<ManagedUserDto>>>> GetTeachers(CancellationToken ct) =>
        OkData(await _users.GetTeachersAsync(ct));

    [HttpPost("teachers")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> CreateTeacher([FromBody] CreateUserRequest request, CancellationToken ct) =>
        CreatedData(await _users.CreateTeacherAsync(request, CurrentActor, ct), "Teacher created.");

    [HttpPut("teachers/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ManagedUserDto>>> UpdateTeacher(Guid id, [FromBody] UpdateUserRequest request, CancellationToken ct) =>
        OkData(await _users.UpdateTeacherAsync(id, request, CurrentActor, ct), "Teacher updated.");

    [HttpDelete("teachers/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteTeacher(Guid id, CancellationToken ct)
    {
        await _users.DeleteTeacherAsync(id, CurrentActor, ct);
        return Deleted("Teacher deleted.");
    }

    // ---------- Courses & lessons ----------

    [HttpGet("courses")]
    public async Task<ActionResult<ApiResponse<List<CourseDto>>>> GetCourses(CancellationToken ct) =>
        OkData(await _academic.GetCoursesAsync(ct));

    [HttpPost("courses")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> CreateCourse([FromBody] CourseRequest request, CancellationToken ct) =>
        CreatedData(await _academic.CreateCourseAsync(request, CurrentActor, ct), "Course created.");

    [HttpPut("courses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> UpdateCourse(Guid id, [FromBody] CourseRequest request, CancellationToken ct) =>
        OkData(await _academic.UpdateCourseAsync(id, request, CurrentActor, ct), "Course updated.");

    [HttpDelete("courses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteCourse(Guid id, CancellationToken ct)
    {
        await _academic.DeleteCourseAsync(id, CurrentActor, ct);
        return Deleted("Course deleted.");
    }

    [HttpPost("courses/{courseId:guid}/levels")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> AddLevel(Guid courseId, [FromBody] CourseLevelRequest request, CancellationToken ct) =>
        CreatedData(await _academic.AddLevelAsync(courseId, request, CurrentActor, ct), "Level added.");

    [HttpPut("levels/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> UpdateLevel(Guid id, [FromBody] CourseLevelRequest request, CancellationToken ct) =>
        OkData(await _academic.UpdateLevelAsync(id, request, CurrentActor, ct), "Level updated.");

    [HttpDelete("levels/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> DeleteLevel(Guid id, CancellationToken ct) =>
        OkData(await _academic.DeleteLevelAsync(id, CurrentActor, ct), "Level deleted.");

    [HttpPut("courses/{courseId:guid}/levels/order")]
    public async Task<ActionResult<ApiResponse<CourseDto>>> ReorderLevels(Guid courseId, [FromBody] ReorderLevelsRequest request, CancellationToken ct) =>
        OkData(await _academic.ReorderLevelsAsync(courseId, request, CurrentActor, ct), "Levels reordered.");

    [HttpGet("courses/{courseId:guid}/lessons")]
    public async Task<ActionResult<ApiResponse<List<LessonDto>>>> GetLessons(Guid courseId, CancellationToken ct) =>
        OkData(await _academic.GetLessonsAsync(courseId, ct));

    [HttpPost("courses/{courseId:guid}/lessons")]
    public async Task<ActionResult<ApiResponse<LessonDto>>> CreateLesson(Guid courseId, [FromBody] LessonRequest request, CancellationToken ct) =>
        CreatedData(await _academic.CreateLessonAsync(courseId, request, CurrentActor, ct), "Lesson created.");

    [HttpPut("lessons/{id:guid}")]
    public async Task<ActionResult<ApiResponse<LessonDto>>> UpdateLesson(Guid id, [FromBody] LessonRequest request, CancellationToken ct) =>
        OkData(await _academic.UpdateLessonAsync(id, request, CurrentActor, ct), "Lesson updated.");

    [HttpDelete("lessons/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteLesson(Guid id, CancellationToken ct)
    {
        await _academic.DeleteLessonAsync(id, CurrentActor, ct);
        return Deleted("Lesson deleted.");
    }

    // ---------- Groups ----------

    [HttpGet("groups")]
    public async Task<ActionResult<ApiResponse<List<GroupDto>>>> GetGroups(CancellationToken ct) =>
        OkData(await _academic.GetGroupsAsync(ct));

    [HttpPost("groups")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> CreateGroup([FromBody] GroupRequest request, CancellationToken ct) =>
        CreatedData(await _academic.CreateGroupAsync(request, CurrentActor, ct), "Group created.");

    [HttpPut("groups/{id:guid}")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> UpdateGroup(Guid id, [FromBody] GroupRequest request, CancellationToken ct) =>
        OkData(await _academic.UpdateGroupAsync(id, request, CurrentActor, ct), "Group updated.");

    [HttpDelete("groups/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteGroup(Guid id, CancellationToken ct)
    {
        await _academic.DeleteGroupAsync(id, CurrentActor, ct);
        return Deleted("Group deleted.");
    }

    [HttpPost("groups/{id:guid}/students")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> AddMember(Guid id, [FromBody] AddGroupMemberRequest request, CancellationToken ct) =>
        OkData(await _academic.AddStudentToGroupAsync(id, request.StudentId, CurrentActor, ct), "Student added to group.");

    [HttpDelete("groups/{id:guid}/students/{studentId:guid}")]
    public async Task<ActionResult<ApiResponse<GroupDto>>> RemoveMember(Guid id, Guid studentId, CancellationToken ct) =>
        OkData(await _academic.RemoveStudentFromGroupAsync(id, studentId, CurrentActor, ct), "Student removed from group.");

    // ---------- Read-only records ----------

    [HttpGet("schedules")]
    public async Task<ActionResult<ApiResponse<List<ScheduleRecordDto>>>> Schedules(CancellationToken ct) =>
        OkData(await _records.GetSchedulesAsync(CurrentActor, ct));

    [HttpPost("payments/{id:guid}/pay")]
    public async Task<ActionResult<ApiResponse<PaymentRecordDto>>> RecordPayment(Guid id, [FromBody] RecordPaymentRequest request, CancellationToken ct) =>
        OkData(await _payments.RecordPaymentAsync(id, request, CurrentActor, ct), "Payment recorded.");

    [HttpGet("payments")]
    public async Task<ActionResult<ApiResponse<List<PaymentRecordDto>>>> Payments([FromQuery] Guid? studentId, CancellationToken ct) =>
        OkData(await _payments.GetInvoicesAsync(studentId, ct));

    [HttpGet("debtors")]
    public async Task<ActionResult<ApiResponse<List<DebtorDto>>>> Debtors(CancellationToken ct) =>
        OkData(await _payments.GetDebtorsAsync(ct));

    [HttpGet("payments/transactions")]
    public async Task<ActionResult<ApiResponse<List<PaymentTransactionDto>>>> PaymentTransactions(CancellationToken ct) =>
        OkData(await _payments.GetTransactionsAsync(ct));

    [HttpPost("students/{id:guid}/pay")]
    public async Task<ActionResult<ApiResponse<StudentPaymentResultDto>>> RecordStudentPayment(Guid id, [FromBody] RecordPaymentRequest request, CancellationToken ct) =>
        OkData(await _payments.RecordStudentPaymentAsync(id, request, CurrentActor, ct), "Payment recorded.");

    [HttpGet("expenses")]
    public async Task<ActionResult<ApiResponse<List<ExpenseRecordDto>>>> Expenses(CancellationToken ct) =>
        OkData(await _records.GetExpensesAsync(ct));
}
