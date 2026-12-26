using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Learning.Application.Common;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Exceptions;

namespace Learning.WebAPI.Controllers;

/// <summary>Admin and SuperAdmin: build the courses of lessons shown on the students' Lessons page.</summary>
[Route("api/admin/lesson-courses")]
[Authorize(Roles = Roles.Admin + "," + Roles.SuperAdmin)]
public class AdminLessonCoursesController : ApiControllerBase
{
    private readonly ILessonCourseService _courses;

    public AdminLessonCoursesController(ILessonCourseService courses) => _courses = courses;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<LessonCourseDto>>>> GetCourses(CancellationToken ct) =>
        OkData(await _courses.GetCoursesAsync(ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> GetCourse(Guid id, CancellationToken ct) =>
        OkData(await _courses.GetCourseAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<ApiResponse<LessonCourseDto>>> CreateCourse([FromBody] SaveLessonCourseRequest request, CancellationToken ct) =>
        CreatedData(await _courses.CreateCourseAsync(request, CurrentActor, ct), "Course created.");

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDto>>> UpdateCourse(Guid id, [FromBody] SaveLessonCourseRequest request, CancellationToken ct) =>
        OkData(await _courses.UpdateCourseAsync(id, request, CurrentActor, ct), "Course updated.");

    [HttpPut("order")]
    public async Task<ActionResult<ApiResponse<List<LessonCourseDto>>>> ReorderCourses([FromBody] ReorderRequest request, CancellationToken ct)
    {
        await _courses.ReorderCoursesAsync(request, CurrentActor, ct);
        return OkData(await _courses.GetCoursesAsync(ct), "Order saved.");
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> DeleteCourse(Guid id, CancellationToken ct)
    {
        await _courses.DeleteCourseAsync(id, CurrentActor, ct);
        return Deleted("Course deleted.");
    }

    /// <summary>Uploads a picture from the admin's computer (multipart field "file") as the course icon.</summary>
    [HttpPost("{id:guid}/image")]
    [RequestSizeLimit(ImageUploadLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = ImageUploadLimit)]
    public async Task<ActionResult<ApiResponse<LessonCourseDto>>> UploadCourseImage(Guid id, IFormFile? file, CancellationToken ct)
    {
        if (file is null)
            throw ValidationException.Field("File", "file_required", "Choose a picture to upload.");
        await using var stream = file.OpenReadStream();
        return OkData(await _courses.SetCourseImageAsync(id, stream, file.ContentType, file.Length, CurrentActor, ct), "Picture saved.");
    }

    [HttpDelete("{id:guid}/image")]
    public async Task<ActionResult<ApiResponse<LessonCourseDto>>> RemoveCourseImage(Guid id, CancellationToken ct) =>
        OkData(await _courses.RemoveCourseImageAsync(id, CurrentActor, ct), "Picture removed.");

    private const long ImageUploadLimit = 6L * 1024 * 1024;

    // ---------- Sections (Лекция, Практика, …) ----------

    [HttpPost("{id:guid}/sections")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> AddSection(Guid id, [FromBody] SaveCourseSectionRequest request, CancellationToken ct) =>
        CreatedData(await _courses.AddSectionAsync(id, request, CurrentActor, ct), "Section added.");

    [HttpPut("sections/{sectionId:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> UpdateSection(Guid sectionId, [FromBody] SaveCourseSectionRequest request, CancellationToken ct) =>
        OkData(await _courses.UpdateSectionAsync(sectionId, request, CurrentActor, ct), "Section updated.");

    [HttpDelete("sections/{sectionId:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> DeleteSection(Guid sectionId, CancellationToken ct) =>
        OkData(await _courses.DeleteSectionAsync(sectionId, CurrentActor, ct), "Section deleted.");

    // ---------- Lessons ----------

    [HttpPost("sections/{sectionId:guid}/lessons")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> AddLesson(Guid sectionId, [FromBody] SaveCourseLessonRequest request, CancellationToken ct) =>
        CreatedData(await _courses.AddLessonAsync(sectionId, request, CurrentActor, ct), "Lesson added.");

    [HttpPut("lessons/{lessonId:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> UpdateLesson(Guid lessonId, [FromBody] SaveCourseLessonRequest request, CancellationToken ct) =>
        OkData(await _courses.UpdateLessonAsync(lessonId, request, CurrentActor, ct), "Lesson updated.");

    [HttpPut("lessons/{lessonId:guid}/exercises")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> SetExercises(Guid lessonId, [FromBody] SaveLessonExercisesRequest request, CancellationToken ct) =>
        OkData(await _courses.SetExercisesAsync(lessonId, request, CurrentActor, ct), "Exercises saved.");

    [HttpPut("lessons/{lessonId:guid}/narration")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> SetNarration(Guid lessonId, [FromBody] SaveLessonNarrationRequest request, CancellationToken ct) =>
        OkData(await _courses.SetNarrationAsync(lessonId, request, CurrentActor, ct), "Narration saved.");

    [HttpDelete("lessons/{lessonId:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> DeleteLesson(Guid lessonId, CancellationToken ct) =>
        OkData(await _courses.DeleteLessonAsync(lessonId, CurrentActor, ct), "Lesson deleted.");

    /// <summary>Attaches a file from the admin's computer (multipart form field "file") to the lesson.</summary>
    [HttpPost("lessons/{lessonId:guid}/files")]
    [RequestSizeLimit(UploadLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = UploadLimit)]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> UploadLessonFile(Guid lessonId, IFormFile? file, CancellationToken ct)
    {
        if (file is null)
            throw ValidationException.Field("File", "file_required", "Choose a file to upload.");
        await using var stream = file.OpenReadStream();
        return CreatedData(await _courses.AddLessonFileAsync(lessonId, stream, file.FileName, file.ContentType, file.Length, CurrentActor, ct), "File uploaded.");
    }

    [HttpDelete("files/{fileId:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> DeleteLessonFile(Guid fileId, CancellationToken ct) =>
        OkData(await _courses.DeleteLessonFileAsync(fileId, CurrentActor, ct), "File deleted.");

    // The service allows 50 MB per file; leave room for the multipart envelope.
    private const long UploadLimit = 52L * 1024 * 1024;
}

/// <summary>A course's uploaded picture, for any signed-in user.</summary>
[Route("api/lesson-course-images")]
[Authorize]
public class LessonCourseImagesController : ApiControllerBase
{
    private readonly ILessonCourseService _courses;

    public LessonCourseImagesController(ILessonCourseService courses) => _courses = courses;

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var image = await _courses.OpenCourseImageAsync(id, ct);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(image.Content, image.ContentType);
    }
}

/// <summary>Downloads a lesson file. A student may read the files of the lessons that are open for them.</summary>
[Route("api/lesson-files")]
[Authorize]
public class LessonFilesController : ApiControllerBase
{
    private readonly ILessonCourseService _courses;

    public LessonFilesController(ILessonCourseService courses) => _courses = courses;

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Download(Guid id, CancellationToken ct)
    {
        var file = await _courses.OpenLessonFileAsync(id, User.IsInRole(Roles.Student) ? CurrentUserId : null, ct);
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        // Always served as an attachment, so an uploaded HTML or SVG file never runs as a page on this site.
        return File(file.Content, file.ContentType, file.FileName);
    }
}

/// <summary>Student: the courses of lessons built by admins, and their own progress in them.</summary>
[Route("api/student/lesson-courses")]
[Authorize(Roles = Roles.Student)]
public class StudentLessonCoursesController : ApiControllerBase
{
    private readonly ILessonCourseService _courses;

    public StudentLessonCoursesController(ILessonCourseService courses) => _courses = courses;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<LessonCourseDto>>>> GetCourses(CancellationToken ct) =>
        OkData(await _courses.GetStudentCoursesAsync(CurrentUserId, ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> GetCourse(Guid id, CancellationToken ct) =>
        OkData(await _courses.GetStudentCourseAsync(CurrentUserId, id, ct));

    [HttpPost("{id:guid}/enroll")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> Enroll(Guid id, [FromBody] EnrollCourseRequest request, CancellationToken ct) =>
        OkData(await _courses.EnrollAsync(CurrentUserId, id, request.Price, ct), "Enrolled.");

    [HttpPost("lessons/{lessonId:guid}/complete")]
    public async Task<ActionResult<ApiResponse<LessonCourseDetailDto>>> CompleteLesson(Guid lessonId, [FromBody] CompleteLessonRequest request, CancellationToken ct) =>
        OkData(await _courses.CompleteLessonAsync(CurrentUserId, lessonId, request.Stars, ct), "Lesson completed.");
}
