namespace Learning.Application.DTOs.Learning;

/// <summary>One finished learning-path level.</summary>
public record AttemptHistoryDto
{
    public Guid Id { get; init; }
    public int LevelId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CefrLevel { get; init; } = string.Empty;
    public int TotalQuestions { get; init; }
    public int CorrectAnswers { get; init; }
    public decimal ScorePercent { get; init; }
    public bool IsPassed { get; init; }
    public DateTime CompletedAt { get; init; }
}

public record StudentProgressDto
{
    public int CurrentStreak { get; init; }
    public int LongestStreak { get; init; }
    /// <summary>Distinct learning-path levels finished, out of all levels.</summary>
    public int CompletedLevels { get; init; }
    public int TotalLevels { get; init; }
    public int ProgressPercent { get; init; }
    public int CorrectAnswers { get; init; }
    public int TotalAnswers { get; init; }
    public int AccuracyPercent { get; init; }
    public List<AttemptHistoryDto> RecentAttempts { get; init; } = [];
}

/// <summary>What the calling student still owes and the prepaid money kept on the balance.</summary>
public record StudentBalanceDto
{
    public decimal TotalDebt { get; init; }
    public decimal SomoniBalance { get; init; }
    /// <summary>How the balance changed, the newest first.</summary>
    public List<BalanceMovementDto> Movements { get; init; } = [];
}

public record RecordPaymentRequest
{
    public decimal Amount { get; init; }
    public string? Method { get; init; }
    public string? Notes { get; init; }
}

/// <summary>Student profile as visible to an admin.</summary>
public record StudentProfileDto
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public bool IsActive { get; init; }
    public DateTime JoinedAt { get; init; }
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public string? MotherPhoneNumber { get; init; }
    public StudentProgressDto Progress { get; init; } = new();
    public decimal SomoniBalance { get; init; }
    public List<ProfileCourseDto> Courses { get; init; } = [];
    /// <summary>Outstanding debt in somoni.</summary>
    public decimal? TotalDebt { get; init; }
    public List<ProfileDebtDto>? Debts { get; init; }
}

public record ProfileDebtDto
{
    public Guid PaymentId { get; init; }
    public decimal TotalCoursePrice { get; init; }
    public decimal PaidAmount { get; init; }
    public decimal RemainingDebt { get; init; }
    public string Status { get; init; } = string.Empty;
    public DateOnly? PeriodStart { get; init; }
    public DateTime DueDate { get; init; }
}
