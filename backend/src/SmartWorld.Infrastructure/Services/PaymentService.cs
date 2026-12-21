using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Enums;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Monthly tuition billing.
/// <list type="bullet">
/// <item>Course.Price is the MONTHLY fee; a course lasts Course.DurationMonths months.</item>
/// <item>Every active group member gets one invoice per month, starting on the day they joined
///       (or the group start date, if later). The invoice is due on its first day + Billing.GraceDays.</item>
/// <item>A debtor is a student with an unpaid invoice whose due date has come.</item>
/// <item>Money from an admin pays the oldest invoices first; any extra is kept as prepaid somoni balance
///       and used automatically for the next invoices. Coins can also be converted into somoni.</item>
/// </list>
/// </summary>
public class PaymentService : IPaymentService
{
    public const string SomoniPerCoinKey = "Coins.SomoniPerCoin";
    public const decimal DefaultSomoniPerCoin = 2m;
    public const string GraceDaysKey = "Billing.GraceDays";
    public const int DefaultGraceDays = 0;

    private static readonly SemaphoreSlim SyncLock = new(1, 1);

    private readonly AppDbContext _db;

    public PaymentService(AppDbContext db) => _db = db;

    // ===================== Settings =====================

    /// <summary>The configurable conversion rate (somoni per coin); falls back to the default.</summary>
    public static async Task<decimal> GetRateAsync(AppDbContext db, CancellationToken ct)
    {
        var raw = await db.SystemSettings.AsNoTracking().Where(s => s.Key == SomoniPerCoinKey).Select(s => s.Value).FirstOrDefaultAsync(ct);
        return decimal.TryParse(raw, NumberStyles.Number, CultureInfo.InvariantCulture, out var rate) && rate > 0 ? rate : DefaultSomoniPerCoin;
    }

