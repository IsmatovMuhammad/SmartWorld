namespace Learning.Application.DTOs.Auth;

public class ChangePasswordRequest
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;

    /// <summary>The refresh token of this device: its session stays open, all the others are closed.</summary>
    public string? RefreshToken { get; set; }
}
