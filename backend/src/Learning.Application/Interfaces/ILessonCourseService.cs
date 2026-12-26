using Learning.Application.DTOs.Ai;
using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>
/// Courses of lessons built by admins and the SuperAdmin on the Lessons page, and the students' progress in them.
/// Every lesson change returns the whole course, so the editor can redraw the path.
/// </summary>
public interface ILessonCourseService
{
    Task<List<LessonCourseDto>> GetCoursesAsync(CancellationToken ct = default);
    Task<LessonCourseDetailDto> GetCourseAsync(Guid courseId, CancellationToken ct = default);
    Task<LessonCourseDto> CreateCourseAsync(SaveLessonCourseRequest request, Actor actor, CancellationToken ct = default);
    Task<LessonCourseDto> UpdateCourseAsync(Guid courseId, SaveLessonCourseRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Saves the new order of the named courses; the others keep their places.</summary>
    Task ReorderCoursesAsync(ReorderRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteCourseAsync(Guid courseId, Actor actor, CancellationToken ct = default);
    /// <summary>Sets an uploaded picture (PNG, JPEG, WebP or GIF, up to 5 MB) as the course icon.</summary>
    Task<LessonCourseDto> SetCourseImageAsync(Guid courseId, Stream content, string? contentType, long length, Actor actor, CancellationToken ct = default);
    /// <summary>Goes back to the emoji icon.</summary>
    Task<LessonCourseDto> RemoveCourseImageAsync(Guid courseId, Actor actor, CancellationToken ct = default);
    Task<LessonFileContent> OpenCourseImageAsync(Guid courseId, CancellationToken ct = default);

    Task<LessonCourseDetailDto> AddSectionAsync(Guid courseId, SaveCourseSectionRequest request, Actor actor, CancellationToken ct = default);
    Task<LessonCourseDetailDto> UpdateSectionAsync(Guid sectionId, SaveCourseSectionRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Deletes the section with all its lessons.</summary>
    Task<LessonCourseDetailDto> DeleteSectionAsync(Guid sectionId, Actor actor, CancellationToken ct = default);

    Task<LessonCourseDetailDto> AddLessonAsync(Guid sectionId, SaveCourseLessonRequest request, Actor actor, CancellationToken ct = default);
    Task<LessonCourseDetailDto> UpdateLessonAsync(Guid lessonId, SaveCourseLessonRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Saves (or with empty text removes) the text the lesson is read aloud with.</summary>
    Task<LessonCourseDetailDto> SetNarrationAsync(Guid lessonId, SaveLessonNarrationRequest request, Actor actor, CancellationToken ct = default);
    /// <summary>Replaces the lesson's terminal exercises with the given list (empty removes them).</summary>
    Task<LessonCourseDetailDto> SetExercisesAsync(Guid lessonId, SaveLessonExercisesRequest request, Actor actor, CancellationToken ct = default);
    Task<LessonCourseDetailDto> DeleteLessonAsync(Guid lessonId, Actor actor, CancellationToken ct = default);

    /// <summary>Saves an uploaded file and attaches it to the lesson. Throws Validation when it is empty or too big.</summary>
    Task<LessonCourseDetailDto> AddLessonFileAsync(Guid lessonId, Stream content, string fileName, string? contentType, long length, Actor actor, CancellationToken ct = default);
    Task<LessonCourseDetailDto> DeleteLessonFileAsync(Guid fileId, Actor actor, CancellationToken ct = default);
    /// <summary>Opens a lesson file for reading; any signed-in user may download it.</summary>
    Task<LessonFileContent> OpenLessonFileAsync(Guid fileId, Guid? studentUserId, CancellationToken ct = default);
    /// <summary>The lesson's text plus the text of its PDF files, cut to maxChars, for the neural network.</summary>
    Task<LessonSourceText> GetLessonSourceTextAsync(Guid lessonId, int maxChars, CancellationToken ct = default);
    /// <summary>The text of the other lessons of the lesson's course (lectures first), up to maxChars.</summary>
    Task<string> GetCourseMaterialAsync(Guid lessonId, int maxChars, CancellationToken ct = default);
    /// <summary>A task with its model answer, for the AI that explains a student's mistake.</summary>
    Task<ExerciseForAi> GetExerciseForAiAsync(Guid exerciseId, CancellationToken ct = default);

    Task<List<LessonCourseDto>> GetStudentCoursesAsync(Guid userId, CancellationToken ct = default);
    Task<LessonCourseDetailDto> GetStudentCourseAsync(Guid userId, Guid courseId, CancellationToken ct = default);
    /// <summary>
    /// The student opens the course; its price is taken from the balance once. Doing it again changes nothing.
    /// Throws Conflict: balance_low, or course_price_changed when the price is not <paramref name="agreedPrice"/> any more.
    /// </summary>
    Task<LessonCourseDetailDto> EnrollAsync(Guid userId, Guid courseId, decimal agreedPrice, CancellationToken ct = default);
    /// <summary>Throws Forbidden when the student may not open the lesson yet (lesson_locked) or has not paid for the course (course_not_open).</summary>
    Task EnsureLessonOpenAsync(Guid userId, Guid lessonId, CancellationToken ct = default);
    /// <summary>Throws Forbidden (lesson_locked) while an earlier lesson is not finished.</summary>
    Task<LessonCourseDetailDto> CompleteLessonAsync(Guid userId, Guid lessonId, int stars = 0, CancellationToken ct = default);
}
