using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Learning;
using Learning.Application.DTOs.Records;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>
/// Money taken from students. No new monthly invoices are made.
/// <list type="bullet">
/// <item>Invoices of the former monthly billing stay until they are paid.</item>
/// <item>A debtor is a student with an unpaid invoice whose due date has come.</item>
/// <item>Money from an admin pays the oldest invoices first; any extra is kept as prepaid somoni balance.</item>
/// </list>
/// </summary>
public class PaymentService : IPaymentService
{
    /// <summary>How many changes of the balance the student sees.</summary>
    private const int MaxMovements = 50;

    private readonly AppDbContext _db;

    public PaymentService(AppDbContext db) => _db = db;

    /// <summary>Marks unpaid invoices whose due date has passed as Overdue. Pass a student id to limit the work to one student.</summary>
    public static async Task MarkOverdueAsync(AppDbContext db, Guid? studentId, CancellationToken ct)
    {
        var todayStart = Today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var overdue = db.Payments.Where(p => p.RemainingDebt > 0 && p.DueDate < todayStart && p.Status != PaymentStatus.Overdue);
        if (studentId != null) overdue = overdue.Where(p => p.StudentId == studentId);
        await overdue.ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, PaymentStatus.Overdue), ct);
    }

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
        // Rounded before the check: 0.001 is 0.00, which is not a payment.
        amount = Math.Round(amount, 2);
        if (amount <= 0) throw ValidationException.Field("Amount", "amount_positive", "Amount must be greater than zero.");
        if (amount > 1_000_000) throw ValidationException.Field("Amount", "amount_too_large", "Amount is too large.");
        return amount;
    }

    // ===================== Student: debt and balance =====================

    public async Task<StudentBalanceDto> GetMyBalanceAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        await MarkOverdueAsync(_db, studentId, ct);
        return new StudentBalanceDto
        {
            TotalDebt = await _db.Payments.AsNoTracking().Where(p => p.StudentId == studentId).SumAsync(p => p.RemainingDebt, ct),
            SomoniBalance = await _db.Students.AsNoTracking().Where(s => s.Id == studentId).Select(s => s.SomoniBalance).FirstAsync(ct),
            Movements = await GetMovementsAsync(studentId, ct)
        };
    }

    /// <summary>The latest changes of the balance. Money that went straight to an old invoice never touched the balance.</summary>
    private async Task<List<BalanceMovementDto>> GetMovementsAsync(Guid studentId, CancellationToken ct)
    {
        var rows = await _db.PaymentTransactions.AsNoTracking()
            .Where(t => t.StudentId == studentId && (t.PaymentId == null || t.Source == PaymentSource.Balance))
            .OrderByDescending(t => t.PaidAt)
            .Take(MaxMovements)
            .Select(t => new { t.Id, t.PaidAt, t.Amount, t.Source, t.Notes })
            .ToListAsync(ct);

        return rows.Select(t =>
        {
            var spent = t.Source == PaymentSource.Balance;
            return new BalanceMovementDto { Id = t.Id, Date = t.PaidAt, Amount = spent ? -t.Amount : t.Amount, SpentOn = spent ? t.Notes : null };
        }).ToList();
    }

    // ===================== Admin: take money =====================

    public async Task<PaymentRecordDto> RecordPaymentAsync(Guid paymentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default)
    {
        var amount = ValidAmount(request.Amount);
        var studentId = await _db.Payments.Where(x => x.Id == paymentId).Select(x => (Guid?)x.StudentId).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Payment", paymentId);

        // The debt is read only after the lock, so a payment made at the same moment is already counted in it.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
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
        await tx.CommitAsync(ct);
        return (await QueryInvoices(_db.Payments.Where(x => x.Id == p.Id), ct)).Single();
    }

    public async Task<StudentPaymentResultDto> RecordStudentPaymentAsync(Guid studentId, RecordPaymentRequest request, Actor actor, CancellationToken ct = default)
    {
        var amount = ValidAmount(request.Amount);
        if (!await _db.Students.AnyAsync(s => s.Id == studentId, ct)) throw new NotFoundException("Student", studentId);

        // The debt is read only after the lock, so a payment made at the same moment is already counted in it.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
        await MarkOverdueAsync(_db, studentId, ct);

        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
        var method = ParseMethod(request.Method);
        var notes = Optional(request.Notes, 500);

        var open = await _db.Payments.Where(p => p.StudentId == studentId && p.RemainingDebt > 0).ToListAsync(ct);
        var left = PayOldestFirst(_db, open, amount, PaymentSource.Admin, method, actor.UserId, notes);
        AddToBalance(_db, student, left, PaymentSource.Admin, method, actor.UserId, notes);

        Audit(_db, actor, "RecordStudentPayment", "Student", studentId, new { amount, method = method.ToString(), toBalance = left });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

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
        await MarkOverdueAsync(_db, studentId, ct);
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
        await MarkOverdueAsync(_db, null, ct);
        var now = DateTime.UtcNow;
        var due = await QueryInvoices(_db.Payments.Where(p => p.RemainingDebt > 0 && p.DueDate <= now), ct);
        if (due.Count == 0) return [];

        var ids = due.Select(d => d.StudentId).Distinct().ToList();
        var info = await (from s in _db.Students.AsNoTracking()
                          join u in _db.Users on s.UserId equals u.Id
                          where ids.Contains(s.Id)
                          select new
                          {
                              s.Id, u.Email, s.PhoneNumber, s.ParentPhoneNumber, s.MotherPhoneNumber, s.SomoniBalance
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
