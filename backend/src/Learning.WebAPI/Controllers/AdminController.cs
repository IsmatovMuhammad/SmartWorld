using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Dashboard;
using Learning.Application.DTOs.Learning;
using Learning.Application.DTOs.Management;
using Learning.Application.DTOs.Records;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin only: manage students, courses (with lessons) and groups.</summary>
[Route("api/admin")]
// The SuperAdmin can do everything an admin does, across all branches.
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AdminController : ApiControllerBase
{
    private readonly IUserManagementService _users;
    private readonly IStudentLearningService _learning;
    private readonly IDashboardService _dashboard;
    private readonly IRecordsService _records;
    private readonly IPaymentService _payments;
    private readonly IOperationsService _operations;

    public AdminController(
        IUserManagementService users,
        IStudentLearningService learning,
        IDashboardService dashboard,
        IRecordsService records,
        IPaymentService payments,
        IOperationsService operations)
    {
        _operations = operations;
        _payments = payments;
        _users = users;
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

    // ---------- Payments ----------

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

    // ---------- Expenses ----------

    [HttpGet("expenses")]
    public async Task<ActionResult<ApiResponse<List<ExpenseRecordDto>>>> Expenses(CancellationToken ct) =>
        OkData(await _records.GetExpensesAsync(ct));

    [HttpPost("expenses")]
    public async Task<ActionResult<ApiResponse<ExpenseRecordDto>>> CreateExpense([FromBody] ExpenseRequest request, CancellationToken ct) =>
        CreatedData(await _operations.CreateExpenseAsync(request, CurrentActor, ct), "Expense recorded.");

    [HttpPut("expenses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ExpenseRecordDto>>> UpdateExpense(Guid id, [FromBody] ExpenseRequest request, CancellationToken ct) =>
        OkData(await _operations.UpdateExpenseAsync(id, request, CurrentActor, ct), "Expense updated.");

    [HttpDelete("expenses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteExpense(Guid id, CancellationToken ct)
    {
        await _operations.DeleteExpenseAsync(id, CurrentActor, ct);
        return Deleted("Expense deleted.");
    }
}
