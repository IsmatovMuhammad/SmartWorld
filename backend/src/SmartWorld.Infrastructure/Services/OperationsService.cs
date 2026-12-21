using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Records;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Enums;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

/// <summary>Admin: weekly class schedules and centre expenses.</summary>
public class OperationsService : IOperationsService
{
    private readonly AppDbContext _db;

    public OperationsService(AppDbContext db) => _db = db;

    // ---------- Expenses ----------

    private async Task ApplyExpenseAsync(Expense e, ExpenseRequest request, CancellationToken ct)
    {
        e.Title = Required(request.Title, "Title", 200);
        if (string.IsNullOrWhiteSpace(request.Category) || int.TryParse(request.Category, out _) ||
            !Enum.TryParse<ExpenseCategory>(request.Category.Trim(), true, out var category) || !Enum.IsDefined(category))
            throw ValidationException.Field("Category", "invalid_category", "Unknown expense category.");
        e.Category = category;
        if (request.Amount <= 0 || request.Amount > 100_000_000m)
            throw ValidationException.Field("Amount", "amount_positive", "The amount must be greater than zero.");
        e.Amount = Math.Round(request.Amount, 2);
        if (request.ExpenseDate == default)
            throw ValidationException.Field("ExpenseDate", "required", "ExpenseDate is required.");
        var date = request.ExpenseDate.Kind == DateTimeKind.Utc ? request.ExpenseDate : DateTime.SpecifyKind(request.ExpenseDate, DateTimeKind.Utc);
        if (date > DateTime.UtcNow.AddDays(1))
            throw ValidationException.Field("ExpenseDate", "date_in_future", "The expense date cannot be in the future.");
        e.ExpenseDate = date;
        e.Description = Optional(request.Description, 2000);

        if (request.BranchId is { } branchId && branchId != Guid.Empty)
        {
            if (!await _db.Branches.AnyAsync(b => b.Id == branchId, ct))
                throw new NotFoundException("Branch", branchId);
            e.BranchId = branchId;
        }
        else
        {
            e.BranchId = null;
        }
    }

    private Task<ExpenseRecordDto> ExpenseDtoAsync(Guid id, CancellationToken ct) =>
        _db.Expenses.AsNoTracking().Where(e => e.Id == id)
            .Select(e => new ExpenseRecordDto
            {
                Id = e.Id,
                BranchId = e.BranchId,
                BranchName = e.Branch != null ? e.Branch.Name : null,
                Title = e.Title,
                Category = e.Category.ToString(),
                Amount = e.Amount,
                ExpenseDate = e.ExpenseDate,
                Description = e.Description
            })
            .FirstAsync(ct);

    public async Task<ExpenseRecordDto> CreateExpenseAsync(ExpenseRequest request, Actor actor, CancellationToken ct = default)
    {
        var expense = new Expense { RecordedByUserId = actor.UserId };
        await ApplyExpenseAsync(expense, request, ct);
        _db.Expenses.Add(expense);
        Audit(_db, actor, "CreateExpense", "Expense", expense.Id, new { expense.Title, expense.Amount, Category = expense.Category.ToString() });
        await _db.SaveChangesAsync(ct);
        return await ExpenseDtoAsync(expense.Id, ct);
    }

    public async Task<ExpenseRecordDto> UpdateExpenseAsync(Guid id, ExpenseRequest request, Actor actor, CancellationToken ct = default)
    {
        var expense = await _db.Expenses.FirstOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("Expense", id);
        await ApplyExpenseAsync(expense, request, ct);
        Audit(_db, actor, "UpdateExpense", "Expense", expense.Id, new { expense.Title, expense.Amount, Category = expense.Category.ToString() });
        await _db.SaveChangesAsync(ct);
        return await ExpenseDtoAsync(expense.Id, ct);
    }

    public async Task DeleteExpenseAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var expense = await _db.Expenses.FirstOrDefaultAsync(e => e.Id == id, ct) ?? throw new NotFoundException("Expense", id);
        _db.Expenses.Remove(expense);
        Audit(_db, actor, "DeleteExpense", "Expense", expense.Id, new { expense.Title, expense.Amount });
        await _db.SaveChangesAsync(ct);
    }
}
