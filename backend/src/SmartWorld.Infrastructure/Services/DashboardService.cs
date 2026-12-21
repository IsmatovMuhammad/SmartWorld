using SmartWorld.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Dashboard;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>All dashboard figures are computed from the database; nothing is estimated or invented.</summary>
public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;
    private readonly StudentLearningService _learning;
    private readonly IRecordsService _records;

    public DashboardService(AppDbContext db, StudentLearningService learning, IRecordsService records)
    {
        _db = db;
        _learning = learning;
        _records = records;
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
        var homework = await _db.HomeworkSubmissions.AsNoTracking()
            .Where(s => s.StudentId == studentId && s.SubmittedAt >= prevFrom && s.SubmittedAt < to)
            .Select(s => s.SubmittedAt).ToListAsync(ct);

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
            var h = CountIn(homework, start, end);
            return new ActivityBucketDto { Key = key, IsPast = isPast, Lessons = l, Homework = h, Total = l + h };
        }

        var activeDays = lessons.Concat(homework)
            .Where(d => d >= from && d < to).Select(d => d.Date).Distinct().Count();

        return new StudentActivityDto
        {
            Period = period,
            From = from.ToString("yyyy-MM-dd"),
            To = to.AddDays(-1).ToString("yyyy-MM-dd"),
            Buckets = buckets,
            Total = buckets.Sum(b => b.Total),
            PreviousTotal = CountIn(lessons, prevFrom, from) + CountIn(homework, prevFrom, from),
            ActiveDays = activeDays
        };
    }

    public async Task<StudentDashboardDto> GetStudentDashboardAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var progress = await _learning.ComputeProgressAsync(studentId, ct);

        var actor = new Actor(userId, Roles.Student, null, null);
        var homework = await _records.GetHomeworkAsync(actor, ct);

        return new StudentDashboardDto
        {
            Progress = progress,
            PendingHomework = homework
                .Where(h => h.Status == "Assigned" && h.DueDate >= DateTime.UtcNow.Date)
                .OrderBy(h => h.DueDate)
                .Take(5)
                .ToList()
        };
    }

    public async Task<TeacherDashboardDto> GetTeacherDashboardAsync(Guid userId, CancellationToken ct = default)
    {
        var teacherId = await GetTeacherIdAsync(_db, userId, ct);
        var homework = _db.Homeworks.Where(h => h.TeacherId == teacherId);
        var submissions = _db.HomeworkSubmissions.Where(x => x.Homework.TeacherId == teacherId);
        var toReview = new[] { HomeworkSubmissionStatus.Submitted, HomeworkSubmissionStatus.Late };

        return new TeacherDashboardDto
        {
            GroupsCount = await _db.Groups.CountAsync(g => g.TeacherId == teacherId, ct),
            StudentsCount = await _db.GroupStudents.Where(gs => gs.IsActive && gs.Group.TeacherId == teacherId)
                .Select(gs => gs.StudentId).Distinct().CountAsync(ct),
            HomeworkCount = await homework.CountAsync(ct),
            ToReviewCount = await submissions.CountAsync(x => toReview.Contains(x.Status), ct),
            GradedCount = await submissions.CountAsync(x => x.Status == HomeworkSubmissionStatus.Graded, ct),
            RecentSubmissions = await submissions
                .OrderByDescending(x => x.SubmittedAt)
                .Take(8)
                .Select(x => new RecentSubmissionDto
                {
                    StudentName = x.Student.FirstName + " " + x.Student.LastName,
                    HomeworkTitle = x.Homework.Title,
                    Status = x.Status.ToString(),
                    Score = x.Score,
                    MaxScore = x.Homework.MaxScore,
                    SubmittedAt = x.SubmittedAt
                })
                .ToListAsync(ct)
        };
    }

    public async Task<AdminDashboardDto> GetAdminDashboardAsync(CancellationToken ct = default) => new()
    {
        StudentsCount = await _db.Students.CountAsync(ct),
        TeachersCount = await _db.Teachers.CountAsync(ct),
        GroupsCount = await _db.Groups.CountAsync(ct),
        CoursesCount = await _db.Courses.CountAsync(ct),
        Finance = await GetFinanceSummaryAsync(ct)
    };

    public async Task<SuperAdminOverviewDto> GetSuperAdminOverviewAsync(CancellationToken ct = default) => new()
    {
        AdminsCount = await _db.AdminProfiles.CountAsync(ct),
        TeachersCount = await _db.Teachers.CountAsync(ct),
        StudentsCount = await _db.Students.CountAsync(ct),
        GroupsCount = await _db.Groups.CountAsync(ct),
        CoursesCount = await _db.Courses.CountAsync(ct),
        BranchesCount = await _db.Branches.CountAsync(ct),
        Branches = await GetBranchGroupsAsync(ct),
        Finance = await GetFinanceSummaryAsync(ct)
    };

    private async Task<List<BranchGroupsDto>> GetBranchGroupsAsync(CancellationToken ct)
    {
        var branches = await _db.Branches.AsNoTracking().OrderBy(b => b.Name).Select(b => new { b.Id, b.Name }).ToListAsync(ct);
        var groups = await _db.Groups.AsNoTracking().GroupBy(g => g.BranchId).Select(x => new { x.Key, Count = x.Count() }).ToListAsync(ct);
        var courses = await _db.Courses.AsNoTracking().GroupBy(c => c.BranchId).Select(x => new { x.Key, Count = x.Count() }).ToListAsync(ct);
        int G(Guid? id) => groups.FirstOrDefault(x => x.Key == id)?.Count ?? 0;
        int C(Guid? id) => courses.FirstOrDefault(x => x.Key == id)?.Count ?? 0;

        return branches.Select(b => new BranchGroupsDto { BranchId = b.Id, Name = b.Name, GroupsCount = G(b.Id), CoursesCount = C(b.Id) }).ToList();
    }

    public async Task<FinanceSummaryDto> GetFinanceSummaryAsync(CancellationToken ct = default)
    {
        await PaymentService.SyncAsync(_db, null, ct);

        // Revenue = real money received by admins. Coin conversions and use of prepaid balance are not new money.
        var income = await _db.PaymentTransactions.AsNoTracking()
            .Where(t => t.Source == PaymentSource.Admin)
            .Select(t => new { t.Amount, t.PaidAt })
            .ToListAsync(ct);
        var now = DateTime.UtcNow;
        var debt = await _db.Payments.AsNoTracking().Where(p => p.RemainingDebt > 0 && p.DueDate <= now).SumAsync(p => p.RemainingDebt, ct);
        var paymentsCount = await _db.Payments.CountAsync(ct);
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
            PaymentsCount = paymentsCount,
            ExpensesCount = expenses.Count,
            Monthly = monthly
        };
    }
}
