using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.DTOs.Records;

namespace SmartWorld.Application.DTOs.Dashboard;

public record ActivityPointDto
{
    public string Date { get; init; } = string.Empty;
    public int LessonsCompleted { get; init; }
    public int ExercisesSubmitted { get; init; }
}

public record StudentDashboardDto
{
    public StudentProgressDto Progress { get; init; } = new();
    public List<ActivityPointDto> Activity { get; init; } = [];
    public List<ScheduleRecordDto> UpcomingClasses { get; init; } = [];
    public List<HomeworkRecordDto> PendingHomework { get; init; } = [];
}

public record TeacherDashboardDto
{
    public int GroupsCount { get; init; }
    public int StudentsCount { get; init; }
    public int ExercisesCount { get; init; }
    public int QuestionsCount { get; init; }
    public int AttemptsCount { get; init; }
    public int AverageScorePercent { get; init; }
    public List<RecentAttemptDto> RecentAttempts { get; init; } = [];
}

public record RecentAttemptDto
{
    public string StudentName { get; init; } = string.Empty;
    public string ExerciseTitle { get; init; } = string.Empty;
    public decimal ScorePercent { get; init; }
    public bool IsPassed { get; init; }
    public DateTime CompletedAt { get; init; }
}

public record MonthlyFinanceDto
{
    public string Month { get; init; } = string.Empty;
    public decimal Revenue { get; init; }
    public decimal Expenses { get; init; }
    public decimal Profit { get; init; }
}

public record FinanceSummaryDto
{
    public decimal TotalRevenue { get; init; }
    public decimal TotalExpenses { get; init; }
    public decimal NetProfit { get; init; }
    public decimal OutstandingDebt { get; init; }
    public int PaymentsCount { get; init; }
    public int ExpensesCount { get; init; }
    public List<MonthlyFinanceDto> Monthly { get; init; } = [];
}

public record AdminDashboardDto
{
    public int StudentsCount { get; init; }
    public int TeachersCount { get; init; }
    public int GroupsCount { get; init; }
    public int CoursesCount { get; init; }
    public int LessonsCount { get; init; }
    public FinanceSummaryDto Finance { get; init; } = new();
}

public record SuperAdminOverviewDto
{
    public int AdminsCount { get; init; }
    public int TeachersCount { get; init; }
    public int StudentsCount { get; init; }
    public int GroupsCount { get; init; }
    public int CoursesCount { get; init; }
    public int BranchesCount { get; init; }
    public int ExercisesCount { get; init; }
    public FinanceSummaryDto Finance { get; init; } = new();
}
