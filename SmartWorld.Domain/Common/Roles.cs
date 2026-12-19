namespace SmartWorld.Domain.Common;

/// <summary>
/// Standard role identifiers used across SmartWorld authorization policies.
/// </summary>
public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string Teacher = "Teacher";
    public const string Student = "Student";

    public static readonly string[] CefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];

    public static readonly string[] All = [SuperAdmin, Admin, Teacher, Student];
}
