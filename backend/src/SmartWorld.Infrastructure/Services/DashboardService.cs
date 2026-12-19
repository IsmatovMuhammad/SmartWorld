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

    public async Task<StudentDashboardDto> GetStudentDashboardAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var progress = await _learning.ComputeProgressAsync(studentId, ct);

        var from = DateTime.UtcNow.Date.AddDays(-6);
        var lessonDays = await _db.LessonCompletions
            .Where(c => c.StudentId == studentId && c.CompletedAt >= from)
            .Select(c => c.CompletedAt)
            .ToListAsync(ct);
        var exerciseDays = await _db.ExerciseAttempts
            .Where(a => a.StudentId == studentId && a.CompletedAt >= from)
            .Select(a => a.CompletedAt)
            .ToListAsync(ct);

        var activity = Enumerable.Range(0, 7)
            .Select(i => from.AddDays(i))
            .Select(day => new ActivityPointDto
            {
                Date = day.ToString("yyyy-MM-dd"),
                LessonsCompleted = lessonDays.Count(d => d.Date == day),
                ExercisesSubmitted = exerciseDays.Count(d => d.Date == day)
            })
            .ToList();

        var actor = new Actor(userId, Roles.Student, null, null);
        var schedules = await _records.GetSchedulesAsync(actor, ct);
        var homework = await _records.GetHomeworkAsync(actor, ct);

        return new StudentDashboardDto
        {
            Progress = progress,
            Activity = activity,
            UpcomingClasses = schedules.Take(5).ToList(),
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
        var attempts = _db.ExerciseAttempts.Where(a => a.Exercise.TeacherId == teacherId);
        var attemptsCount = await attempts.CountAsync(ct);
        var avg = attemptsCount == 0 ? 0 : await attempts.AverageAsync(a => a.ScorePercent, ct);

        return new TeacherDashboardDto
        {
            GroupsCount = await _db.Groups.CountAsync(g => g.TeacherId == teacherId, ct),
            StudentsCount = await _db.GroupStudents.Where(gs => gs.IsActive && gs.Group.TeacherId == teacherId)
                .Select(gs => gs.StudentId).Distinct().CountAsync(ct),
            ExercisesCount = await _db.Exercises.CountAsync(e => e.TeacherId == teacherId, ct),
            QuestionsCount = await _db.Questions.CountAsync(q => q.Exercise.TeacherId == teacherId, ct),
            AttemptsCount = attemptsCount,
            AverageScorePercent = (int)Math.Round(avg),
            RecentAttempts = await attempts
                .OrderByDescending(a => a.CompletedAt)
                .Take(8)
                .Select(a => new RecentAttemptDto
                {
                    StudentName = a.Student.FirstName + " " + a.Student.LastName,
                    ExerciseTitle = a.Exercise.Title,
                    ScorePercent = a.ScorePercent,
                    IsPassed = a.IsPassed,
                    CompletedAt = a.CompletedAt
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
        LessonsCount = await _db.Lessons.CountAsync(ct),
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
        ExercisesCount = await _db.Exercises.CountAsync(ct),
        Finance = await GetFinanceSummaryAsync(ct)
    };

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
