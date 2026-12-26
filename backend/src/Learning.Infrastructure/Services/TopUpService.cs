using System.Linq.Expressions;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>
/// Topping up the somoni balance. The website cannot see Alif, so what a student sends is only a claim:
/// money reaches the balance after an admin has found it in Alif and approved the request.
/// </summary>
public partial class TopUpService : ITopUpService
{
    public const decimal MaxAmount = 10_000;
    /// <summary>How many requests of one student may wait at the same time, so the admin's list is not filled with false ones.</summary>
    public const int MaxPending = 3;
    /// <summary>How many requests the admin's list shows.</summary>
    private const int ListSize = 300;

    private readonly AppDbContext _db;
    private readonly string _alifNumber;

    public TopUpService(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        _alifNumber = (configuration["ALIF_NUMBER"] ?? string.Empty).Trim();
    }

    // ===================== Student =====================

    public async Task<TopUpPageDto> GetMineAsync(Guid userId, CancellationToken ct = default) =>
        await GetPageAsync(await GetStudentIdAsync(_db, userId, ct), ct);

    public async Task<TopUpPageDto> CreateAsync(Guid userId, CreateTopUpRequest request, CancellationToken ct = default)
    {
        if (_alifNumber.Length == 0) throw new ConflictException("Topping up is not available now.", "topup_closed");
        var amount = ValidAmount(request.Amount);
        var number = ValidTransactionNumber(request.TransactionNumber);
        var studentId = await GetStudentIdAsync(_db, userId, ct);

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
        if (await _db.TopUpRequests.CountAsync(r => r.StudentId == studentId && r.Status == TopUpStatus.Pending, ct) >= MaxPending)
            throw new ConflictException("Wait until an admin checks your earlier requests.", "topup_too_many",
                new Dictionary<string, string> { ["max"] = MaxPending.ToString() });
        if (await IsNumberUsedAsync(number, ct)) throw NumberUsed();

        _db.TopUpRequests.Add(new TopUpRequest { StudentId = studentId, ClaimedAmount = amount, TransactionNumber = number });
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException?.Message.Contains("TransactionNumber") == true)
        {
            // Another student sent the same number at the same moment: the unique index of the table refused it.
            throw NumberUsed();
        }
        await tx.CommitAsync(ct);
        return await GetPageAsync(studentId, ct);
    }

    private async Task<TopUpPageDto> GetPageAsync(Guid studentId, CancellationToken ct) => new()
    {
        AlifNumber = _alifNumber,
        SomoniBalance = await _db.Students.AsNoTracking().Where(s => s.Id == studentId).Select(s => s.SomoniBalance).FirstAsync(ct),
        Requests = await _db.TopUpRequests.AsNoTracking()
            .Where(r => r.StudentId == studentId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(ToDto)
            .ToListAsync(ct)
    };

    // ===================== Admin =====================

    public Task<List<TopUpDto>> GetAllAsync(CancellationToken ct = default) =>
        _db.TopUpRequests.AsNoTracking()
            .OrderBy(r => r.Status == TopUpStatus.Pending ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt)
            .Take(ListSize)
            .Select(ToDto)
            .ToListAsync(ct);

    public async Task ApproveAsync(Guid requestId, ApproveTopUpRequest request, Actor actor, CancellationToken ct = default)
    {
        var amount = ValidAmount(request.ReceivedAmount);
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var topUp = await LockPendingAsync(requestId, ct);

        topUp.ReceivedAmount = amount;
        MarkReviewed(topUp, TopUpStatus.Approved, actor);
        topUp.Student.SomoniBalance += amount;
        _db.PaymentTransactions.Add(new PaymentTransaction
        {
            StudentId = topUp.StudentId,
            Amount = amount,
            Source = PaymentSource.Admin,
            Method = PaymentMethod.Online,
            RecordedByUserId = actor.UserId,
            Notes = $"Alif {topUp.TransactionNumber}"
        });

        Audit(_db, actor, "ApproveTopUp", "TopUpRequest", topUp.Id, new { topUp.ClaimedAmount, received = amount });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task RejectAsync(Guid requestId, RejectTopUpRequest request, Actor actor, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var topUp = await LockPendingAsync(requestId, ct);

        topUp.RejectReason = Optional(request.Reason, 300);
        MarkReviewed(topUp, TopUpStatus.Rejected, actor);

        Audit(_db, actor, "RejectTopUp", "TopUpRequest", topUp.Id, new { topUp.ClaimedAmount, topUp.RejectReason });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    /// <summary>
    /// The request with its student, read only after the student's row is locked: when two admins press the button
    /// together, the second one waits here and then sees that the request was already checked.
    /// </summary>
    private async Task<TopUpRequest> LockPendingAsync(Guid requestId, CancellationToken ct)
    {
        var studentId = await _db.TopUpRequests.Where(r => r.Id == requestId).Select(r => (Guid?)r.StudentId).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("TopUpRequest", requestId);
        await LockStudentAsync(_db, studentId, ct);
        var topUp = await _db.TopUpRequests.Include(r => r.Student).FirstAsync(r => r.Id == requestId, ct);
        if (topUp.Status != TopUpStatus.Pending) throw new ConflictException("This request was already checked.", "topup_reviewed");
        return topUp;
    }

    private static void MarkReviewed(TopUpRequest topUp, TopUpStatus status, Actor actor)
    {
        topUp.Status = status;
        topUp.ReviewedByUserId = actor.UserId;
        topUp.ReviewedAt = DateTime.UtcNow;
    }

    // ===================== Checks =====================

    private static decimal ValidAmount(decimal amount)
    {
        // Rounded before the check: 0.001 is 0.00, which is not a payment.
        amount = Math.Round(amount, 2);
        if (amount <= 0) throw ValidationException.Field("Amount", "amount_positive", "Amount must be greater than zero.");
        if (amount > MaxAmount) throw ValidationException.Field("Amount", "amount_too_large", "Amount is too large.");
        return amount;
    }

    /// <summary>The same receipt typed with spaces or small letters must give the same number.</summary>
    private static string ValidTransactionNumber(string? value)
    {
        var number = (value ?? string.Empty).Replace(" ", "").ToUpperInvariant();
        if (!TransactionNumberPattern().IsMatch(number))
            throw ValidationException.Field("TransactionNumber", "topup_number_invalid", "Type the operation number from the Alif receipt.");
        return number;
    }

    [GeneratedRegex("^[A-Z0-9-]{4,40}$")]
    private static partial Regex TransactionNumberPattern();

    /// <summary>A number that was rejected may be sent again: the student may have typed the amount wrong.</summary>
    private Task<bool> IsNumberUsedAsync(string number, CancellationToken ct) =>
        _db.TopUpRequests.AnyAsync(r => r.TransactionNumber == number && r.Status != TopUpStatus.Rejected, ct);

    private static ConflictException NumberUsed() => new("This operation number was already sent.", "topup_number_used");

    private static readonly Expression<Func<TopUpRequest, TopUpDto>> ToDto = r => new TopUpDto
    {
        Id = r.Id,
        StudentName = r.Student.FirstName + " " + r.Student.LastName,
        PhoneNumber = r.Student.PhoneNumber,
        ClaimedAmount = r.ClaimedAmount,
        ReceivedAmount = r.ReceivedAmount,
        TransactionNumber = r.TransactionNumber,
        Status = r.Status.ToString(),
        RejectReason = r.RejectReason,
        CreatedAt = r.CreatedAt
    };
}
