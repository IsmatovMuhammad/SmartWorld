using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Ai;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Exceptions;

namespace SmartWorld.WebAPI.Controllers;

/// <summary>
/// Any signed-in user (students first of all): the AI tutor that explains a wrong attempt in the lesson practice.
/// The neural network runs on one computer, so each user gets a limited number of explanations per hour.
/// </summary>
[Route("api/ai")]
[Authorize]
public class StudentAiController : ApiControllerBase
{
    private const int PerHour = 40;
    private static readonly ConcurrentDictionary<Guid, Queue<DateTime>> Recent = new();

    private readonly IAiService _ai;

    public StudentAiController(IAiService ai) => _ai = ai;

    [HttpPost("explain")]
    public async Task<ActionResult<ApiResponse<AiExplanationDto>>> Explain([FromBody] ExplainMistakeRequest request, CancellationToken ct)
    {
        Take(CurrentUserId);
        return OkData(await _ai.ExplainMistakeAsync(request, ct));
    }

    private static void Take(Guid userId)
    {
        var now = DateTime.UtcNow;
        var queue = Recent.GetOrAdd(userId, _ => new Queue<DateTime>());
        lock (queue)
        {
            while (queue.Count > 0 && now - queue.Peek() > TimeSpan.FromHours(1)) queue.Dequeue();
            if (queue.Count >= PerHour)
                throw new DomainException("Too many AI explanations this hour. Try again later.", "ai_too_many",
                    new Dictionary<string, string> { ["max"] = PerHour.ToString() });
            queue.Enqueue(now);
        }
    }
}
