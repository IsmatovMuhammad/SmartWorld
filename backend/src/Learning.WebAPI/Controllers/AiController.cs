using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Ai;
using Learning.Application.Interfaces;
using Learning.Domain.Common;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: the neural network (voice assistant and the lessons terminal).</summary>
[Route("api/admin/ai")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AiController : ApiControllerBase
{
    private readonly IAiService _ai;
    private readonly IAiConversationService _conversations;
    private readonly ILessonExampleService _examples;

    public AiController(IAiService ai, IAiConversationService conversations, ILessonExampleService examples)
    {
        _examples = examples;
        _ai = ai;
        _conversations = conversations;
    }

    [HttpGet("status")]
    public async Task<ActionResult<ApiResponse<AiStatusDto>>> GetStatus(CancellationToken ct) =>
        OkData(await _ai.GetStatusAsync(ct));

    [HttpPost("chat")]
    public async Task<ActionResult<ApiResponse<AiChatResponse>>> Chat([FromBody] AiChatRequest request, CancellationToken ct) =>
        OkData(await _conversations.ChatAsync(CurrentUserId, request, ct));

    /// <summary>The user's own conversations with the assistant, newest first.</summary>
    [HttpGet("conversations")]
    public async Task<ActionResult<ApiResponse<List<AiConversationDto>>>> GetConversations(CancellationToken ct) =>
        OkData(await _conversations.GetAllAsync(CurrentUserId, ct));

    [HttpGet("conversations/{id:guid}")]
    public async Task<ActionResult<ApiResponse<AiConversationDetailDto>>> GetConversation(Guid id, CancellationToken ct) =>
        OkData(await _conversations.GetAsync(CurrentUserId, id, ct));

    [HttpPost("conversations")]
    public async Task<ActionResult<ApiResponse<AiConversationDto>>> CreateConversation([FromBody] CreateAiConversationRequest request, CancellationToken ct) =>
        CreatedData(await _conversations.CreateAsync(CurrentUserId, request, ct));

    [HttpDelete("conversations/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteConversation(Guid id, CancellationToken ct)
    {
        await _conversations.DeleteAsync(CurrentUserId, id, ct);
        return Deleted();
    }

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

    /// <summary>The saved AI example of a lesson in one language; data is null when there is none yet.</summary>
    [HttpGet("lessons/{lessonId:guid}/example")]
    public async Task<ActionResult<ApiResponse<LessonExampleDto?>>> GetExample(Guid lessonId, [FromQuery] string language, CancellationToken ct) =>
        OkData(await _examples.GetAsync(lessonId, language, ct));

    /// <summary>The AI writes the example and it is saved at once, in place of the old one.</summary>
    [HttpPost("lessons/{lessonId:guid}/example")]
    public async Task<ActionResult<ApiResponse<LessonExampleDto>>> GenerateExample(Guid lessonId, [FromBody] LessonExampleRequest request, CancellationToken ct) =>
        OkData(await _examples.GenerateAsync(lessonId, request.Language, CurrentActor, ct), "Example saved.");

    [HttpDelete("lessons/{lessonId:guid}/example")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteExample(Guid lessonId, [FromQuery] string language, CancellationToken ct)
    {
        await _examples.DeleteAsync(lessonId, language, CurrentActor, ct);
        return Deleted("Example deleted.");
    }

    /// <summary>Suggests lessons from a lecture or a topic; nothing is saved until the admin adds them.</summary>
    [HttpPost("generate-lessons")]
    public async Task<ActionResult<ApiResponse<List<AiLessonDraft>>>> GenerateLessons([FromBody] GenerateLessonsRequest request, CancellationToken ct) =>
        OkData(await _ai.GenerateLessonsAsync(request, ct));
}
