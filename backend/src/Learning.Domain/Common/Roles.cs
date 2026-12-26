namespace Learning.Domain.Common;

/// <summary>
/// Standard role identifiers used across Learning authorization policies.
/// </summary>
public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string Student = "Student";

    public static readonly string[] All = [SuperAdmin, Admin, Student];
}
