using Learning.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Dashboard;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>All dashboard figures are computed from the database; nothing is estimated or invented.</summary>
public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;
    private readonly StudentLearningService _learning;
    private readonly MainCourseFinder _mainCourse;

    public DashboardService(AppDbContext db, StudentLearningService learning, MainCourseFinder mainCourse)
    {
        _mainCourse = mainCourse;
        _db = db;
        _learning = learning;
    }

    public async Task<StudentActivityDto> GetStudentActivityAsync(Guid userId, string? period, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        period = period?.Trim().ToLowerInvariant() switch
        {
            "month" => "month",
            "year" => "year",
            _ => "week"
        };

        var today = DateTime.UtcNow.Date;
        DateTime from, to, prevFrom;
        switch (period)
        {
            case "month":
                from = new DateTime(today.Year, today.Month, 1, 0, 0, 0, DateTimeKind.Utc);
                to = from.AddMonths(1);
                prevFrom = from.AddMonths(-1);
                break;
            case "year":
                from = new DateTime(today.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
                to = from.AddYears(1);
                prevFrom = from.AddYears(-1);
                break;
            default:
                var sinceMonday = ((int)today.DayOfWeek + 6) % 7;
                from = DateTime.SpecifyKind(today.AddDays(-sinceMonday), DateTimeKind.Utc);
                to = from.AddDays(7);
                prevFrom = from.AddDays(-7);
                break;
        }

        // Everything from the start of the previous period, so the comparison needs no second round of queries.
        var lessons = await _db.PathLevelCompletions.AsNoTracking()
            .Where(c => c.StudentId == studentId && c.CompletedAt >= prevFrom && c.CompletedAt < to)
            .Select(c => c.CompletedAt).ToListAsync(ct);
        // Lessons of the admins' courses are learning too, not only the levels of the path.
        lessons.AddRange(await _db.Set<CourseLessonCompletion>().AsNoTracking()
            .Where(c => c.StudentId == studentId && c.CompletedAt >= prevFrom && c.CompletedAt < to)
            .Select(c => c.CompletedAt).ToListAsync(ct));
        int CountIn(List<DateTime> list, DateTime start, DateTime end) => list.Count(d => d >= start && d < end);

        var buckets = new List<ActivityBucketDto>();
        if (period == "year")
        {
            for (var m = from; m < to; m = m.AddMonths(1))
                buckets.Add(Bucket(m.ToString("yyyy-MM"), m <= today, m, m.AddMonths(1)));
        }
        else
        {
            for (var d = from; d < to; d = d.AddDays(1))
                buckets.Add(Bucket(d.ToString("yyyy-MM-dd"), d <= today, d, d.AddDays(1)));
        }

        ActivityBucketDto Bucket(string key, bool isPast, DateTime start, DateTime end)
        {
            var l = CountIn(lessons, start, end);
            return new ActivityBucketDto { Key = key, IsPast = isPast, Lessons = l, Total = l };
        }

        var activeDays = lessons
            .Where(d => d >= from && d < to).Select(d => d.Date).Distinct().Count();

        return new StudentActivityDto
        {
            Period = period,
            From = from.ToString("yyyy-MM-dd"),
            To = to.AddDays(-1).ToString("yyyy-MM-dd"),
            Buckets = buckets,
            Total = buckets.Sum(b => b.Total),
            PreviousTotal = CountIn(lessons, prevFrom, from),
            ActiveDays = activeDays
        };
    }

    public async Task<StudentDashboardDto> GetStudentDashboardAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var progress = await _learning.ComputeProgressAsync(studentId, ct);

        var englishFinished = progress.TotalLevels > 0 && progress.CompletedLevels == progress.TotalLevels;
        return new StudentDashboardDto
        {
            Progress = progress,
            MainCourseId = await _mainCourse.FindAsync(userId, studentId, englishFinished, ct)
        };
    }

    public async Task<AdminDashboardDto> GetAdminDashboardAsync(CancellationToken ct = default) => new()
    {
        StudentsCount = await _db.Students.CountAsync(ct),
        Finance = await GetFinanceSummaryAsync(ct)
    };

    public async Task<SuperAdminOverviewDto> GetSuperAdminOverviewAsync(CancellationToken ct = default) => new()
    {
        AdminsCount = await _db.AdminProfiles.CountAsync(ct),
        StudentsCount = await _db.Students.CountAsync(ct),
        BranchesCount = await _db.Branches.CountAsync(ct),
        Finance = await GetFinanceSummaryAsync(ct)
    };

    public async Task<FinanceSummaryDto> GetFinanceSummaryAsync(CancellationToken ct = default)
    {
        await PaymentService.MarkOverdueAsync(_db, null, ct);

        // Revenue = real money received by admins. Coin conversions and use of prepaid balance are not new money.
        var income = await _db.PaymentTransactions.AsNoTracking()
            .Where(t => t.Source == PaymentSource.Admin)
            .Select(t => new { t.Amount, t.PaidAt })
            .ToListAsync(ct);
        var now = DateTime.UtcNow;
        var debt = await _db.Payments.AsNoTracking().Where(p => p.RemainingDebt > 0 && p.DueDate <= now).SumAsync(p => p.RemainingDebt, ct);
        var pendingTopUps = await _db.Set<TopUpRequest>().CountAsync(r => r.Status == TopUpStatus.Pending, ct);
        var expenses = await _db.Expenses.AsNoTracking()
            .Select(e => new { e.Amount, e.ExpenseDate })
            .ToListAsync(ct);

        var revenue = income.Sum(p => p.Amount);
        var spent = expenses.Sum(e => e.Amount);

        var months = income.Select(p => new DateTime(p.PaidAt.Year, p.PaidAt.Month, 1))
            .Concat(expenses.Select(e => new DateTime(e.ExpenseDate.Year, e.ExpenseDate.Month, 1)))
            .Distinct()
            .OrderBy(m => m)
            .TakeLast(12)
            .ToList();

        var monthly = months.Select(m =>
        {
            var rev = income.Where(p => p.PaidAt.Year == m.Year && p.PaidAt.Month == m.Month).Sum(p => p.Amount);
            var exp = expenses.Where(e => e.ExpenseDate.Year == m.Year && e.ExpenseDate.Month == m.Month).Sum(e => e.Amount);
            return new MonthlyFinanceDto { Month = m.ToString("yyyy-MM"), Revenue = rev, Expenses = exp, Profit = rev - exp };
        }).ToList();

        return new FinanceSummaryDto
        {
            TotalRevenue = revenue,
            TotalExpenses = spent,
            NetProfit = revenue - spent,
            OutstandingDebt = debt,
            PaymentsCount = income.Count,
            PendingTopUps = pendingTopUps,
            ExpensesCount = expenses.Count,
            Monthly = monthly
        };
    }
}
