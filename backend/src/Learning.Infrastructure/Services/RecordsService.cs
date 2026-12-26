using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Records;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>Read-only lists and system settings (Admin / SuperAdmin).</summary>
public class RecordsService : IRecordsService
{
    private readonly AppDbContext _db;

    public RecordsService(AppDbContext db) => _db = db;

    public async Task<List<ExpenseRecordDto>> GetExpensesAsync(CancellationToken ct = default)
    {
        var rows = await _db.Expenses.AsNoTracking().Include(e => e.Branch).OrderByDescending(e => e.ExpenseDate).ToListAsync(ct);
        return rows.Select(e => new ExpenseRecordDto
        {
            Id = e.Id,
            BranchId = e.BranchId,
            BranchName = e.Branch?.Name,
            Title = e.Title,
            Category = e.Category.ToString(),
            Amount = e.Amount,
            ExpenseDate = e.ExpenseDate,
            Description = e.Description
        }).ToList();
    }

    public async Task<List<AuditLogRecordDto>> GetAuditLogsAsync(CancellationToken ct = default) =>
        await _db.AuditLogs.AsNoTracking()
            .OrderByDescending(a => a.Timestamp)
            .Take(500)
            .Select(a => new AuditLogRecordDto
            {
                Id = a.Id,
                UserEmail = a.UserEmail,
                Action = a.Action,
                EntityName = a.EntityName,
                EntityId = a.EntityId,
                Summary = a.NewValuesJson,
                IpAddress = a.IpAddress,
                Timestamp = a.Timestamp
            })
            .ToListAsync(ct);

    public async Task<SystemSettingRecordDto> UpdateSettingAsync(Guid id, string value, Actor actor, CancellationToken ct = default)
    {
        var s = await _db.SystemSettings.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new Learning.Domain.Exceptions.NotFoundException("Setting", id);
        value = value?.Trim() ?? string.Empty;
        if (value.Length == 0 || value.Length > 2000)
            throw Learning.Domain.Exceptions.ValidationException.Field("Value", "required", "Value is required.");
        s.Value = value;
        ServiceHelpers.Audit(_db, actor, "UpdateSetting", "SystemSetting", s.Id, new { s.Key, s.Value });
        await _db.SaveChangesAsync(ct);
        return new SystemSettingRecordDto { Id = s.Id, Key = s.Key, Value = s.Value, Category = s.Category, Description = s.Description };
    }

    public async Task<List<SystemSettingRecordDto>> GetSettingsAsync(CancellationToken ct = default) =>
        await _db.SystemSettings.AsNoTracking()
            .Where(s => s.Category != "Coins" && s.Category != "Billing") // kept in the table, but coins and monthly billing were removed
            .OrderBy(s => s.Category).ThenBy(s => s.Key)
            .Select(s => new SystemSettingRecordDto
            {
                Id = s.Id,
                Key = s.Key,
                Value = s.Value,
                Category = s.Category,
                Description = s.Description
            })
            .ToListAsync(ct);
}
