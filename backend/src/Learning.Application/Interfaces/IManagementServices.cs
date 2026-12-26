using Learning.Application.DTOs.Dashboard;
using Learning.Application.DTOs.Learning;
using Learning.Application.DTOs.Management;
using Learning.Application.DTOs.Records;

namespace Learning.Application.Interfaces;

/// <summary>Who performs an operation; used for ownership checks and audit logging.</summary>
public record Actor(Guid UserId, string Role, string? Email, string? IpAddress);

/// <summary>SuperAdmin manages Admins; Admin manages Students.</summary>
public interface IUserManagementService
{
    Task<List<ManagedUserDto>> GetAdminsAsync(CancellationToken ct = default);
    Task<ManagedUserDto> CreateAdminAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default);
    Task<ManagedUserDto> UpdateAdminAsync(Guid adminId, UpdateUserRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteAdminAsync(Guid adminId, Actor actor, CancellationToken ct = default);

    Task<List<ManagedUserDto>> GetStudentsAsync(CancellationToken ct = default);
    Task<ManagedUserDto> CreateStudentAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default);
    Task<ManagedUserDto> UpdateStudentAsync(Guid studentId, UpdateUserRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteStudentAsync(Guid studentId, Actor actor, CancellationToken ct = default);

    Task<List<SystemUserDto>> GetAllUsersAsync(CancellationToken ct = default);
}

public interface IBranchService
{
    Task<List<BranchDto>> GetAllAsync(CancellationToken ct = default);
    Task<BranchDto> CreateAsync(BranchRequest request, Actor actor, CancellationToken ct = default);
    Task<BranchDto> UpdateAsync(Guid id, BranchRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteAsync(Guid id, Actor actor, CancellationToken ct = default);
}

/// <summary>Everything a student sees about their own learning. All data is scoped to the calling student.</summary>
public interface IStudentLearningService
{
    Task<StudentProgressDto> GetMyProgressAsync(Guid userId, CancellationToken ct = default);

    /// <summary>Admin: any student.</summary>
    Task<StudentProfileDto> GetStudentProfileAsync(Guid studentId, Actor actor, CancellationToken ct = default);
}

public interface IPaymentService
{
    /// <summary>Student: own debt and prepaid balance.</summary>
    Task<StudentBalanceDto> GetMyBalanceAsync(Guid userId, CancellationToken ct = default);
    /// <summary>Admin: records a payment against one monthly invoice; reduces RemainingDebt.</summary>
    Task<PaymentRecordDto> RecordPaymentAsync(Guid paymentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Admin: takes money from a student; pays the oldest invoices first, the rest becomes prepaid balance.</summary>
    Task<StudentPaymentResultDto> RecordStudentPaymentAsync(Guid studentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default);
    Task<List<PaymentRecordDto>> GetInvoicesAsync(Guid? studentId, CancellationToken ct = default);
    Task<List<DebtorDto>> GetDebtorsAsync(CancellationToken ct = default);
    Task<List<PaymentTransactionDto>> GetTransactionsAsync(CancellationToken ct = default);
    Task<List<PaymentRecordDto>> GetMyInvoicesAsync(Guid userId, CancellationToken ct = default);
}

public interface IDashboardService
{
    Task<StudentDashboardDto> GetStudentDashboardAsync(Guid userId, CancellationToken ct = default);
    /// <summary>Learning-path lessons per day (week, month) or per month (year).</summary>
    Task<StudentActivityDto> GetStudentActivityAsync(Guid userId, string? period, CancellationToken ct = default);
    Task<AdminDashboardDto> GetAdminDashboardAsync(CancellationToken ct = default);
    Task<SuperAdminOverviewDto> GetSuperAdminOverviewAsync(CancellationToken ct = default);
    Task<FinanceSummaryDto> GetFinanceSummaryAsync(CancellationToken ct = default);
}

/// <summary>Read-only, role-scoped lists over the remaining modules.</summary>
public interface IRecordsService
{
    Task<SystemSettingRecordDto> UpdateSettingAsync(Guid id, string value, Actor actor, CancellationToken ct = default);
    Task<List<ExpenseRecordDto>> GetExpensesAsync(CancellationToken ct = default);
    Task<List<AuditLogRecordDto>> GetAuditLogsAsync(CancellationToken ct = default);
    Task<List<SystemSettingRecordDto>> GetSettingsAsync(CancellationToken ct = default);
}
