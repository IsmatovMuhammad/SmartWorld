using Learning.Domain.Common;

namespace Learning.Domain.Entities;

public class Student : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid? BranchId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public DateOnly? DateOfBirth { get; set; }
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }

    // Parent / legal guardian information (restricted by consent)
    public string? ParentName { get; set; }
    /// <summary>Father's phone.</summary>
    public string? ParentPhoneNumber { get; set; }
    /// <summary>Mother's phone.</summary>
    public string? MotherPhoneNumber { get; set; }
    public bool ParentContactConsent { get; set; }

    // Learning metrics
    /// <summary>Not used any more: coins were removed. Kept so that old data stays in the database.</summary>
    public int TotalCoins { get; set; }
    /// <summary>Somoni credit left over after an overpayment (applied to future debts).</summary>
    public decimal SomoniBalance { get; set; }
    public int CurrentStreak { get; set; }
    public int LongestStreak { get; set; }
    public DateOnly? LastActivityDate { get; set; }
    public bool IsActive { get; set; } = true;

    public Branch? Branch { get; set; }
    public ICollection<GroupStudent> GroupEnrollments { get; set; } = [];
    public ICollection<StudentCourseEnrollment> CourseEnrollments { get; set; } = [];
    public ICollection<ExerciseAttempt> ExerciseAttempts { get; set; } = [];
    public ICollection<PathLevelCompletion> PathLevelCompletions { get; set; } = [];
    public ICollection<CoinTransaction> CoinTransactions { get; set; } = [];
    public ICollection<Attendance> AttendanceRecords { get; set; } = [];
    public ICollection<HomeworkSubmission> HomeworkSubmissions { get; set; } = [];
    public ICollection<ExamResult> ExamResults { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];
    public ICollection<Certificate> Certificates { get; set; } = [];
}
