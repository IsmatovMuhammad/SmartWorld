namespace SmartWorld.Application.Interfaces;

public interface ITokenService
{
    (string Token, DateTime ExpiresAt) GenerateAccessToken(Guid userId, string email, string fullName, string role, Guid? branchId);
    string GenerateRefreshToken();
}
