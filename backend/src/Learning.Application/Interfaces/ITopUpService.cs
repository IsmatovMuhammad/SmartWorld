using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>Topping up the balance: the student sends money through Alif and leaves the operation number, an admin checks it.</summary>
public interface ITopUpService
{
    /// <summary>Where to send the money, the balance and the student's own requests.</summary>
    Task<TopUpPageDto> GetMineAsync(Guid userId, CancellationToken ct = default);

    /// <summary>Saves a request that waits for an admin. The balance does not change yet.</summary>
    Task<TopUpPageDto> CreateAsync(Guid userId, CreateTopUpRequest request, CancellationToken ct = default);

    /// <summary>All requests for the admin: the waiting ones first, then the newest.</summary>
    Task<List<TopUpDto>> GetAllAsync(CancellationToken ct = default);

    /// <summary>Puts the money the admin found on the balance. A request that was already checked is refused, so money is never added twice.</summary>
    Task ApproveAsync(Guid requestId, ApproveTopUpRequest request, Actor actor, CancellationToken ct = default);

    /// <summary>The admin did not find the money: the balance stays the same.</summary>
    Task RejectAsync(Guid requestId, RejectTopUpRequest request, Actor actor, CancellationToken ct = default);
}
