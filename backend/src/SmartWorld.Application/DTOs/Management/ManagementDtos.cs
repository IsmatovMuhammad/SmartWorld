namespace SmartWorld.Application.DTOs.Management;

// ---------- Users (Admins / Teachers / Students) ----------

public record CreateUserRequest
{
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public string? Specialization { get; init; }
    /// <summary>Students only: parent / guardian contact.</summary>
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
}

public record UpdateUserRequest
{
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public string? Specialization { get; init; }
    public bool IsActive { get; init; } = true;
    /// <summary>Students only: parent / guardian contact.</summary>
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    /// <summary>Optional new password; leave empty to keep the current one.</summary>
    public string? NewPassword { get; init; }
}

public record ManagedUserDto
{
    /// <summary>Profile entity id (AdminProfile / Teacher / Student).</summary>
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}".Trim();
    public string Email { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public string? Specialization { get; init; }
    public string? ParentName { get; init; }
    public string? ParentPhoneNumber { get; init; }
    public bool IsActive { get; init; }
    public int GroupsCount { get; init; }
    public int StudentsCount { get; init; }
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

public record StudentLookupDto
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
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
    public int TeachersCount { get; init; }
}

// ---------- Courses & Lessons ----------

public record CourseRequest
{
    public string Title { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string LevelTag { get; init; } = "A1";
    public decimal Price { get; init; }
    public int DurationMonths { get; init; } = 3;
    public bool IsPublished { get; init; } = true;
    /// <summary>#RRGGBB</summary>
    public string Color { get; init; } = "#4F46E5";
}

public record CourseDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string LevelTag { get; init; } = string.Empty;
    public decimal Price { get; init; }
    public int DurationMonths { get; init; }
    public bool IsPublished { get; init; }
    public int LessonsCount { get; init; }
    public int GroupsCount { get; init; }
    public string Color { get; init; } = string.Empty;
    public List<CourseLevelDto> Levels { get; init; } = [];
}

public record CourseLevelDto
{
    public Guid Id { get; init; }
    public int OrderIndex { get; init; }
    /// <summary>Null = default name, shown translated as "Level {OrderIndex}".</summary>
    public string? Title { get; init; }
}

public record CourseLevelRequest
{
    /// <summary>Empty or null resets the level to its default (translated) name.</summary>
    public string? Title { get; init; }
}

public record ReorderLevelsRequest
{
    /// <summary>All level ids of the course, in the new order.</summary>
    public List<Guid> LevelIds { get; init; } = [];
}

public record LessonRequest
{
    public string Title { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string? VideoUrl { get; init; }
    public int EstimatedMinutes { get; init; } = 15;
    public int? OrderIndex { get; init; }
    public bool IsPublished { get; init; } = true;
}

public record LessonDto
{
    public Guid Id { get; init; }
    public Guid CourseId { get; init; }
    public string CourseTitle { get; init; } = string.Empty;
    public string CourseColor { get; init; } = string.Empty;
    public int OrderIndex { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string? VideoUrl { get; init; }
    public int EstimatedMinutes { get; init; }
    public bool IsPublished { get; init; }
    /// <summary>Only filled for the current student.</summary>
    public bool IsCompleted { get; init; }
    public DateTime? CompletedAt { get; init; }
}

// ---------- Groups ----------

public record GroupRequest
{
    public string Name { get; init; } = string.Empty;
    public Guid CourseId { get; init; }
    public Guid TeacherId { get; init; }
    public string? LevelName { get; init; }
    public int MaxCapacity { get; init; } = 20;
    public DateOnly? StartDate { get; init; }
    public bool IsActive { get; init; } = true;
}

public record GroupMemberDto
{
    public Guid StudentId { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public DateTime JoinedAt { get; init; }
}

public record GroupDto
{
    public Guid Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public Guid CourseId { get; init; }
    public string CourseTitle { get; init; } = string.Empty;
    public string CourseColor { get; init; } = string.Empty;
    public Guid TeacherId { get; init; }
    public string TeacherName { get; init; } = string.Empty;
    public string LevelName { get; init; } = string.Empty;
    public int MaxCapacity { get; init; }
    public int StudentsCount { get; init; }
    public DateOnly StartDate { get; init; }
    public bool IsActive { get; init; }
    public List<GroupScheduleDto> Schedule { get; init; } = [];
    /// <summary>Filled only by endpoints that return group details.</summary>
    public List<GroupMemberDto> Members { get; init; } = [];
}

public record GroupScheduleDto
{
    /// <summary>English day name (Monday …); clients translate it.</summary>
    public string DayOfWeek { get; init; } = string.Empty;
    public string StartTime { get; init; } = string.Empty;
    public string EndTime { get; init; } = string.Empty;
    public string? Room { get; init; }
}

public record AddGroupMemberRequest
{
    public Guid StudentId { get; init; }
}
