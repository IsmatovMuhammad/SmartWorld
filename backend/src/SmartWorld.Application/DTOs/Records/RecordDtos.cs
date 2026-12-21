namespace SmartWorld.Application.DTOs.Records;

// Read-only views over records stored in the database. They are empty until real data exists.

public record HomeworkRecordDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public Guid GroupId { get; init; }
    public string GroupName { get; init; } = string.Empty;
    public DateTime DueDate { get; init; }
    public int MaxScore { get; init; }
    public int SubmissionsCount { get; init; }
    /// <summary>For students: Assigned / Submitted / Graded / Late / Returned.</summary>
    public string? Status { get; init; }
    public int? Score { get; init; }
    /// <summary>For students: their own answer and the teacher's feedback.</summary>
    public string? AnswerText { get; init; }
    public string? TeacherFeedback { get; init; }
    /// <summary>Levels of the homework. Students only see the levels they have opened.</summary>
    public List<HomeworkLevelDto> Levels { get; init; } = [];
    public int LevelsTotal { get; init; }
    /// <summary>For students: how many levels they have finished.</summary>
    public int LevelsDone { get; init; }
}

public record HomeworkLevelDto
{
    public string Id { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    /// <summary>Empty for a student while the level is locked. CorrectAnswer is only sent to the teacher.</summary>
    public List<HomeworkQuestionDto> Questions { get; init; } = [];
    public int QuestionsCount { get; init; }
    public bool Completed { get; init; }
    public bool Locked { get; init; }
    /// <summary>Correct answers of a finished level.</summary>
    public int? Correct { get; init; }
}

public record HomeworkQuestionDto
{
    public string Id { get; init; } = string.Empty;
    public string Prompt { get; init; } = string.Empty;
    /// <summary>Sent to the teacher, and to a student once the level is finished.</summary>
    public string? CorrectAnswer { get; init; }
    /// <summary>For a student's finished level: their answer and whether it was right.</summary>
    public string? Given { get; init; }
    public bool? IsCorrect { get; init; }
}

public record ExamRecordDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CourseTitle { get; init; } = string.Empty;
    public Guid? GroupId { get; init; }
    public string? GroupName { get; init; }
    public string? Description { get; init; }
    public decimal PassingScorePercent { get; init; }
    public int ResultsCount { get; init; }
    public string Type { get; init; } = string.Empty;
    public int DurationMinutes { get; init; }
    public DateTime ScheduledAt { get; init; }
    public decimal? Percentage { get; init; }
    public bool? IsPassed { get; init; }
}

public record PaymentRecordDto
{
    public Guid Id { get; init; }
    public string ReceiptNumber { get; init; } = string.Empty;
    public Guid StudentId { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public string CourseTitle { get; init; } = string.Empty;
    public string? GroupName { get; init; }
    /// <summary>Billed month (monthly invoices); null for legacy one-off debts.</summary>
    public DateOnly? PeriodStart { get; init; }
    public DateOnly? PeriodEnd { get; init; }
    /// <summary>Amount billed for this invoice (the monthly fee).</summary>
    public decimal TotalCoursePrice { get; init; }
    public decimal PaidAmount { get; init; }
    public decimal RemainingDebt { get; init; }
    public DateTime DueDate { get; init; }
    public DateTime? PaidAt { get; init; }
    public string Method { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public int DaysOverdue { get; init; }
}

/// <summary>A student who owes money for months that already started.</summary>
public record DebtorDto
{
    public Guid StudentId { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public string? Email { get; init; }
    public string? PhoneNumber { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public string? MotherPhoneNumber { get; init; }
    public List<string> Groups { get; init; } = [];
    public decimal TotalDebt { get; init; }
    public int UnpaidMonths { get; init; }
    public DateTime OldestDueDate { get; init; }
    public int DaysOverdue { get; init; }
    public decimal SomoniBalance { get; init; }
    public List<PaymentRecordDto> Invoices { get; init; } = [];
}

public record PaymentTransactionDto
{
    public Guid Id { get; init; }
    public Guid StudentId { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public Guid? PaymentId { get; init; }
    public string? PeriodLabel { get; init; }
    public decimal Amount { get; init; }
    public string Source { get; init; } = string.Empty;
    public string Method { get; init; } = string.Empty;
    public DateTime PaidAt { get; init; }
    public string? Notes { get; init; }
}

/// <summary>Result of an admin taking money from a student.</summary>
public record StudentPaymentResultDto
{
    public decimal Received { get; init; }
    public decimal AppliedToDebt { get; init; }
    public decimal AddedToBalance { get; init; }
    public decimal RemainingDebt { get; init; }
    public decimal SomoniBalance { get; init; }
}

public record ExpenseRecordDto
{
    public Guid Id { get; init; }
    public Guid? BranchId { get; init; }
    public string? BranchName { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Category { get; init; } = string.Empty;
    public decimal Amount { get; init; }
    public DateTime ExpenseDate { get; init; }
    public string? Description { get; init; }
}

public record AuditLogRecordDto
{
    public Guid Id { get; init; }
    public string? UserEmail { get; init; }
    public string Action { get; init; } = string.Empty;
    public string EntityName { get; init; } = string.Empty;
    public string? EntityId { get; init; }
    public string? Summary { get; init; }
    public string? IpAddress { get; init; }
    public DateTime Timestamp { get; init; }
}

public record UpdateSettingRequest
{
    public string Value { get; init; } = string.Empty;
}

public record SystemSettingRecordDto
{
    public Guid Id { get; init; }
    public string Key { get; init; } = string.Empty;
    public string Value { get; init; } = string.Empty;
    public string Category { get; init; } = string.Empty;
    public string? Description { get; init; }
}

/// <summary>A student's coins and what they are worth in somoni at the current rate.</summary>
public record StudentCoinsDto
{
    public Guid StudentId { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public int Coins { get; init; }
    public decimal SomoniPerCoin { get; init; }
    public decimal Somoni { get; init; }
}
