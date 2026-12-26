using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Management;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class BranchService : IBranchService
{
    private readonly AppDbContext _db;

    public BranchService(AppDbContext db) => _db = db;

    public async Task<List<BranchDto>> GetAllAsync(CancellationToken ct = default) =>
        await _db.Branches.AsNoTracking()
            .OrderBy(b => b.Name)
            .Select(b => new BranchDto
            {
                Id = b.Id,
                Name = b.Name,
                Code = b.Code,
                Address = b.Address,
                Phone = b.Phone,
                Email = b.Email,
                IsActive = b.IsActive,
                StudentsCount = b.Students.Count()
            })
            .ToListAsync(ct);

    public async Task<BranchDto> CreateAsync(BranchRequest request, Actor actor, CancellationToken ct = default)
    {
        var branch = new Branch();
        await ApplyAsync(branch, request, ct);
        _db.Branches.Add(branch);
        Audit(_db, actor, "Create", "Branch", branch.Id, new { branch.Name, branch.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetAllAsync(ct)).First(b => b.Id == branch.Id);
    }

    public async Task<BranchDto> UpdateAsync(Guid id, BranchRequest request, Actor actor, CancellationToken ct = default)
    {
        var branch = await _db.Branches.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Branch", id);
        await ApplyAsync(branch, request, ct);
        Audit(_db, actor, "Update", "Branch", branch.Id, new { branch.Name, branch.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetAllAsync(ct)).First(b => b.Id == branch.Id);
    }

    public async Task DeleteAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Branches.AnyAsync(b => b.Id == id, ct)) throw new NotFoundException("Branch", id);

        var inUse = await _db.Users.AnyAsync(u => u.BranchId == id, ct)
            || await _db.Students.AnyAsync(s => s.BranchId == id, ct)
            || await _db.Teachers.AnyAsync(t => t.BranchId == id, ct)
            || await _db.AdminProfiles.AnyAsync(a => a.BranchId == id, ct)
            || await _db.Payments.AnyAsync(p => p.BranchId == id, ct)
            || await _db.Expenses.AnyAsync(e => e.BranchId == id, ct);
        if (inUse) throw new ConflictException("This branch is still referenced by users or finance records.", "branch_in_use");

        // Old groups, courses and deleted expenses are not shown any more, so they must not hold the branch.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.Expenses.IgnoreQueryFilters().Where(e => e.BranchId == id).ExecuteUpdateAsync(x => x.SetProperty(e => e.BranchId, (Guid?)null), ct);
        await _db.Groups.IgnoreQueryFilters().Where(g => g.BranchId == id).ExecuteUpdateAsync(x => x.SetProperty(g => g.BranchId, (Guid?)null), ct);
        await _db.Courses.IgnoreQueryFilters().Where(g => g.BranchId == id).ExecuteUpdateAsync(x => x.SetProperty(g => g.BranchId, (Guid?)null), ct);
        await _db.Branches.IgnoreQueryFilters().Where(b => b.Id == id).ExecuteDeleteAsync(ct);
        Audit(_db, actor, "Delete", "Branch", id);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task ApplyAsync(Branch branch, BranchRequest request, CancellationToken ct)
    {
        branch.Name = Required(request.Name, "Name", 150);
        branch.Code = Required(request.Code, "Code", 30).ToUpperInvariant();
        branch.Address = Optional(request.Address, 300);
        branch.Phone = Optional(request.Phone, 30);
        branch.Email = Optional(request.Email, 256);
        branch.IsActive = request.IsActive;

        if (await _db.Branches.IgnoreQueryFilters().AnyAsync(b => b.Code == branch.Code && b.Id != branch.Id, ct))
        {
            throw new ConflictException($"A branch with code '{branch.Code}' already exists.", "branch_code_exists", new Dictionary<string, string> { ["code"] = branch.Code });
        }
    }
}
