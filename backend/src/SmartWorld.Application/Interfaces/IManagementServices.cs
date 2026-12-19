using SmartWorld.Application.DTOs.Dashboard;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.DTOs.Management;
using SmartWorld.Application.DTOs.Records;

namespace SmartWorld.Application.Interfaces;

/// <summary>Who performs an operation; used for ownership checks and audit logging.</summary>
public record Actor(Guid UserId, string Role, string? Email, string? IpAddress);

/// <summary>SuperAdmin manages Admins; Admin manages Teachers and Students.</summary>
public interface IUserManagementService
{
    Task<List<ManagedUserDto>> GetAdminsAsync(CancellationToken ct = default);
    Task<ManagedUserDto> CreateAdminAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default);
    Task<ManagedUserDto> UpdateAdminAsync(Guid adminId, UpdateUserRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteAdminAsync(Guid adminId, Actor actor, CancellationToken ct = default);

    Task<List<ManagedUserDto>> GetTeachersAsync(CancellationToken ct = default);
    Task<ManagedUserDto> CreateTeacherAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default);
    Task<ManagedUserDto> UpdateTeacherAsync(Guid teacherId, UpdateUserRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteTeacherAsync(Guid teacherId, Actor actor, CancellationToken ct = default);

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

/// <summary>Courses, lessons and groups (Admin) plus teacher-scoped group membership.</summary>
public interface IAcademicService
{
    Task<List<CourseDto>> GetCoursesAsync(CancellationToken ct = default);
    Task<CourseDto> CreateCourseAsync(CourseRequest request, Actor actor, CancellationToken ct = default);
    Task<CourseDto> UpdateCourseAsync(Guid id, CourseRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteCourseAsync(Guid id, Actor actor, CancellationToken ct = default);

    Task<CourseDto> AddLevelAsync(Guid courseId, CourseLevelRequest request, Actor actor, CancellationToken ct = default);
    Task<CourseDto> UpdateLevelAsync(Guid levelId, CourseLevelRequest request, Actor actor, CancellationToken ct = default);
    Task<CourseDto> DeleteLevelAsync(Guid levelId, Actor actor, CancellationToken ct = default);
    Task<CourseDto> ReorderLevelsAsync(Guid courseId, ReorderLevelsRequest request, Actor actor, CancellationToken ct = default);

    Task<List<LessonDto>> GetLessonsAsync(Guid courseId, CancellationToken ct = default);
    Task<LessonDto> CreateLessonAsync(Guid courseId, LessonRequest request, Actor actor, CancellationToken ct = default);
    Task<LessonDto> UpdateLessonAsync(Guid lessonId, LessonRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteLessonAsync(Guid lessonId, Actor actor, CancellationToken ct = default);

    Task<List<GroupDto>> GetGroupsAsync(CancellationToken ct = default);
    Task<GroupDto> CreateGroupAsync(GroupRequest request, Actor actor, CancellationToken ct = default);
    Task<GroupDto> UpdateGroupAsync(Guid id, GroupRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteGroupAsync(Guid id, Actor actor, CancellationToken ct = default);

    /// <summary>Groups taught by the teacher identified by the actor (without member lists).</summary>
    Task<List<GroupDto>> GetTeacherGroupsAsync(Actor actor, CancellationToken ct = default);

    /// <summary>One of the teacher's own groups, with its members. Other groups are forbidden.</summary>
    Task<GroupDto> GetTeacherGroupAsync(Guid groupId, Actor actor, CancellationToken ct = default);

    /// <summary>Admin: any group. Teacher: only own groups.</summary>
    Task<GroupDto> AddStudentToGroupAsync(Guid groupId, Guid studentId, Actor actor, CancellationToken ct = default);
    Task<GroupDto> RemoveStudentFromGroupAsync(Guid groupId, Guid studentId, Actor actor, CancellationToken ct = default);

    /// <summary>
    /// Teacher: only students who are not in any group, plus an exact e-mail match (never browses other teachers' students).
    /// Admin: all students.
    /// </summary>
    Task<List<StudentLookupDto>> SearchStudentsAsync(string query, Actor actor, CancellationToken ct = default);
}

public interface IExerciseService
{
    Task<List<TeacherExerciseDto>> GetTeacherExercisesAsync(Actor actor, CancellationToken ct = default);
    Task<TeacherExerciseDto> CreateExerciseAsync(ExerciseRequest request, Actor actor, CancellationToken ct = default);
    Task<TeacherExerciseDto> UpdateExerciseAsync(Guid exerciseId, ExerciseRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteExerciseAsync(Guid exerciseId, Actor actor, CancellationToken ct = default);

    Task<TeacherExerciseDto> AddQuestionAsync(Guid exerciseId, QuestionRequest request, Actor actor, CancellationToken ct = default);
    Task<TeacherExerciseDto> UpdateQuestionAsync(Guid questionId, QuestionRequest request, Actor actor, CancellationToken ct = default);
    Task<TeacherExerciseDto> DeleteQuestionAsync(Guid questionId, Actor actor, CancellationToken ct = default);
}

/// <summary>Everything a student sees about their own learning. All data is scoped to the calling student.</summary>
public interface IStudentLearningService
{
    Task<List<StudentCourseDto>> GetMyCoursesAsync(Guid userId, CancellationToken ct = default);
    Task<List<LessonDto>> GetMyLessonsAsync(Guid userId, CancellationToken ct = default);
    Task<LessonDto> CompleteLessonAsync(Guid userId, Guid lessonId, CancellationToken ct = default);

    Task<List<StudentExerciseSummaryDto>> GetMyExercisesAsync(Guid userId, CancellationToken ct = default);
    Task<StudentExerciseDto> GetExerciseAsync(Guid userId, Guid exerciseId, CancellationToken ct = default);
    Task<ExerciseResultDto> SubmitExerciseAsync(Guid userId, Guid exerciseId, SubmitExerciseRequest request, CancellationToken ct = default);

    Task<StudentProgressDto> GetMyProgressAsync(Guid userId, CancellationToken ct = default);
    Task<List<CoinTransactionDto>> GetMyCoinTransactionsAsync(Guid userId, CancellationToken ct = default);

    /// <summary>Teacher: only students in own groups. Admin: any student.</summary>
    Task<List<StudentProfileDto>> GetTeacherStudentsAsync(Actor actor, CancellationToken ct = default);
    Task<StudentProfileDto> GetStudentProfileAsync(Guid studentId, Actor actor, CancellationToken ct = default);
}

public interface IPaymentService
{
    Task<CoinWalletDto> GetCoinWalletAsync(Guid userId, CancellationToken ct = default);
    Task<CoinWalletDto> ConvertCoinsAsync(Guid userId, ConvertCoinsRequest request, CancellationToken ct = default);
    /// <summary>Admin: records a payment against one monthly invoice; reduces RemainingDebt.</summary>
    Task<PaymentRecordDto> RecordPaymentAsync(Guid paymentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Admin: takes money from a student; pays the oldest invoices first, the rest becomes prepaid balance.</summary>
    Task<StudentPaymentResultDto> RecordStudentPaymentAsync(Guid studentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Creates any missing monthly invoices and refreshes overdue statuses.</summary>
    Task SyncInvoicesAsync(CancellationToken ct = default);
    Task<List<PaymentRecordDto>> GetInvoicesAsync(Guid? studentId, CancellationToken ct = default);
    Task<List<DebtorDto>> GetDebtorsAsync(CancellationToken ct = default);
    Task<List<PaymentTransactionDto>> GetTransactionsAsync(CancellationToken ct = default);
    Task<List<PaymentRecordDto>> GetMyInvoicesAsync(Guid userId, CancellationToken ct = default);
}

public interface IDashboardService
{
    Task<StudentDashboardDto> GetStudentDashboardAsync(Guid userId, CancellationToken ct = default);
    Task<TeacherDashboardDto> GetTeacherDashboardAsync(Guid userId, CancellationToken ct = default);
    Task<AdminDashboardDto> GetAdminDashboardAsync(CancellationToken ct = default);
    Task<SuperAdminOverviewDto> GetSuperAdminOverviewAsync(CancellationToken ct = default);
    Task<FinanceSummaryDto> GetFinanceSummaryAsync(CancellationToken ct = default);
}

/// <summary>Read-only, role-scoped lists over the remaining modules.</summary>
public interface IRecordsService
{
    Task<SystemSettingRecordDto> UpdateSettingAsync(Guid id, string value, Actor actor, CancellationToken ct = default);
    Task<List<ScheduleRecordDto>> GetSchedulesAsync(Actor actor, CancellationToken ct = default);
    Task<List<AttendanceRecordDto>> GetAttendanceAsync(Actor actor, CancellationToken ct = default);
    Task<List<HomeworkRecordDto>> GetHomeworkAsync(Actor actor, CancellationToken ct = default);
    Task<List<ExamRecordDto>> GetExamsAsync(Actor actor, CancellationToken ct = default);
    Task<List<ExpenseRecordDto>> GetExpensesAsync(CancellationToken ct = default);
    Task<List<CertificateRecordDto>> GetMyCertificatesAsync(Guid userId, CancellationToken ct = default);
    Task<List<MessageRecordDto>> GetMyMessagesAsync(Guid userId, CancellationToken ct = default);
    Task<List<NotificationRecordDto>> GetMyNotificationsAsync(Guid userId, CancellationToken ct = default);
    Task<List<AuditLogRecordDto>> GetAuditLogsAsync(CancellationToken ct = default);
    Task<List<SystemSettingRecordDto>> GetSettingsAsync(CancellationToken ct = default);
}
