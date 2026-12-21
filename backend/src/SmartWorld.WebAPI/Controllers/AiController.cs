using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Ai;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;

namespace SmartWorld.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: the local neural network (voice assistant and the lessons terminal).</summary>
[Route("api/admin/ai")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AiController : ApiControllerBase
{
    private readonly IAiService _ai;

    public AiController(IAiService ai) => _ai = ai;

    [HttpGet("status")]
    public async Task<ActionResult<ApiResponse<AiStatusDto>>> GetStatus(CancellationToken ct) =>
        OkData(await _ai.GetStatusAsync(ct));

    [HttpPost("chat")]
    public async Task<ActionResult<ApiResponse<AiChatResponse>>> Chat([FromBody] AiChatRequest request, CancellationToken ct) =>
        OkData(await _ai.ChatAsync(request, ct));

    /// <summary>Writes the text a lecture is read aloud with; the admin checks it and saves it on the lesson.</summary>
    [HttpPost("narration")]
    public async Task<ActionResult<ApiResponse<AiNarrationDto>>> GenerateNarration([FromBody] GenerateNarrationRequest request, CancellationToken ct) =>
        OkData(await _ai.GenerateNarrationAsync(request, ct));

    /// <summary>Suggests terminal exercises for a lesson; the admin checks them and saves them on the lesson.</summary>
    [HttpPost("generate-exercises")]
    public async Task<ActionResult<ApiResponse<List<AiExerciseDraft>>>> GenerateExercises([FromBody] GenerateExercisesRequest request, CancellationToken ct) =>
        OkData(await _ai.GenerateExercisesAsync(request, ct));

    /// <summary>Fixes a suggested task whose model answer failed in the browser.</summary>
    [HttpPost("fix-exercise")]
    public async Task<ActionResult<ApiResponse<AiExerciseDraft>>> FixExercise([FromBody] FixExerciseRequest request, CancellationToken ct) =>
        OkData(await _ai.FixExerciseAsync(request, ct));

    /// <summary>Suggests lessons from a lecture or a topic; nothing is saved until the admin adds them.</summary>
    [HttpPost("generate-lessons")]
    public async Task<ActionResult<ApiResponse<List<AiLessonDraft>>>> GenerateLessons([FromBody] GenerateLessonsRequest request, CancellationToken ct) =>
        OkData(await _ai.GenerateLessonsAsync(request, ct));
}
