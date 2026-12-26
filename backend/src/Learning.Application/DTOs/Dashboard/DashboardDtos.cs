using Learning.Application.DTOs.Learning;

namespace Learning.Application.DTOs.Dashboard;

/// <summary>One point of the student's activity chart: a day (week, month) or a month (year).</summary>
public record ActivityBucketDto
{
    /// <summary>yyyy-MM-dd for a day, yyyy-MM for a month.</summary>
    public string Key { get; init; } = string.Empty;
    /// <summary>False for days that have not come yet: the chart leaves them empty.</summary>
    public bool IsPast { get; init; } = true;
    public int Lessons { get; init; }
    public int Total { get; init; }
}

public record StudentActivityDto
{
    /// <summary>week, month or year.</summary>
    public string Period { get; init; } = "week";
    public string From { get; init; } = string.Empty;
    public string To { get; init; } = string.Empty;
    public List<ActivityBucketDto> Buckets { get; init; } = [];
    public int Total { get; init; }
    /// <summary>The same amount of time just before (last week, last month, last year), for comparison.</summary>
    public int PreviousTotal { get; init; }
    public int ActiveDays { get; init; }
}

public record StudentDashboardDto
{
    public StudentProgressDto Progress { get; init; } = new();
    /// <summary>The course the student is studying the most lately. Null when no course of an admin leads; the page then opens the most studied one.</summary>
    public Guid? MainCourseId { get; init; }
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
    /// <summary>How many times an admin received money.</summary>
    public int PaymentsCount { get; init; }
    /// <summary>Top-up requests that wait for an admin.</summary>
    public int PendingTopUps { get; init; }
    public int ExpensesCount { get; init; }
    public List<MonthlyFinanceDto> Monthly { get; init; } = [];
}

public record AdminDashboardDto
{
    public int StudentsCount { get; init; }
    public FinanceSummaryDto Finance { get; init; } = new();
}

public record SuperAdminOverviewDto
{
    public int AdminsCount { get; init; }
    public int StudentsCount { get; init; }
    public int BranchesCount { get; init; }
    public FinanceSummaryDto Finance { get; init; } = new();
}
