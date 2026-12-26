namespace Learning.Application.DTOs.Management;

// ---------- Users (Admins / Students) ----------

public record CreateUserRequest
{
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    /// <summary>Students only: parent / guardian contact.</summary>
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public string? MotherPhoneNumber { get; init; }
}

public record UpdateUserRequest
{
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public bool IsActive { get; init; } = true;
    /// <summary>Students only: parent / guardian contact.</summary>
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public string? MotherPhoneNumber { get; init; }
    /// <summary>Optional new password; leave empty to keep the current one.</summary>
    public string? NewPassword { get; init; }
}

public record ManagedUserDto
{
    /// <summary>Profile entity id (AdminProfile / Student).</summary>
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}".Trim();
    public string Email { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public string? MotherPhoneNumber { get; init; }
    public bool IsActive { get; init; }
    public DateTime CreatedAt { get; init; }
}

public record SystemUserDto
{
    public Guid UserId { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public bool IsActive { get; init; }
    public DateTime CreatedAt { get; init; }
}

// ---------- Branches ----------

public record BranchRequest
{
    public string Name { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string? Address { get; init; }
    public string? Phone { get; init; }
    public string? Email { get; init; }
    public bool IsActive { get; init; } = true;
}

public record BranchDto
{
    public Guid Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string? Address { get; init; }
    public string? Phone { get; init; }
    public string? Email { get; init; }
    public bool IsActive { get; init; }
    public int StudentsCount { get; init; }
}
