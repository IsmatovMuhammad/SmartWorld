namespace SmartWorld.Application.DTOs.Learning;

public record StudentCourseDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string LevelTag { get; init; } = string.Empty;
    public string Color { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string GroupName { get; init; } = string.Empty;
    public string TeacherName { get; init; } = string.Empty;
    /// <summary>Learning-path levels of the course's CEFR level.</summary>
    public int TotalLevels { get; init; }
    public int CompletedLevels { get; init; }
    public int ProgressPercent { get; init; }
}

public record CoinTransactionDto
{
    public Guid Id { get; init; }
    public int Amount { get; init; }
    public string Type { get; init; } = string.Empty;
    /// <summary>English fallback text; clients build a translated text from Type + ReferenceTitle.</summary>
    public string Description { get; init; } = string.Empty;
    /// <summary>For ExerciseCompletion: the exercise title (null if the exercise was deleted).</summary>
    public string? ReferenceTitle { get; init; }
    public int BalanceAfter { get; init; }
    public DateTime CreatedAt { get; init; }
}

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
    public int TotalCoins { get; init; }
    public int CurrentStreak { get; init; }
    public int LongestStreak { get; init; }
    /// <summary>Distinct learning-path levels finished, out of all levels.</summary>
    public int CompletedLevels { get; init; }
    public int TotalLevels { get; init; }
    public int ProgressPercent { get; init; }
    public int CorrectAnswers { get; init; }
    public int TotalAnswers { get; init; }
    public int AccuracyPercent { get; init; }
    public List<StudentCourseDto> Courses { get; init; } = [];
    public List<AttemptHistoryDto> RecentAttempts { get; init; } = [];
}

/// <summary>Coin balance with its somoni value and the student's current course debt.</summary>
public record CoinWalletDto
{
    public int Coins { get; init; }
    public decimal SomoniPerCoin { get; init; }
    public decimal SomoniValue { get; init; }
    public decimal SomoniBalance { get; init; }
    public decimal TotalDebt { get; init; }
}

public record ConvertCoinsRequest
{
    /// <summary>Coins to convert; null or 0 converts the whole balance.</summary>
    public int? Coins { get; init; }
}

public record RecordPaymentRequest
{
    public decimal Amount { get; init; }
    public string? Method { get; init; }
    public string? Notes { get; init; }
}

/// <summary>Student profile as visible to the student's teacher or an admin.</summary>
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
    public List<ProfileGroupDto> Groups { get; init; } = [];
    public StudentProgressDto Progress { get; init; } = new();
    /// <summary>Outstanding course debt in somoni; only filled for admins (null for teachers).</summary>
    public decimal? TotalDebt { get; init; }
    public List<ProfileDebtDto>? Debts { get; init; }
}

public record ProfileDebtDto
{
    public Guid PaymentId { get; init; }
    public string CourseTitle { get; init; } = string.Empty;
    public decimal TotalCoursePrice { get; init; }
    public decimal PaidAmount { get; init; }
    public decimal RemainingDebt { get; init; }
    public string Status { get; init; } = string.Empty;
    public DateOnly? PeriodStart { get; init; }
    public DateTime DueDate { get; init; }
}

public record ProfileGroupDto
{
    public Guid GroupId { get; init; }
    public string GroupName { get; init; } = string.Empty;
    public string CourseTitle { get; init; } = string.Empty;
    public string CourseColor { get; init; } = string.Empty;
    /// <summary>The group's CEFR level (A1 … C2).</summary>
    public string Level { get; init; } = string.Empty;
    public string TeacherName { get; init; } = string.Empty;
    public DateTime JoinedAt { get; init; }
}
