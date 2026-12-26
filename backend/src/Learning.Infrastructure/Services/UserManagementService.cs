using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Management;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using Learning.Infrastructure.Identity;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

public class UserManagementService : IUserManagementService
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;

    public UserManagementService(AppDbContext db, UserManager<ApplicationUser> userManager)
    {
        _db = db;
        _userManager = userManager;
    }

    // ---------------- Admins (SuperAdmin only) ----------------

    public async Task<List<ManagedUserDto>> GetAdminsAsync(CancellationToken ct = default) =>
        await (from a in _db.AdminProfiles.AsNoTracking()
               join u in _db.Users on a.UserId equals u.Id
               orderby a.CreatedAt descending
               select new ManagedUserDto
               {
                   Id = a.Id,
                   UserId = u.Id,
                   FirstName = a.FirstName,
                   LastName = a.LastName,
                   Email = u.Email ?? string.Empty,
                   PhoneNumber = a.PhoneNumber,
                   IsActive = u.IsActive,
                   CreatedAt = a.CreatedAt
               }).ToListAsync(ct);

    public async Task<ManagedUserDto> CreateAdminAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var user = await CreateIdentityUserAsync(request, Roles.Admin);
        var admin = new AdminProfile
        {
            UserId = user.Id,
            FirstName = user.FirstName,
            LastName = user.LastName,
            PhoneNumber = user.PhoneNumber,
            IsActive = true
        };
        _db.AdminProfiles.Add(admin);
        Audit(_db, actor, "Create", "Admin", admin.Id, new { user.Email });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (await GetAdminsAsync(ct)).First(a => a.Id == admin.Id);
    }

    public async Task<ManagedUserDto> UpdateAdminAsync(Guid adminId, UpdateUserRequest request, Actor actor, CancellationToken ct = default)
    {
        var admin = await _db.AdminProfiles.FirstOrDefaultAsync(a => a.Id == adminId, ct)
            ?? throw new NotFoundException("Admin", adminId);
        await EnsureRoleAsync(admin.UserId, Roles.Admin);

        // One transaction: when any field is wrong (for example a weak password), nothing is changed.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var user = await UpdateIdentityUserAsync(admin.UserId, request, ct);
        admin.FirstName = user.FirstName;
        admin.LastName = user.LastName;
        admin.PhoneNumber = user.PhoneNumber;
        admin.IsActive = user.IsActive;
        Audit(_db, actor, "Update", "Admin", admin.Id, new { user.Email, user.IsActive });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (await GetAdminsAsync(ct)).First(a => a.Id == admin.Id);
    }

    public async Task DeleteAdminAsync(Guid adminId, Actor actor, CancellationToken ct = default)
    {
        var admin = await _db.AdminProfiles.AsNoTracking().FirstOrDefaultAsync(a => a.Id == adminId, ct)
            ?? throw new NotFoundException("Admin", adminId);
        await EnsureRoleAsync(admin.UserId, Roles.Admin);

        // Finance records keep the name of the admin who made them.
        if (await _db.Payments.IgnoreQueryFilters().AnyAsync(p => p.RecordedByUserId == admin.UserId, ct)
            || await _db.PaymentTransactions.IgnoreQueryFilters().AnyAsync(t => t.RecordedByUserId == admin.UserId, ct)
            || await _db.Expenses.IgnoreQueryFilters().AnyAsync(e => e.RecordedByUserId == admin.UserId, ct)
            || await _db.Certificates.IgnoreQueryFilters().AnyAsync(c => c.IssuedByUserId == admin.UserId, ct))
        {
            throw new ConflictException("This admin has finance records and cannot be deleted. Deactivate the account instead.", "admin_has_records");
        }

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.AdminProfiles.IgnoreQueryFilters().Where(a => a.Id == adminId).ExecuteDeleteAsync(ct);
        await DeleteIdentityUserAsync(admin.UserId, ct);
        Audit(_db, actor, "Delete", "Admin", adminId);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    // ---------------- Students (Admin) ----------------

    public async Task<List<ManagedUserDto>> GetStudentsAsync(CancellationToken ct = default) =>
        await (from s in _db.Students.AsNoTracking()
               join u in _db.Users on s.UserId equals u.Id
               orderby s.CreatedAt descending
               select new ManagedUserDto
               {
                   Id = s.Id,
                   UserId = u.Id,
                   FirstName = s.FirstName,
                   LastName = s.LastName,
                   Email = u.Email ?? string.Empty,
                   PhoneNumber = s.PhoneNumber,
                   ParentName = s.ParentName,
                   ParentPhoneNumber = s.ParentPhoneNumber,
                   MotherPhoneNumber = s.MotherPhoneNumber,
                   IsActive = u.IsActive,
                   CreatedAt = s.CreatedAt
               }).ToListAsync(ct);

    public async Task<ManagedUserDto> CreateStudentAsync(CreateUserRequest request, Actor actor, CancellationToken ct = default)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var branchId = await DefaultBranchIdAsync(_db, ct);
        var user = await CreateIdentityUserAsync(request, Roles.Student, branchId);
        // A new student starts from zero: no streak and no progress.
        var student = new Student
        {
            UserId = user.Id,
            BranchId = branchId,
            FirstName = user.FirstName,
            LastName = user.LastName,
            PhoneNumber = user.PhoneNumber,
            ParentName = Optional(request.ParentName, 150),
            ParentPhoneNumber = Phone(request.ParentPhoneNumber, "ParentPhoneNumber"),
            MotherPhoneNumber = Phone(request.MotherPhoneNumber, "MotherPhoneNumber"),
            IsActive = true
        };
        _db.Students.Add(student);
        Audit(_db, actor, "Create", "Student", student.Id, new { user.Email });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (await GetStudentsAsync(ct)).First(s => s.Id == student.Id);
    }

    public async Task<ManagedUserDto> UpdateStudentAsync(Guid studentId, UpdateUserRequest request, Actor actor, CancellationToken ct = default)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException("Student", studentId);

        // One transaction: when any field is wrong (for example a weak password), nothing is changed.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var user = await UpdateIdentityUserAsync(student.UserId, request, ct);
        student.FirstName = user.FirstName;
        student.LastName = user.LastName;
        student.PhoneNumber = user.PhoneNumber;
        student.ParentName = Optional(request.ParentName, 150);
        student.ParentPhoneNumber = Phone(request.ParentPhoneNumber, "ParentPhoneNumber");
        student.MotherPhoneNumber = Phone(request.MotherPhoneNumber, "MotherPhoneNumber");
        student.IsActive = user.IsActive;
        Audit(_db, actor, "Update", "Student", student.Id, new { user.Email, user.IsActive });
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return (await GetStudentsAsync(ct)).First(s => s.Id == student.Id);
    }

    public async Task DeleteStudentAsync(Guid studentId, Actor actor, CancellationToken ct = default)
    {
        var student = await _db.Students.AsNoTracking().FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException("Student", studentId);

        if (await _db.Payments.IgnoreQueryFilters().AnyAsync(p => p.StudentId == studentId, ct)
            || await _db.PaymentTransactions.IgnoreQueryFilters().AnyAsync(t => t.StudentId == studentId, ct))
        {
            throw new ConflictException("This student has payment records and cannot be deleted. Deactivate the account instead.", "student_has_payments");
        }

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.StudentAnswers.IgnoreQueryFilters().Where(a => a.ExerciseAttempt.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.ExerciseAttempts.IgnoreQueryFilters().Where(a => a.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.CoinTransactions.IgnoreQueryFilters().Where(c => c.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.PathLevelCompletions.IgnoreQueryFilters().Where(c => c.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.GroupStudents.IgnoreQueryFilters().Where(g => g.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.Attendances.IgnoreQueryFilters().Where(a => a.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.HomeworkSubmissions.IgnoreQueryFilters().Where(h => h.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.ExamResults.IgnoreQueryFilters().Where(r => r.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.Certificates.IgnoreQueryFilters().Where(c => c.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.StudentCourseEnrollments.IgnoreQueryFilters().Where(e => e.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.JournalEntries.IgnoreQueryFilters().Where(e => e.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.JournalDays.IgnoreQueryFilters().Where(e => e.StudentId == studentId).ExecuteDeleteAsync(ct);
        await _db.Students.IgnoreQueryFilters().Where(s => s.Id == studentId).ExecuteDeleteAsync(ct);
        await DeleteIdentityUserAsync(student.UserId, ct);
        Audit(_db, actor, "Delete", "Student", studentId);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    // ---------------- All users (SuperAdmin) ----------------

    public async Task<List<SystemUserDto>> GetAllUsersAsync(CancellationToken ct = default) =>
        await (from u in _db.Users.AsNoTracking()
               join ur in _db.UserRoles on u.Id equals ur.UserId
               join r in _db.Roles on ur.RoleId equals r.Id
               where Roles.All.Contains(r.Name)
               orderby u.CreatedAt
               select new SystemUserDto
               {
                   UserId = u.Id,
                   FullName = u.FirstName + " " + u.LastName,
                   Email = u.Email ?? string.Empty,
                   Role = r.Name ?? string.Empty,
                   IsActive = u.IsActive,
                   CreatedAt = u.CreatedAt
               }).ToListAsync(ct);

    // ---------------- Identity helpers ----------------

    private async Task<ApplicationUser> CreateIdentityUserAsync(CreateUserRequest request, string role, Guid? branchId = null)
    {
        // The SuperAdmin role can never be assigned through the API: exactly one SuperAdmin exists (seeded).
        if (role == Roles.SuperAdmin)
        {
            throw new ForbiddenException("Creating another SuperAdmin is not allowed.", "superadmin_single");
        }

        var firstName = Required(request.FirstName, "FirstName", 100);
        var lastName = Required(request.LastName, "LastName", 100);
        var email = Required(request.Email, "Email", 256).ToLowerInvariant();
        if (!email.Contains('@'))
        {
            throw ValidationException.Field("Email", "invalid_email", "Email is not valid.");
        }
        if (string.IsNullOrWhiteSpace(request.Password))
        {
            throw ValidationException.Field("Password", "required", "Password is required.");
        }
        if (await _userManager.FindByEmailAsync(email) is not null)
        {
            throw new ConflictException($"An account with email '{email}' already exists.", "email_exists", new Dictionary<string, string> { ["email"] = email });
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FirstName = firstName,
            LastName = lastName,
            PhoneNumber = Phone(request.PhoneNumber),
            BranchId = branchId,
            IsActive = true
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded) throw IdentityErrors(result);

        var roleResult = await _userManager.AddToRoleAsync(user, role);
        if (!roleResult.Succeeded) throw IdentityErrors(roleResult);

        return user;
    }

    private async Task<ApplicationUser> UpdateIdentityUserAsync(Guid userId, UpdateUserRequest request, CancellationToken ct)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("User", userId);

        user.FirstName = Required(request.FirstName, "FirstName", 100);
        user.LastName = Required(request.LastName, "LastName", 100);
        user.PhoneNumber = Phone(request.PhoneNumber);
        user.IsActive = request.IsActive;
        user.UpdatedAt = DateTime.UtcNow;

        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded) throw IdentityErrors(result);

        var newPassword = !string.IsNullOrWhiteSpace(request.NewPassword);
        if (newPassword)
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var pwd = await _userManager.ResetPasswordAsync(user, token, request.NewPassword!);
            if (!pwd.Succeeded) throw IdentityErrors(pwd);
        }

        if (!user.IsActive || newPassword) await CloseSessionsAsync(_db, userId, exceptToken: null, ct);

        return user;
    }

    private async Task EnsureRoleAsync(Guid userId, string expectedRole)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("User", userId);
        if (await _userManager.IsInRoleAsync(user, Roles.SuperAdmin))
        {
            throw new ForbiddenException("The SuperAdmin account cannot be modified or deleted here.", "superadmin_protected");
        }
        if (!await _userManager.IsInRoleAsync(user, expectedRole))
        {
            throw new ForbiddenException($"Target user is not a {expectedRole}.", "wrong_user_role", new Dictionary<string, string> { ["role"] = expectedRole });
        }
    }

    private async Task DeleteIdentityUserAsync(Guid userId, CancellationToken ct)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user is null) return;
        if (await _userManager.IsInRoleAsync(user, Roles.SuperAdmin))
        {
            throw new ForbiddenException("The SuperAdmin account cannot be deleted.", "superadmin_protected");
        }

        await _db.RefreshTokens.IgnoreQueryFilters().Where(t => t.UserId == userId).ExecuteDeleteAsync(ct);
        await _db.Notifications.IgnoreQueryFilters().Where(n => n.UserId == userId).ExecuteDeleteAsync(ct);
        await _db.Messages.IgnoreQueryFilters().Where(m => m.SenderUserId == userId || m.ReceiverUserId == userId).ExecuteDeleteAsync(ct);

        var result = await _userManager.DeleteAsync(user);
        if (!result.Succeeded) throw IdentityErrors(result);
    }
}
