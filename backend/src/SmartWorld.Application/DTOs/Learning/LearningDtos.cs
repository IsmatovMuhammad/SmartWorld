namespace SmartWorld.Application.DTOs.Learning;

// ---------- Teacher: exercises & questions ----------

public record ExerciseRequest
{
    public string Title { get; init; } = string.Empty;
    public string CefrLevel { get; init; } = "A1";
    public string? Description { get; init; }
    public bool IsPublished { get; init; } = true;
}

public record QuestionRequest
{
    public string? PromptRu { get; init; }
    public string? PromptTg { get; init; }
    /// <summary>English answer. Several accepted answers may be separated by ';'.</summary>
    public string CorrectAnswer { get; init; } = string.Empty;
}

public record TeacherQuestionDto
{
    public Guid Id { get; init; }
    public int OrderIndex { get; init; }
    public string? PromptRu { get; init; }
    public string? PromptTg { get; init; }
    public string CorrectAnswer { get; init; } = string.Empty;
}

public record TeacherExerciseDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CefrLevel { get; init; } = string.Empty;
    public string? Description { get; init; }
    public bool IsPublished { get; init; }
    public int AttemptsCount { get; init; }
    public DateTime CreatedAt { get; init; }
    public List<TeacherQuestionDto> Questions { get; init; } = [];
}

// ---------- Student: exercises ----------

public record StudentExerciseSummaryDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CefrLevel { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string TeacherName { get; init; } = string.Empty;
    public int QuestionsCount { get; init; }
    public int AttemptsCount { get; init; }
    public decimal? BestScorePercent { get; init; }
    public bool IsCompleted { get; init; }
}

/// <summary>Question shown to a student while taking an exercise: never contains the answer.</summary>
public record StudentQuestionDto
{
    public Guid Id { get; init; }
    public int OrderIndex { get; init; }
    public string? PromptRu { get; init; }
    public string? PromptTg { get; init; }
}

public record StudentExerciseDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CefrLevel { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string TeacherName { get; init; } = string.Empty;
    public decimal PassThresholdPercent { get; init; }
    public bool IsCompleted { get; init; }
    public List<StudentQuestionDto> Questions { get; init; } = [];
}

public record SubmitAnswerItem
{
    public Guid QuestionId { get; init; }
    public string Answer { get; init; } = string.Empty;
}

public record SubmitExerciseRequest
{
    public List<SubmitAnswerItem> Answers { get; init; } = [];
}

public record AnswerResultDto
{
    public Guid QuestionId { get; init; }
    public string GivenAnswer { get; init; } = string.Empty;
    public string CorrectAnswer { get; init; } = string.Empty;
    public bool IsCorrect { get; init; }
}

public record ExerciseResultDto
{
    public Guid AttemptId { get; init; }
    public int TotalQuestions { get; init; }
    public int CorrectAnswers { get; init; }
    public decimal ScorePercent { get; init; }
    public bool IsPassed { get; init; }
    public int CoinsAwarded { get; init; }
    public int TotalCoins { get; init; }
    public int CurrentStreak { get; init; }
    public List<AnswerResultDto> Answers { get; init; } = [];
}

// ---------- Student: courses & progress ----------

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
    public int TotalLessons { get; init; }
    public int CompletedLessons { get; init; }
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

public record AttemptHistoryDto
{
    public Guid Id { get; init; }
    public Guid ExerciseId { get; init; }
    public string ExerciseTitle { get; init; } = string.Empty;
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
    public int CompletedLessons { get; init; }
    public int TotalLessons { get; init; }
    public int CompletedExercises { get; init; }
    public int TotalExercises { get; init; }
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
    public List<ProfileGroupDto> Groups { get; init; } = [];
    public AttendanceSummaryDto Attendance { get; init; } = new();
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

public record AttendanceSummaryDto
{
    public int Total { get; init; }
    public int Present { get; init; }
    public int Absent { get; init; }
    public int Late { get; init; }
    public int Excused { get; init; }
}