    public static async Task<int> GetGraceDaysAsync(AppDbContext db, CancellationToken ct)
    {
        var raw = await db.SystemSettings.AsNoTracking().Where(s => s.Key == GraceDaysKey).Select(s => s.Value).FirstOrDefaultAsync(ct);
        return int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var days) && days is >= 0 and <= 31 ? days : DefaultGraceDays;
    }

    // ===================== Enrollment & invoice generation =====================

    /// <summary>Records that the student studies the course (once per student and course). Does not save.</summary>
    public static async Task EnsureEnrollmentAsync(AppDbContext db, Guid studentId, Course course, CancellationToken ct)
    {
        if (await db.StudentCourseEnrollments.AnyAsync(e => e.StudentId == studentId && e.CourseId == course.Id, ct)) return;
        db.StudentCourseEnrollments.Add(new StudentCourseEnrollment
        {
            StudentId = studentId,
            CourseId = course.Id,
            EnrolledAt = DateTime.UtcNow,
            AgreedPrice = course.Price
        });
    }

    public Task SyncInvoicesAsync(CancellationToken ct = default) => SyncAsync(_db, null, ct);

    /// <summary>
    /// Creates every missing monthly invoice up to today (idempotent) and marks unpaid invoices whose due
    /// date has passed as Overdue. Pass a student id to limit the work to one student.
    /// </summary>
    public static async Task SyncAsync(AppDbContext db, Guid? studentId, CancellationToken ct)
    {
        await SyncLock.WaitAsync(ct);
        try
        {
            var today = Today;
            var grace = await GetGraceDaysAsync(db, ct);

            var query = db.GroupStudents.AsNoTracking()
                .Where(gs => gs.Student.IsActive && gs.Group.IsActive && gs.Group.Course.Price > 0);
            if (studentId != null) query = query.Where(gs => gs.StudentId == studentId);

            var memberships = await query.Select(gs => new
            {
                gs.StudentId,
                gs.GroupId,
                gs.JoinedAt,
                gs.LeftAt,
                gs.IsActive,
                GroupStart = gs.Group.StartDate,
                GroupEnd = gs.Group.EndDate,
                BranchId = gs.Group.BranchId ?? gs.Student.BranchId,
                gs.Group.CourseId,
                gs.Group.Course.Price,
                gs.Group.Course.DurationMonths
            }).ToListAsync(ct);

            if (memberships.Count > 0)
            {
                var ids = memberships.Select(m => m.StudentId).Distinct().ToList();
                // Include cancelled (soft-deleted) invoices so a cancelled month is never billed again.
                var existing = (await db.Payments.IgnoreQueryFilters().AsNoTracking()
                        .Where(p => ids.Contains(p.StudentId) && p.PeriodStart != null)
                        .Select(p => new { p.StudentId, p.GroupId, p.PeriodStart })
                        .ToListAsync(ct))
                    .Select(x => (x.StudentId, x.GroupId, x.PeriodStart!.Value))
                    .ToHashSet();

                var created = new List<Payment>();
                foreach (var m in memberships)
                {
                    // Members who left are billed only for months that started before they left.
                    DateOnly lastBillable;
                    if (m.IsActive) lastBillable = today;
                    else if (m.LeftAt is { } left) lastBillable = DateOnly.FromDateTime(left).AddDays(-1);
                    else continue;
                    if (m.GroupEnd is { } end && end < lastBillable) lastBillable = end;

                    var anchor = DateOnly.FromDateTime(m.JoinedAt);
                    if (m.GroupStart > anchor) anchor = m.GroupStart;

                    var months = Math.Max(1, m.DurationMonths);
                    for (var k = 0; k < months; k++)
                    {
                        var start = anchor.AddMonths(k);
                        if (start > lastBillable) break;
                        var key = (m.StudentId, (Guid?)m.GroupId, start);
                        if (!existing.Add(key)) continue;

                        created.Add(new Payment
                        {
                            StudentId = m.StudentId,
                            CourseId = m.CourseId,
                            GroupId = m.GroupId,
                            BranchId = m.BranchId,
                            PeriodStart = start,
                            PeriodEnd = anchor.AddMonths(k + 1).AddDays(-1),
                            TotalCoursePrice = m.Price,
                            PaidAmount = 0,
                            RemainingDebt = m.Price,
                            DueDate = start.AddDays(grace).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
                            Method = PaymentMethod.Cash,
                            Status = PaymentStatus.Unpaid,
                            ReceiptNumber = NewReceiptNumber("INV", start),
                            Notes = $"Monthly fee {k + 1}/{months}"
                        });
                    }
                }

                if (created.Count > 0)
                {
                    db.Payments.AddRange(created);

                    // Prepaid somoni balance pays the new invoices right away (oldest first).
                    var payerIds = created.Select(p => p.StudentId).Distinct().ToList();
                    var payers = await db.Students.Where(s => payerIds.Contains(s.Id) && s.SomoniBalance > 0).ToListAsync(ct);
                    foreach (var student in payers)
                    {
                        foreach (var p in created.Where(p => p.StudentId == student.Id).OrderBy(p => p.DueDate))
                        {
                            if (student.SomoniBalance <= 0) break;
                            var used = Math.Min(student.SomoniBalance, p.RemainingDebt);
                            Apply(db, p, used, PaymentSource.Balance, PaymentMethod.Cash, null, "Paid from prepaid balance");
                            student.SomoniBalance -= used;
                        }
                    }

                    try
                    {
                        await db.SaveChangesAsync(ct);
                    }
                    catch (DbUpdateException)
                    {
                        // Another instance created the same month concurrently; the unique index protects us.
                        db.ChangeTracker.Clear();
                    }
                }
            }

            // Unpaid invoices whose due date is over become Overdue.
            var todayStart = today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            var overdue = db.Payments.Where(p => p.RemainingDebt > 0 && p.DueDate < todayStart && p.Status != PaymentStatus.Overdue);
            if (studentId != null) overdue = overdue.Where(p => p.StudentId == studentId);
            await overdue.ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, PaymentStatus.Overdue), ct);
        }
        finally
        {
            SyncLock.Release();
        }
    }

    private static string NewReceiptNumber(string prefix, DateOnly date) =>
        $"{prefix}-{date:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

    /// <summary>Applies money to one invoice and records the transaction. Does not save.</summary>
    private static void Apply(AppDbContext db, Payment p, decimal amount, PaymentSource source, PaymentMethod method, Guid? byUserId, string? notes)
    {
        if (amount <= 0) return;
        var now = DateTime.UtcNow;
        p.PaidAmount += amount;
        p.RemainingDebt = Math.Max(0, p.RemainingDebt - amount);
        p.PaidAt = now;
        if (source == PaymentSource.Admin) p.Method = method;
        p.Status = p.RemainingDebt == 0
            ? PaymentStatus.Paid
            : p.DueDate < Today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) ? PaymentStatus.Overdue : PaymentStatus.PartiallyPaid;

        db.PaymentTransactions.Add(new PaymentTransaction
        {
            StudentId = p.StudentId,
            PaymentId = p.Id,
            Amount = amount,
            Source = source,
            Method = method,
            PaidAt = now,
            RecordedByUserId = byUserId,
            Notes = notes
        });
    }

    /// <summary>Pays open invoices oldest-first; returns what was left over. Does not save.</summary>
    private static decimal PayOldestFirst(AppDbContext db, IEnumerable<Payment> open, decimal amount, PaymentSource source, PaymentMethod method, Guid? byUserId, string? notes)
    {
        foreach (var p in open.OrderBy(p => p.DueDate))
        {
            if (amount <= 0) break;
            var used = Math.Min(amount, p.RemainingDebt);
            Apply(db, p, used, source, method, byUserId, notes);
            amount -= used;
        }
        return amount;
    }

    private static void AddToBalance(AppDbContext db, Student student, decimal amount, PaymentSource source, PaymentMethod method, Guid? byUserId, string? notes)
    {
        if (amount <= 0) return;
        student.SomoniBalance += amount;
        db.PaymentTransactions.Add(new PaymentTransaction
        {
            StudentId = student.Id,
            PaymentId = null,
            Amount = amount,
            Source = source,
            Method = method,
            PaidAt = DateTime.UtcNow,
            RecordedByUserId = byUserId,
            Notes = notes ?? "Prepaid balance"
        });
    }

    private static PaymentMethod ParseMethod(string? method) =>
        Enum.TryParse<PaymentMethod>(method, true, out var m) && Enum.IsDefined(m) ? m : PaymentMethod.Cash;

    private static decimal ValidAmount(decimal amount)
    {
        if (amount <= 0) throw ValidationException.Field("Amount", "amount_positive", "Amount must be greater than zero.");
        if (amount > 1_000_000) throw ValidationException.Field("Amount", "amount_too_large", "Amount is too large.");
        return Math.Round(amount, 2);
    }

    // ===================== Student: coin wallet =====================

    public async Task<CoinWalletDto> GetCoinWalletAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        await SyncAsync(_db, studentId, ct);
        return await BuildWalletAsync(studentId, ct);
    }

    private async Task<CoinWalletDto> BuildWalletAsync(Guid studentId, CancellationToken ct)
    {
        var s = await _db.Students.AsNoTracking().Where(x => x.Id == studentId).Select(x => new { x.TotalCoins, x.SomoniBalance }).FirstAsync(ct);
        var rate = await GetRateAsync(_db, ct);
        var debt = await _db.Payments.AsNoTracking().Where(p => p.StudentId == studentId).SumAsync(p => p.RemainingDebt, ct);
        return new CoinWalletDto { Coins = s.TotalCoins, SomoniPerCoin = rate, SomoniValue = s.TotalCoins * rate, SomoniBalance = s.SomoniBalance, TotalDebt = debt };
    }

    public async Task<CoinWalletDto> ConvertCoinsAsync(Guid userId, ConvertCoinsRequest request, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        await SyncAsync(_db, studentId, ct);
        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);

        var coins = request.Coins is > 0 ? request.Coins.Value : student.TotalCoins;
        if (coins <= 0) throw new ConflictException("You have no coins to convert.", "no_coins");
        if (coins > student.TotalCoins) throw new ConflictException("Not enough coins.", "not_enough_coins");

        var rate = await GetRateAsync(_db, ct);
        var somoni = coins * rate;

        student.TotalCoins -= coins;
        _db.CoinTransactions.Add(new CoinTransaction
        {
            StudentId = studentId,
            Amount = -coins,
            Type = CoinTransactionType.ConvertedToSomoni,
            Description = $"Converted {coins} coins to {somoni.ToString("0.##", CultureInfo.InvariantCulture)} somoni (rate {rate.ToString("0.##", CultureInfo.InvariantCulture)}).",
            BalanceAfter = student.TotalCoins
        });

        var open = await _db.Payments.Where(p => p.StudentId == studentId && p.RemainingDebt > 0).ToListAsync(ct);
        var left = PayOldestFirst(_db, open, somoni, PaymentSource.Coins, PaymentMethod.Cash, userId, $"{coins} coins");
        AddToBalance(_db, student, left, PaymentSource.Coins, PaymentMethod.Cash, userId, $"{coins} coins");

        await _db.SaveChangesAsync(ct);
        return await BuildWalletAsync(studentId, ct);
    }

    // ===================== Admin: take money =====================

    public async Task<PaymentRecordDto> RecordPaymentAsync(Guid paymentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default)
    {
        var amount = ValidAmount(request.Amount);
        var p = await _db.Payments.FirstOrDefaultAsync(x => x.Id == paymentId, ct) ?? throw new NotFoundException("Payment", paymentId);
        if (p.RemainingDebt <= 0) throw new ConflictException("This invoice is already paid.", "already_paid");

        var method = ParseMethod(request.Method);
        var notes = Optional(request.Notes, 500);
        var used = Math.Min(amount, p.RemainingDebt);
        Apply(_db, p, used, PaymentSource.Admin, method, actor.UserId, notes);

        // Anything above this invoice goes to the student's other debts, then to prepaid balance.
        var extra = amount - used;
        if (extra > 0)
        {
            var student = await _db.Students.FirstAsync(s => s.Id == p.StudentId, ct);
            var others = await _db.Payments.Where(x => x.StudentId == p.StudentId && x.Id != p.Id && x.RemainingDebt > 0).ToListAsync(ct);
            extra = PayOldestFirst(_db, others, extra, PaymentSource.Admin, method, actor.UserId, notes);
            AddToBalance(_db, student, extra, PaymentSource.Admin, method, actor.UserId, notes);
        }

        Audit(_db, actor, "RecordPayment", "Payment", p.Id, new { amount, method = method.ToString() });
        await _db.SaveChangesAsync(ct);
        return (await QueryInvoices(_db.Payments.Where(x => x.Id == p.Id), ct)).Single();
    }

    public async Task<StudentPaymentResultDto> RecordStudentPaymentAsync(Guid studentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default)
    {
        var amount = ValidAmount(request.Amount);
        if (!await _db.Students.AnyAsync(s => s.Id == studentId, ct)) throw new NotFoundException("Student", studentId);
        await SyncAsync(_db, studentId, ct);

        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
        var method = ParseMethod(request.Method);
        var notes = Optional(request.Notes, 500);

        var open = await _db.Payments.Where(p => p.StudentId == studentId && p.RemainingDebt > 0).ToListAsync(ct);
        var left = PayOldestFirst(_db, open, amount, PaymentSource.Admin, method, actor.UserId, notes);
        AddToBalance(_db, student, left, PaymentSource.Admin, method, actor.UserId, notes);

        Audit(_db, actor, "RecordStudentPayment", "Student", studentId, new { amount, method = method.ToString(), toBalance = left });
        await _db.SaveChangesAsync(ct);

        return new StudentPaymentResultDto
        {
            Received = amount,
            AppliedToDebt = amount - left,
            AddedToBalance = left,
            RemainingDebt = await _db.Payments.Where(p => p.StudentId == studentId).SumAsync(p => p.RemainingDebt, ct),
            SomoniBalance = student.SomoniBalance
        };
    }

    // ===================== Lists =====================

    private static async Task<List<PaymentRecordDto>> QueryInvoices(IQueryable<Payment> source, CancellationToken ct)
    {
        var rows = await source.AsNoTracking()
            .OrderByDescending(p => p.DueDate).ThenBy(p => p.Student.FirstName)
            .Select(p => new
            {
                p.Id, p.ReceiptNumber, p.StudentId,
                StudentName = p.Student.FirstName + " " + p.Student.LastName,
                CourseTitle = p.Course.Title,
                GroupName = p.Group != null ? p.Group.Name : null,
                p.PeriodStart, p.PeriodEnd, p.TotalCoursePrice, p.PaidAmount, p.RemainingDebt,
                p.DueDate, p.PaidAt, p.Method, p.Status
            })
            .ToListAsync(ct);

        var today = Today;
        return rows.Select(p => new PaymentRecordDto
        {
            Id = p.Id,
            ReceiptNumber = p.ReceiptNumber,
            StudentId = p.StudentId,
            StudentName = p.StudentName,
            CourseTitle = p.CourseTitle,
            GroupName = p.GroupName,
            PeriodStart = p.PeriodStart,
            PeriodEnd = p.PeriodEnd,
            TotalCoursePrice = p.TotalCoursePrice,
            PaidAmount = p.PaidAmount,
            RemainingDebt = p.RemainingDebt,
            DueDate = p.DueDate,
            PaidAt = p.PaidAt,
            Method = p.Method.ToString(),
            Status = p.Status.ToString(),
            DaysOverdue = p.RemainingDebt > 0 ? Math.Max(0, today.DayNumber - DateOnly.FromDateTime(p.DueDate).DayNumber) : 0
        }).ToList();
    }

    public async Task<List<PaymentRecordDto>> GetInvoicesAsync(Guid? studentId, CancellationToken ct = default)
    {
        await SyncAsync(_db, studentId, ct);
        var q = _db.Payments.AsQueryable();
        if (studentId != null) q = q.Where(p => p.StudentId == studentId);
        return await QueryInvoices(q, ct);
    }

    public async Task<List<PaymentRecordDto>> GetMyInvoicesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        return await GetInvoicesAsync(studentId, ct);
    }

    public async Task<List<DebtorDto>> GetDebtorsAsync(CancellationToken ct = default)
    {
        await SyncAsync(_db, null, ct);
        var now = DateTime.UtcNow;
        var due = await QueryInvoices(_db.Payments.Where(p => p.RemainingDebt > 0 && p.DueDate <= now), ct);
        if (due.Count == 0) return [];

        var ids = due.Select(d => d.StudentId).Distinct().ToList();
        var info = await (from s in _db.Students.AsNoTracking()
                          join u in _db.Users on s.UserId equals u.Id
                          where ids.Contains(s.Id)
                          select new
                          {
                              s.Id, u.Email, s.PhoneNumber, s.ParentPhoneNumber, s.MotherPhoneNumber, s.SomoniBalance,
                              Groups = s.GroupEnrollments.Where(gs => gs.IsActive).Select(gs => gs.Group.Name).ToList()
                          })
            .ToDictionaryAsync(x => x.Id, ct);

        return due.GroupBy(d => d.StudentId)
            .Select(g =>
            {
                info.TryGetValue(g.Key, out var i);
                var oldest = g.OrderBy(x => x.DueDate).First();
                return new DebtorDto
                {
                    StudentId = g.Key,
                    StudentName = oldest.StudentName,
                    Email = i?.Email,
                    PhoneNumber = i?.PhoneNumber,
                    ParentPhoneNumber = i?.ParentPhoneNumber,
                    MotherPhoneNumber = i?.MotherPhoneNumber,
                    Groups = i?.Groups ?? [],
                    SomoniBalance = i?.SomoniBalance ?? 0,
                    TotalDebt = g.Sum(x => x.RemainingDebt),
                    UnpaidMonths = g.Count(),
                    OldestDueDate = oldest.DueDate,
                    DaysOverdue = oldest.DaysOverdue,
                    Invoices = g.OrderBy(x => x.DueDate).ToList()
                };
            })
            .OrderByDescending(d => d.DaysOverdue).ThenByDescending(d => d.TotalDebt)
            .ToList();
    }

    public async Task<List<PaymentTransactionDto>> GetTransactionsAsync(CancellationToken ct = default)
    {
        var rows = await _db.PaymentTransactions.AsNoTracking()
            .OrderByDescending(t => t.PaidAt)
            .Take(500)
            .Select(t => new
            {
                t.Id, t.StudentId, StudentName = t.Student.FirstName + " " + t.Student.LastName,
                t.PaymentId, PeriodStart = t.Payment != null ? t.Payment.PeriodStart : null,
                t.Amount, t.Source, t.Method, t.PaidAt, t.Notes
            })
            .ToListAsync(ct);

        return rows.Select(t => new PaymentTransactionDto
        {
            Id = t.Id,
            StudentId = t.StudentId,
            StudentName = t.StudentName,
            PaymentId = t.PaymentId,
            PeriodLabel = t.PeriodStart?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            Amount = t.Amount,
            Source = t.Source.ToString(),
            Method = t.Method.ToString(),
            PaidAt = t.PaidAt,
            Notes = t.Notes
        }).ToList();
    }
}
