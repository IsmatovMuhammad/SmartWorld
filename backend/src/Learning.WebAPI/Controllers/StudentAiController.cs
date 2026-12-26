using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Ai;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Exceptions;

namespace Learning.WebAPI.Controllers;

/// <summary>
/// Any signed-in user (students first of all): the AI tutor that explains a wrong attempt in the lesson practice.
/// The requests to the neural network are limited, so each user gets a limited number of explanations per hour.
/// </summary>
[Route("api/ai")]
[Authorize]
public class StudentAiController : ApiControllerBase
{
    private const int PerHour = 40;
    private static readonly ConcurrentDictionary<Guid, Queue<DateTime>> Recent = new();

    private readonly IAiService _ai;
    private readonly IAiUsageService _aiUsage;
    private readonly ILessonExampleService _examples;
    private readonly IExerciseTranslationService _translations;

    public StudentAiController(IAiService ai, IAiUsageService aiUsage, ILessonExampleService examples,
        IExerciseTranslationService translations)
    {
        _translations = translations;
        _examples = examples;
        _ai = ai;
        _aiUsage = aiUsage;
    }

    [HttpPost("explain")]
    public async Task<ActionResult<ApiResponse<AiExplanationDto>>> Explain([FromBody] ExplainMistakeRequest request, CancellationToken ct)
    {
        // Admins try the tasks for free; a student has a number of AI answers a day.
        if (!User.IsInRole(Roles.Student))
        {
            Take(CurrentUserId);
            return OkData(await _ai.ExplainMistakeAsync(request, ct));
        }

        await _aiUsage.UseAsync(CurrentUserId, ct);
        try
        {
            Take(CurrentUserId);
            return OkData(await _ai.ExplainMistakeAsync(request, ct));
        }
        catch
        {
            await _aiUsage.ReturnAsync(CurrentUserId, CancellationToken.None);
            throw;
        }
    }

    /// <summary>The lesson's tasks in another language. Free for students: the AI translates once, then the saved text is used.</summary>
    [HttpPost("lessons/{lessonId:guid}/exercises/translation")]
    public async Task<ActionResult<ApiResponse<List<ExerciseTranslationDto>>>> TranslateExercises(Guid lessonId, [FromBody] TranslateExercisesRequest request, CancellationToken ct) =>
        OkData(await _translations.GetAsync(User.IsInRole(Roles.Student) ? CurrentUserId : null, lessonId, request.Language, ct));

    /// <summary>Student: the lesson's saved AI example; the AI writes it if the lesson has none yet.</summary>
    [HttpPost("lessons/{lessonId:guid}/example")]
    [Authorize(Roles = Roles.Student)]
    public async Task<ActionResult<ApiResponse<LessonExampleDto>>> OpenExample(Guid lessonId, [FromBody] LessonExampleRequest request, CancellationToken ct) =>
        OkData(await _examples.OpenForStudentAsync(CurrentUserId, lessonId, request.Language, ct));

    /// <summary>A question about a line of the saved example. Admins ask for free, to try it.</summary>
    [HttpPost("lessons/{lessonId:guid}/example/ask")]
    public async Task<ActionResult<ApiResponse<AiChatResponse>>> AskExample(Guid lessonId, [FromBody] AskLessonExampleRequest request, CancellationToken ct)
    {
        Take(CurrentUserId);
        return OkData(await _examples.AskAsync(User.IsInRole(Roles.Student) ? CurrentUserId : null, lessonId, request, ct));
    }

    /// <summary>The voice of the saved example, a WAV file. The first request makes it, which takes a minute or two.</summary>
    [HttpGet("lessons/{lessonId:guid}/example/voice")]
    public async Task<IActionResult> GetExampleVoice(Guid lessonId, [FromQuery] string language, CancellationToken ct)
    {
        var voice = await _examples.GetVoiceAsync(User.IsInRole(Roles.Student) ? CurrentUserId : null, lessonId, language, ct);
        return File(voice.Content, voice.ContentType);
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
