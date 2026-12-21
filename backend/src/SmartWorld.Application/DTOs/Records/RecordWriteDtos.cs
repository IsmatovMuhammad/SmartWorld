namespace SmartWorld.Application.DTOs.Records;

// Requests and views used to create and change records (attendance, homework, exams,
// messages, schedules and expenses).

// ---------- Homework ----------

public record HomeworkRequest
{
    public Guid GroupId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? Description { get; init; }
    public DateTime DueDate { get; init; }
    public int MaxScore { get; init; } = 100;
    /// <summary>Levels of the homework. Null keeps the current ones, an empty list removes them.</summary>
    public List<HomeworkLevelInput>? Levels { get; init; }
}

public record HomeworkLevelInput
{
    /// <summary>Existing level id; empty for a new level.</summary>
    public string? Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public List<HomeworkQuestionInput> Questions { get; init; } = [];
}

public record HomeworkQuestionInput
{
    /// <summary>Existing question id; empty for a new question.</summary>
    public string? Id { get; init; }
    public string Prompt { get; init; } = string.Empty;
    /// <summary>The right answer. Several accepted answers can be separated by ';'.</summary>
    public string CorrectAnswer { get; init; } = string.Empty;
}

public record HomeworkSubmissionDto
{
    /// <summary>Null when the student has not submitted yet.</summary>
    public Guid? Id { get; init; }
    public Guid StudentId { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public string? AnswerText { get; init; }
    public int LevelsDone { get; init; }
    public int LevelsTotal { get; init; }
    public int CorrectAnswers { get; init; }
    public int TotalQuestions { get; init; }
    /// <summary>Every level with the student's answers, for the teacher.</summary>
    public List<HomeworkLevelResultDto> Levels { get; init; } = [];
    public DateTime? SubmittedAt { get; init; }
    public int? Score { get; init; }
    public string? TeacherFeedback { get; init; }
    public string Status { get; init; } = "Assigned";
}

public record HomeworkSubmissionsDto
{
    public Guid HomeworkId { get; init; }
    public string Title { get; init; } = string.Empty;
    public int MaxScore { get; init; }
    public DateTime DueDate { get; init; }
    public int LevelsTotal { get; init; }
    public List<HomeworkSubmissionDto> Students { get; init; } = [];
}

public record GradeHomeworkRequest
{
    public int Score { get; init; }
    public string? Feedback { get; init; }
}

public record SubmitHomeworkRequest
{
    public string AnswerText { get; init; } = string.Empty;
}

public record HomeworkLevelResultDto
{
    public string LevelId { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public bool Completed { get; init; }
    public int Correct { get; init; }
    public int Total { get; init; }
    public List<HomeworkAnswerItemDto> Items { get; init; } = [];
}

public record HomeworkAnswerItemDto
{
    public string Prompt { get; init; } = string.Empty;
    public string? Given { get; init; }
    public string CorrectAnswer { get; init; } = string.Empty;
    public bool IsCorrect { get; init; }
}

public record SubmitLevelRequest
{
    /// <summary>Answers to the questions of the level, by question id.</summary>
    public Dictionary<string, string> Answers { get; init; } = [];
}

// ---------- Exams ----------

public record ExamRequest
{
    public Guid GroupId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string Type { get; init; } = "Midterm";
    public int DurationMinutes { get; init; } = 60;
    public decimal PassingScorePercent { get; init; } = 60m;
    public DateTime ScheduledAt { get; init; }
}

public record ExamResultRowDto
{
    public Guid StudentId { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public decimal? Score { get; init; }
    public decimal? MaxScore { get; init; }
    public decimal? Percentage { get; init; }
    public bool? IsPassed { get; init; }
    public string? Remarks { get; init; }
}

public record ExamResultsDto
{
    public Guid ExamId { get; init; }
    public string Title { get; init; } = string.Empty;
    public decimal PassingScorePercent { get; init; }
    public List<ExamResultRowDto> Students { get; init; } = [];
}

public record SaveExamResultsRequest
{
    public decimal MaxScore { get; init; } = 100m;
    public List<SaveExamResultEntry> Results { get; init; } = [];
}

public record SaveExamResultEntry
{
    public Guid StudentId { get; init; }
    /// <summary>Null leaves the student without a result.</summary>
    public decimal? Score { get; init; }
    public string? Remarks { get; init; }
}

// ---------- Expenses ----------

public record ExpenseRequest
{
    public string Title { get; init; } = string.Empty;
    public string Category { get; init; } = "Other";
    public decimal Amount { get; init; }
    public DateTime ExpenseDate { get; init; }
    public string? Description { get; init; }
    public Guid? BranchId { get; init; }
}
