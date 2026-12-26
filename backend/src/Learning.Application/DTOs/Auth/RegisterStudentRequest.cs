using Learning.Domain.Enums;

namespace Learning.Application.DTOs.Auth;

public class RegisterStudentRequest
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public Guid? BranchId { get; set; }
    public LanguagePreference LanguagePreference { get; set; } = LanguagePreference.En;
}
