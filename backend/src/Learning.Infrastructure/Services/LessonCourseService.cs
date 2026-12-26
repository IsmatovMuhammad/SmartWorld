using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Learning.Application.DTOs.Ai;
using Learning.Application.DTOs.Learning;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Enums;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>
/// Courses of lessons from the Lessons page: admins and the SuperAdmin build them, students read the lessons
/// and mark them finished. Lessons keep a dense 1..N <see cref="CourseLesson.OrderIndex"/>, the order of the path.
/// </summary>
public class LessonCourseService : ILessonCourseService
{
    private const int MaxContentLength = 20000;
    /// <summary>Name of the section a new course starts with.</summary>
    private const string DefaultSectionTitle = "Лекция";
    private static readonly System.Text.RegularExpressions.Regex HexColor =
        new("^#[0-9A-Fa-f]{6}$", System.Text.RegularExpressions.RegexOptions.Compiled);

    /// <summary>Largest file an admin can attach to a lesson.</summary>
    public const long MaxFileBytes = 50L * 1024 * 1024;

    private readonly AppDbContext _db;
    private readonly string _uploadsDir;
    private readonly string _imagesDir;

    /// <summary>Largest picture an admin can use as a course icon.</summary>
    public const long MaxImageBytes = 5L * 1024 * 1024;
    /// <summary>Raster pictures only: an SVG could carry script.</summary>
    private static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/png"] = ".png",
        ["image/jpeg"] = ".jpg",
        ["image/webp"] = ".webp",
        ["image/gif"] = ".gif"
    };

    public LessonCourseService(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        // Uploads:Path from configuration; a relative path is taken from the app's working folder.
        var configured = configuration["Uploads:Path"];
        var path = string.IsNullOrWhiteSpace(configured) ? Path.Combine("App_Data", "uploads") : configured;
        _uploadsDir = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), path, "lesson-files"));
        _imagesDir = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), path, "course-images"));
    }

    // ---------------- Admin / SuperAdmin ----------------

    public async Task<List<LessonCourseDto>> GetCoursesAsync(CancellationToken ct = default)
    {
        var courses = await _db.Set<LessonCourse>().AsNoTracking()
            .OrderBy(c => c.OrderIndex).ThenBy(c => c.CreatedAt)
            .Select(c => new { Course = c, Count = c.Lessons.Count(l => !l.IsDeleted) })
            .ToListAsync(ct);
        return courses.Select(x => ToDto(x.Course, x.Count, 0)).ToList();
    }

    public async Task<LessonCourseDetailDto> GetCourseAsync(Guid courseId, CancellationToken ct = default) =>
        ToDetail(await LoadCourseAsync(courseId, tracking: false, ct));

    public async Task<LessonCourseDto> CreateCourseAsync(SaveLessonCourseRequest request, Actor actor, CancellationToken ct = default)
    {
        var nextOrder = (await _db.Set<LessonCourse>().MaxAsync(c => (int?)c.OrderIndex, ct) ?? 0) + 1;
        var course = new LessonCourse { OrderIndex = nextOrder };
        Apply(course, request);
        _db.Add(course);
        // A new course starts with one section, so lessons can be added at once; admins rename it or add more.
        _db.Add(new CourseSection { CourseId = course.Id, Title = DefaultSectionTitle, OrderIndex = 1 });
        Audit(_db, actor, "Create", "LessonCourse", course.Id, new { course.Title });
        await _db.SaveChangesAsync(ct);
        return ToDto(course, 0, 0);
    }

    public async Task<LessonCourseDto> UpdateCourseAsync(Guid courseId, SaveLessonCourseRequest request, Actor actor, CancellationToken ct = default)
    {
        var course = await LoadCourseAsync(courseId, tracking: true, ct);
        Apply(course, request);
        Audit(_db, actor, "Update", "LessonCourse", course.Id, new { course.Title, course.Price });
        await _db.SaveChangesAsync(ct);
        return ToDto(course, course.Lessons.Count, 0);
    }

    public async Task ReorderCoursesAsync(ReorderRequest request, Actor actor, CancellationToken ct = default)
    {
        var courses = await _db.Set<LessonCourse>().OrderBy(c => c.OrderIndex).ThenBy(c => c.CreatedAt).ToListAsync(ct);
        var arranged = ItemOrder.Arrange(courses, request.Ids, c => c.Id);
        for (var i = 0; i < arranged.Count; i++) arranged[i].OrderIndex = i + 1;
        Audit(_db, actor, "Reorder", "LessonCourse", request.Ids[0], new { request.Ids });
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteCourseAsync(Guid courseId, Actor actor, CancellationToken ct = default)
    {
        var course = await LoadCourseAsync(courseId, tracking: true, ct);
        // Soft delete: the sections and lessons go with the course.
        _db.RemoveRange(course.Lessons);
        _db.RemoveRange(course.Sections);
        _db.Remove(course);
        Audit(_db, actor, "Delete", "LessonCourse", course.Id, new { course.Title });
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- Sections ----------------

    public async Task<LessonCourseDetailDto> AddSectionAsync(Guid courseId, SaveCourseSectionRequest request, Actor actor, CancellationToken ct = default)
    {
        var course = await LoadCourseAsync(courseId, tracking: true, ct);
        if (request.IsAiPractice == true) EnsureHasCode(course.Category);
        var section = new CourseSection
        {
            CourseId = course.Id,
            Title = Required(request.Title, "Title", 80),
            IsAiPractice = request.IsAiPractice ?? false,
            OrderIndex = course.Sections.Count == 0 ? 1 : course.Sections.Max(s => s.OrderIndex) + 1
        };
        _db.Add(section);
        Audit(_db, actor, "Create", "CourseSection", section.Id, new { section.Title, section.IsAiPractice, CourseId = course.Id });
        await _db.SaveChangesAsync(ct);
        return ToDetail(course);
    }

    public async Task<LessonCourseDetailDto> UpdateSectionAsync(Guid sectionId, SaveCourseSectionRequest request, Actor actor, CancellationToken ct = default)
    {
        var section = await _db.Set<CourseSection>().FirstOrDefaultAsync(s => s.Id == sectionId, ct)
            ?? throw new NotFoundException("Section", sectionId);
        section.Title = Required(request.Title, "Title", 80);
        // A section that is one already keeps it: only turning it on is refused outside programming.
        if (request.IsAiPractice == true && !section.IsAiPractice)
            EnsureHasCode(await _db.LessonCourses.Where(c => c.Id == section.CourseId).Select(c => c.Category).FirstAsync(ct));
        section.IsAiPractice = request.IsAiPractice ?? section.IsAiPractice;
        Audit(_db, actor, "Update", "CourseSection", section.Id, new { section.Title, section.IsAiPractice });
        await _db.SaveChangesAsync(ct);
        return ToDetail(await LoadCourseAsync(section.CourseId, tracking: false, ct));
    }

    /// <summary>The AI practice explains a piece of code, so only programming courses have it.</summary>
    private static void EnsureHasCode(string category)
    {
        if (!SubjectRules.HasCode(category))
            throw ValidationException.Field("IsAiPractice", "ai_practice_only_programming", "Only programming courses have the AI practice.");
    }

    public async Task<LessonCourseDetailDto> DeleteSectionAsync(Guid sectionId, Actor actor, CancellationToken ct = default)
    {
        var section = await _db.Set<CourseSection>().AsNoTracking().FirstOrDefaultAsync(s => s.Id == sectionId, ct)
            ?? throw new NotFoundException("Section", sectionId);
        var course = await LoadCourseAsync(section.CourseId, tracking: true, ct);
        var target = course.Sections.First(s => s.Id == sectionId);
        var lessons = course.Lessons.Where(l => l.SectionId == sectionId).ToList();
        _db.RemoveRange(lessons);
        _db.Remove(target);
        foreach (var l in lessons) course.Lessons.Remove(l);
        course.Sections.Remove(target);
        var order = 1;
        foreach (var s in course.Sections.OrderBy(s => s.OrderIndex)) s.OrderIndex = order++;
        Audit(_db, actor, "Delete", "CourseSection", sectionId, new { target.Title, Lessons = lessons.Count });
        await _db.SaveChangesAsync(ct);
        return ToDetail(course);
    }

    // ---------------- Lessons ----------------

    public async Task<LessonCourseDetailDto> AddLessonAsync(Guid sectionId, SaveCourseLessonRequest request, Actor actor, CancellationToken ct = default)
    {
        var section = await _db.Set<CourseSection>().AsNoTracking().FirstOrDefaultAsync(s => s.Id == sectionId, ct)
            ?? throw new NotFoundException("Section", sectionId);
        var course = await LoadCourseAsync(section.CourseId, tracking: true, ct);
        var inSection = course.Lessons.Where(l => l.SectionId == sectionId).ToList();
        var lesson = new CourseLesson
        {
            CourseId = course.Id,
            SectionId = sectionId,
            OrderIndex = inSection.Count == 0 ? 1 : inSection.Max(l => l.OrderIndex) + 1
        };
        Apply(lesson, request);
        // Adding through the tracked context also puts the lesson into course.Lessons.
        _db.Add(lesson);
        Audit(_db, actor, "Create", "CourseLesson", lesson.Id, new { lesson.Title, CourseId = course.Id });
        await _db.SaveChangesAsync(ct);
        return ToDetail(course);
    }

    public async Task<LessonCourseDetailDto> SetNarrationAsync(Guid lessonId, SaveLessonNarrationRequest request, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var text = request.Text?.Trim() ?? string.Empty;
        if (text.Length > MaxContentLength)
            throw ValidationException.Field("Narration", "too_long", $"Narration must be at most {MaxContentLength} characters.",
                new Dictionary<string, string> { ["max"] = MaxContentLength.ToString() });
        lesson.Narration = text;
        lesson.NarrationLanguage = string.Equals(request.Language, "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ru";
        Audit(_db, actor, text.Length == 0 ? "Delete" : "Update", "CourseLessonNarration", lesson.Id, new { lesson.Title, lesson.NarrationLanguage });
        await _db.SaveChangesAsync(ct);
        var course = await LoadCourseAsync(lesson.CourseId, tracking: false, ct);
        return ToDetail(course);
    }

    public async Task<LessonCourseDetailDto> SetExercisesAsync(Guid lessonId, SaveLessonExercisesRequest request, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().Include(l => l.Exercises).FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        if (request.Exercises.Count > 20)
            throw ValidationException.Field("Exercises", "too_many", "A lesson can have at most 20 exercises.",
                new Dictionary<string, string> { ["max"] = "20" });

        var category = await _db.Set<LessonCourse>().Where(c => c.Id == lesson.CourseId).Select(c => c.Category).FirstAsync(ct);
        // Cards and the voice are for the words of a language: a cluster practises like at the exam.
        var withVoice = StudyRules.IsLanguage(category);
        if (!withVoice && request.Exercises.Any(e => e.Kind == CourseLessonExercise.KindWord))
            throw ValidationException.Field("Exercises", "cards_only_languages", "Cards are only for language courses.");

        var fresh = new List<CourseLessonExercise>();
        foreach (var (item, i) in request.Exercises.Select((x, i) => (x, i)))
        {
            var kind = CourseLessonExercise.Kinds.Contains(item.Kind) ? item.Kind! : CourseLessonExercise.KindText;
            var languages = kind == CourseLessonExercise.KindSql ? CourseLessonExercise.SqlDialects
                : kind == CourseLessonExercise.KindCode ? CourseLessonExercise.CodeLanguages
                : withVoice && CourseLessonExercise.SpokenKinds.Contains(kind) ? CourseLessonExercise.SpokenLanguages : [];
            var codeLanguage = (item.CodeLanguage ?? string.Empty).Trim().ToLowerInvariant();
            if (languages.Length > 0 && !languages.Contains(codeLanguage)) codeLanguage = languages[0];
            if (languages.Length == 0) codeLanguage = string.Empty;
            var environment = CourseLessonExercise.RunnableKinds.Contains(kind) && CourseLessonExercise.Environments.Contains(item.Environment)
                ? item.Environment!
                : CourseLessonExercise.EnvEditor;
            var exercise = new CourseLessonExercise
            {
                LessonId = lesson.Id,
                OrderIndex = i + 1,
                Kind = kind,
                CodeLanguage = codeLanguage,
                Environment = environment,
                Difficulty = Math.Clamp(item.Difficulty ?? 1, 1, 3),
                Prompt = Required(item.Prompt, "Prompt", 2000),
                Setup = kind != CourseLessonExercise.KindText ? Limit(item.Setup, "Setup", 20000) : string.Empty,
                Solution = Required(item.Solution, "Solution", 4000),
                Hint = Limit(item.Hint, "Hint", 1000)
            };
            if (kind == CourseLessonExercise.KindChoice)
            {
                var answers = ChoiceAnswers.Parse(exercise.Setup);
                if (!ChoiceAnswers.AreValid(answers, exercise.Solution))
                    throw ValidationException.Field("Setup", "choice_answers", "A test question needs 4 different answers, one of them right.",
                        new Dictionary<string, string> { ["n"] = (i + 1).ToString() });
                exercise.Setup = string.Join('\n', answers);
            }
            if (kind == CourseLessonExercise.KindSentence)
            {
                if (!SentenceWords.CanBeBuilt(exercise.Solution))
                    throw ValidationException.Field("Solution", "sentence_short", "A sentence to build needs at least 2 words.",
                        new Dictionary<string, string> { ["n"] = (i + 1).ToString() });
                exercise.Setup = SentenceWords.CleanExtraWords(exercise.Setup, exercise.Solution);
            }
            fresh.Add(exercise);
        }
        // Code opens in an editor, cards and tests in a window of their own; a typed question fits into both.
        if (fresh.Any(e => CourseLessonExercise.RunnableKinds.Contains(e.Kind))
            && fresh.Any(e => !CourseLessonExercise.RunnableKinds.Contains(e.Kind) && e.Kind != CourseLessonExercise.KindText))
            throw ValidationException.Field("Exercises", "kinds_mixed", "Code tasks cannot be in one lesson with cards, sentences or test questions.");
        _db.RemoveRange(lesson.Exercises);
        _db.AddRange(fresh);
        Audit(_db, actor, "Update", "CourseLessonExercises", lesson.Id, new { lesson.Title, Count = fresh.Count });
        await _db.SaveChangesAsync(ct);
        var course = await LoadCourseAsync(lesson.CourseId, tracking: false, ct);
        return ToDetail(course);
    }

    private static string Limit(string? value, string field, int max)
    {
        var text = value?.Trim() ?? string.Empty;
        if (text.Length > max)
            throw ValidationException.Field(field, "too_long", $"{field} must be at most {max} characters.",
                new Dictionary<string, string> { ["max"] = max.ToString() });
        return text;
    }

    public async Task<LessonCourseDetailDto> UpdateLessonAsync(Guid lessonId, SaveCourseLessonRequest request, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        Apply(lesson, request);
        Audit(_db, actor, "Update", "CourseLesson", lesson.Id, new { lesson.Title });
        await _db.SaveChangesAsync(ct);
        return ToDetail(await LoadCourseAsync(lesson.CourseId, tracking: false, ct));
    }

    public async Task<LessonCourseDetailDto> DeleteLessonAsync(Guid lessonId, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var course = await LoadCourseAsync(lesson.CourseId, tracking: true, ct);
        var target = course.Lessons.First(l => l.Id == lessonId);
        _db.Remove(target);
        course.Lessons.Remove(target);
        // Close the gap so the section's path stays 1..N.
        var order = 1;
        foreach (var l in course.Lessons.Where(l => l.SectionId == target.SectionId).OrderBy(l => l.OrderIndex)) l.OrderIndex = order++;
        Audit(_db, actor, "Delete", "CourseLesson", lessonId, new { target.Title });
        await _db.SaveChangesAsync(ct);
        return ToDetail(course);
    }

    // ---------------- Course picture ----------------

    public async Task<LessonCourseDto> SetCourseImageAsync(Guid courseId, Stream content, string? contentType, long length, Actor actor, CancellationToken ct = default)
    {
        var course = await LoadCourseAsync(courseId, tracking: true, ct);
        if (length <= 0)
            throw ValidationException.Field("File", "file_empty", "The file is empty.");
        if (length > MaxImageBytes)
            throw ValidationException.Field("File", "file_too_big", $"The picture must be at most {MaxImageBytes / (1024 * 1024)} MB.",
                new Dictionary<string, string> { ["max"] = (MaxImageBytes / (1024 * 1024)).ToString() });
        if (contentType is null || !ImageTypes.TryGetValue(contentType.Trim(), out var ext))
            throw ValidationException.Field("File", "image_type", "Choose a PNG, JPEG, WebP or GIF picture.");

        Directory.CreateDirectory(_imagesDir);
        var stored = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(_imagesDir, stored);
        await using (var target = File.Create(fullPath))
        {
            await content.CopyToAsync(target, ct);
        }

        var old = course.ImageStoredName;
        course.ImageStoredName = stored;
        course.ImageContentType = contentType.Trim().ToLowerInvariant();
        Audit(_db, actor, "Update", "LessonCourse", course.Id, new { course.Title, Image = "uploaded" });
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            File.Delete(fullPath);
            throw;
        }
        DeleteImageFile(old);
        return ToDto(course, course.Lessons.Count, 0);
    }

    public async Task<LessonCourseDto> RemoveCourseImageAsync(Guid courseId, Actor actor, CancellationToken ct = default)
    {
        var course = await LoadCourseAsync(courseId, tracking: true, ct);
        var old = course.ImageStoredName;
        if (old is not null)
        {
            course.ImageStoredName = null;
            course.ImageContentType = null;
            Audit(_db, actor, "Update", "LessonCourse", course.Id, new { course.Title, Image = "removed" });
            await _db.SaveChangesAsync(ct);
            DeleteImageFile(old);
        }
        return ToDto(course, course.Lessons.Count, 0);
    }

    public async Task<LessonFileContent> OpenCourseImageAsync(Guid courseId, CancellationToken ct = default)
    {
        var course = await _db.Set<LessonCourse>().AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
        var fullPath = course.ImageStoredName is null ? null : Path.Combine(_imagesDir, course.ImageStoredName);
        if (fullPath is null || !File.Exists(fullPath)) throw new NotFoundException("Image", courseId);
        return new LessonFileContent(File.OpenRead(fullPath), Path.GetFileName(fullPath), course.ImageContentType ?? "application/octet-stream");
    }

    private void DeleteImageFile(string? storedName)
    {
        if (storedName is null) return;
        var fullPath = Path.Combine(_imagesDir, storedName);
        if (File.Exists(fullPath)) File.Delete(fullPath);
    }

    // ---------------- Lesson files ----------------

    public async Task<LessonCourseDetailDto> AddLessonFileAsync(Guid lessonId, Stream content, string fileName, string? contentType, long length, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        if (length <= 0)
            throw ValidationException.Field("File", "file_empty", "The file is empty.");
        if (length > MaxFileBytes)
            throw ValidationException.Field("File", "file_too_big", $"The file must be at most {MaxFileBytes / (1024 * 1024)} MB.",
                new Dictionary<string, string> { ["max"] = (MaxFileBytes / (1024 * 1024)).ToString() });

        // Keep only the bare name the admin's computer gave it; the bytes are stored under a random name.
        var name = Path.GetFileName(fileName ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(name)) name = "file";
        if (name.Length > 255) name = name[^255..];
        var type = string.IsNullOrWhiteSpace(contentType) || contentType.Length > 150 ? "application/octet-stream" : contentType.Trim();
        var stored = $"{Guid.NewGuid():N}{SafeExtension(name)}";

        Directory.CreateDirectory(_uploadsDir);
        var fullPath = Path.Combine(_uploadsDir, stored);
        await using (var target = File.Create(fullPath))
        {
            await content.CopyToAsync(target, ct);
        }

        var file = new CourseLessonFile { LessonId = lessonId, FileName = name, ContentType = type, SizeBytes = length, StoredName = stored };
        _db.Add(file);
        Audit(_db, actor, "Create", "CourseLessonFile", file.Id, new { file.FileName, LessonId = lessonId });
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            File.Delete(fullPath);
            throw;
        }
        return ToDetail(await LoadCourseAsync(lesson.CourseId, tracking: false, ct));
    }

    public async Task<LessonCourseDetailDto> DeleteLessonFileAsync(Guid fileId, Actor actor, CancellationToken ct = default)
    {
        var file = await _db.Set<CourseLessonFile>().Include(f => f.Lesson).FirstOrDefaultAsync(f => f.Id == fileId, ct)
            ?? throw new NotFoundException("File", fileId);
        var courseId = file.Lesson.CourseId;
        _db.Remove(file);
        Audit(_db, actor, "Delete", "CourseLessonFile", file.Id, new { file.FileName });
        await _db.SaveChangesAsync(ct);
        // The row is soft-deleted; the bytes are no longer needed.
        var fullPath = Path.Combine(_uploadsDir, file.StoredName);
        if (File.Exists(fullPath)) File.Delete(fullPath);
        return ToDetail(await LoadCourseAsync(courseId, tracking: false, ct));
    }

    public async Task<LessonFileContent> OpenLessonFileAsync(Guid fileId, Guid? studentUserId, CancellationToken ct = default)
    {
        var file = await _db.Set<CourseLessonFile>().AsNoTracking().FirstOrDefaultAsync(f => f.Id == fileId, ct)
            ?? throw new NotFoundException("File", fileId);
        // The same rule as for the lesson itself: not before the earlier lessons.
        if (studentUserId is { } userId) await EnsureLessonOpenAsync(userId, file.LessonId, ct);
        var fullPath = Path.Combine(_uploadsDir, file.StoredName);
        if (!File.Exists(fullPath)) throw new NotFoundException("File", fileId);
        return new LessonFileContent(File.OpenRead(fullPath), file.FileName, file.ContentType);
    }

    public async Task<ExerciseForAi> GetExerciseForAiAsync(Guid exerciseId, CancellationToken ct = default)
    {
        var e = await _db.Set<CourseLessonExercise>().AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == exerciseId && !x.IsDeleted, ct)
            ?? throw new NotFoundException("Exercise", exerciseId);
        return new ExerciseForAi(e.Kind, e.CodeLanguage, e.Prompt, e.Setup, e.Solution);
    }

    public async Task<LessonSourceText> GetLessonSourceTextAsync(Guid lessonId, int maxChars, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().Include(l => l.Files).Include(l => l.Course)
            .FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var text = new System.Text.StringBuilder(lesson.Content.Trim());
        foreach (var file in lesson.Files.Where(f => !f.IsDeleted).OrderBy(f => f.CreatedAt))
        {
            if (text.Length >= maxChars) break;
            var isPdf = file.ContentType == "application/pdf" || file.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase);
            var fullPath = Path.Combine(_uploadsDir, file.StoredName);
            if (!isPdf || !File.Exists(fullPath)) continue;
            try
            {
                using var pdf = UglyToad.PdfPig.PdfDocument.Open(fullPath);
                foreach (var page in pdf.GetPages())
                {
                    if (text.Length >= maxChars) break;
                    var words = string.Join(' ', page.GetWords().Select(w => w.Text));
                    if (words.Length > 0) text.Append("\n\n").Append(words);
                }
            }
            catch (Exception)
            {
                // A broken or scanned PDF without text is skipped; the lesson's own text is still used.
            }
        }
        var result = text.ToString().Trim();
        return new LessonSourceText(lesson.Title, result.Length > maxChars ? result[..maxChars] : result, lesson.Course.Category);
    }

    /// <summary>
    /// The material of the other lessons of the same course (lectures first): practice for a lesson that has
    /// little text of its own is made from what the course teaches. A lecture with the same title goes first, so a long
    /// lecture before it cannot push it out of the limit.
    /// </summary>
    public async Task<string> GetCourseMaterialAsync(Guid lessonId, int maxChars, CancellationToken ct = default)
    {
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().Where(l => l.Id == lessonId).Select(l => new { l.CourseId, l.Title }).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var others = await _db.Set<CourseLesson>().AsNoTracking()
            .Where(l => l.CourseId == lesson.CourseId && l.Id != lessonId && !l.IsDeleted && !l.Section.IsDeleted)
            .Select(l => new { l.Id, l.Title, Section = l.Section.Title, SectionOrder = l.Section.OrderIndex, l.OrderIndex })
            .ToListAsync(ct);
        var ordered = others
            .OrderBy(l => System.Text.RegularExpressions.Regex.IsMatch(l.Section, "lectur|лекци|лексия", System.Text.RegularExpressions.RegexOptions.IgnoreCase) ? 0 : 1)
            .ThenBy(l => l.Title == lesson.Title ? 0 : 1)
            .ThenBy(l => l.SectionOrder).ThenBy(l => l.OrderIndex);
        var text = new System.Text.StringBuilder();
        foreach (var other in ordered)
        {
            if (text.Length >= maxChars) break;
            var part = await GetLessonSourceTextAsync(other.Id, maxChars - text.Length, ct);
            if (part.Text.Length == 0) continue;
            text.Append("\n\n## ").Append(part.Title).Append("\n").Append(part.Text);
        }
        var result = text.ToString().Trim();
        return result.Length > maxChars ? result[..maxChars] : result;
    }

    /// <summary>The file's extension when it is short and plain (".pdf"), otherwise none.</summary>
    private static string SafeExtension(string name)
    {
        var ext = Path.GetExtension(name).ToLowerInvariant();
        return ext.Length is > 1 and <= 10 && ext.Skip(1).All(char.IsLetterOrDigit) ? ext : string.Empty;
    }

    // ---------------- Student ----------------

    public async Task<List<LessonCourseDto>> GetStudentCoursesAsync(Guid userId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var done = await CompletedLessonsAsync(studentId, ct);
        var courses = await _db.Set<LessonCourse>().AsNoTracking()
            .Include(c => c.Sections)
            .Include(c => c.Lessons)
            .AsSplitQuery()
            .OrderBy(c => c.OrderIndex).ThenBy(c => c.CreatedAt)
            .ToListAsync(ct);
        var enrolled = (await _db.LessonCourseEnrollments.AsNoTracking()
            .Where(e => e.StudentId == studentId)
            .Select(e => e.CourseId)
            .ToListAsync(ct)).ToHashSet();
        return courses.Select(c =>
        {
            var lessons = OrderedLessons(c);
            var completed = lessons.Count(l => done.ContainsKey(l.Id));
            return (Course: c, Card: ToDto(c, lessons.Count, completed) with { IsEnrolled = enrolled.Contains(c.Id) || (c.Price == 0 && completed > 0) });
        }).Where(x => x.Course.IsVisibleTo(x.Card.IsEnrolled)).Select(x => x.Card).ToList();
    }

    public async Task<LessonCourseDetailDto> GetStudentCourseAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var course = await LoadCourseAsync(courseId, tracking: false, ct);
        var enrolled = await IsEnrolledAsync(studentId, course, ct);
        EnsureVisible(course, enrolled);
        var detail = ToDetail(course, await CompletedLessonsAsync(studentId, ct), mustPay: MustPay(course, enrolled));
        return detail with { IsEnrolled = enrolled };
    }

    public async Task<LessonCourseDetailDto> EnrollAsync(Guid userId, Guid courseId, decimal agreedPrice, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var course = await _db.LessonCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
        // A second click waits here and then sees that the student has already joined, so money is taken once.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
        if (!await IsEnrolledAsync(studentId, course, ct))
        {
            EnsureVisible(course, enrolled: false);
            await PayFromBalanceAsync(studentId, course, agreedPrice, ct);
            _db.Add(new LessonCourseEnrollment { StudentId = studentId, CourseId = courseId });
            await _db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return await GetStudentCourseAsync(userId, courseId, ct);
    }

    /// <summary>Takes the price of the course from the student's balance. Does not save: the enrollment is saved together with it.</summary>
    private async Task PayFromBalanceAsync(Guid studentId, LessonCourse course, decimal agreedPrice, CancellationToken ct)
    {
        if (course.Price != agreedPrice)
            throw new ConflictException("The price of the course has changed.", "course_price_changed");
        if (course.Price == 0) return;
        if (!await _db.CourseLessons.AnyAsync(l => l.CourseId == course.Id, ct))
            throw new ConflictException("The course has no lessons yet.", "course_no_lessons");

        var student = await _db.Students.FirstAsync(s => s.Id == studentId, ct);
        if (student.SomoniBalance < course.Price)
            throw new ConflictException("There is not enough money on the balance.", "balance_low");
        student.SomoniBalance -= course.Price;
        // Source Balance: this money was already counted as income when it came to the balance.
        _db.PaymentTransactions.Add(new PaymentTransaction
        {
            StudentId = studentId,
            Amount = course.Price,
            Source = PaymentSource.Balance,
            Method = PaymentMethod.Online,
            Notes = course.Title
        });
    }

    /// <summary>
    /// Joined the course. A finished lesson counts as joining only in a free course: in a course with a price it may be
    /// the free first lesson, and that does not open the rest.
    /// </summary>
    private async Task<bool> IsEnrolledAsync(Guid studentId, LessonCourse course, CancellationToken ct) =>
        await HasEnrollmentAsync(studentId, course.Id, ct)
        || (course.Price == 0 && await _db.CourseLessonCompletions.AnyAsync(c => c.StudentId == studentId && c.Lesson.CourseId == course.Id, ct));

    private Task<bool> HasEnrollmentAsync(Guid studentId, Guid courseId, CancellationToken ct) =>
        _db.LessonCourseEnrollments.AnyAsync(e => e.StudentId == studentId && e.CourseId == courseId, ct);

    /// <summary>For a new student a draft does not exist.</summary>
    private static void EnsureVisible(LessonCourse course, bool enrolled)
    {
        if (!course.IsVisibleTo(enrolled)) throw new NotFoundException("Course", course.Id);
    }

    /// <summary>A course with a price is closed until the student has paid for it; only its first lesson is free.</summary>
    private static bool MustPay(LessonCourse course, bool enrolled) => !enrolled && course.Price > 0;

    /// <summary>
    /// The lessons of a course in the order a student takes them, round by round: lecture 1, lesson 1, AI practice 1,
    /// then lecture 2 and so on. A section with fewer lessons is skipped in the later rounds.
    /// </summary>
    private static List<CourseLesson> OrderedLessons(LessonCourse c) =>
        c.Sections
            .Where(s => !s.IsDeleted)
            // The round is counted here, not read from OrderIndex: a deleted lesson leaves a gap there.
            .SelectMany(s => c.Lessons
                .Where(l => !l.IsDeleted && l.SectionId == s.Id)
                .OrderBy(l => l.OrderIndex)
                .Select((lesson, round) => (Lesson: lesson, Round: round, Section: s.OrderIndex)))
            .OrderBy(x => x.Round).ThenBy(x => x.Section)
            .Select(x => x.Lesson)
            .ToList();

    /// <summary>
    /// Lessons a student may open: every finished lesson, plus the first unfinished one. All later
    /// lessons wait until that one is finished.
    /// </summary>
    private static HashSet<Guid> OpenLessonIds(LessonCourse c, Dictionary<Guid, int> done, bool mustPay)
    {
        if (mustPay) return FreeLessonIds(c);
        var open = new HashSet<Guid>();
        var reachedCurrent = false;
        foreach (var l in OrderedLessons(c))
        {
            if (done.ContainsKey(l.Id)) open.Add(l.Id);
            else if (!reachedCurrent)
            {
                open.Add(l.Id);
                reachedCurrent = true;
            }
        }
        return open;
    }

    /// <summary>
    /// What a student sees before paying: the first lesson. A course with a single lesson has no free one,
    /// otherwise the whole course would be free.
    /// </summary>
    private static HashSet<Guid> FreeLessonIds(LessonCourse c)
    {
        var lessons = OrderedLessons(c);
        return lessons.Count > 1 ? [lessons[0].Id] : [];
    }

    public async Task<LessonCourseDetailDto> CompleteLessonAsync(Guid userId, Guid lessonId, int stars = 0, CancellationToken ct = default)
    {
        if (stars is < 0 or > CourseLessonCompletion.MaxStars)
            throw ValidationException.Field("Stars", "stars_range", "A lesson has 0 to 3 stars.");
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        // A second click waits here and then sees that the lesson is already finished.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await LockStudentAsync(_db, studentId, ct);
        var (lesson, already) = await RequireOpenLessonAsync(studentId, lessonId, ct);
        if (!await _db.CourseLessons.AnyAsync(l => l.Id == lessonId && l.Exercises.Any(), ct)) stars = 0;
        if (already)
        {
            // The practice was done again: only a better result changes the stars.
            var completion = await _db.CourseLessonCompletions.FirstAsync(c => c.StudentId == studentId && c.LessonId == lessonId, ct);
            completion.Stars = Math.Max(completion.Stars, stars);
            await _db.SaveChangesAsync(ct);
        }
        else
        {
            _db.Add(new CourseLessonCompletion { StudentId = studentId, LessonId = lessonId, Stars = stars });
            // Whoever studies a free course has joined it, and keeps it if it gets a price later.
            var isFree = await _db.LessonCourses.AnyAsync(c => c.Id == lesson.CourseId && c.Price == 0, ct);
            if (isFree && !await HasEnrollmentAsync(studentId, lesson.CourseId, ct))
                _db.Add(new LessonCourseEnrollment { StudentId = studentId, CourseId = lesson.CourseId });
            RegisterActivity(await _db.Students.FirstAsync(s => s.Id == studentId, ct));
            await _db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return await GetStudentCourseAsync(userId, lesson.CourseId, ct);
    }

    public async Task EnsureLessonOpenAsync(Guid userId, Guid lessonId, CancellationToken ct = default) =>
        await RequireOpenLessonAsync(await GetStudentIdAsync(_db, userId, ct), lessonId, ct);

    /// <summary>The lesson and whether the student has finished it; throws when the student may not open it.</summary>
    private async Task<(CourseLesson Lesson, bool IsDone)> RequireOpenLessonAsync(Guid studentId, Guid lessonId, CancellationToken ct)
    {
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var done = await CompletedLessonsAsync(studentId, ct);
        var course = await LoadCourseAsync(lesson.CourseId, tracking: false, ct);
        var enrolled = await IsEnrolledAsync(studentId, course, ct);
        EnsureVisible(course, enrolled);
        var mustPay = MustPay(course, enrolled);
        if (!OpenLessonIds(course, done, mustPay).Contains(lessonId))
            throw mustPay
                ? new ForbiddenException("Open the course first.", "course_not_open")
                : new ForbiddenException("Finish the previous lesson first.", "lesson_locked");
        return (lesson, done.ContainsKey(lessonId));
    }

    // ---------------- Helpers ----------------

    private async Task<LessonCourse> LoadCourseAsync(Guid courseId, bool tracking, CancellationToken ct)
    {
        var query = _db.Set<LessonCourse>()
            .Include(c => c.Sections)
            .Include(c => c.Lessons).ThenInclude(l => l.Files)
            .Include(c => c.Lessons).ThenInclude(l => l.Exercises)
            .AsSplitQuery()
            .AsQueryable();
        if (!tracking) query = query.AsNoTracking();
        return await query.FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Course", courseId);
    }

    /// <summary>The finished lessons of a student: the id of each lesson and its stars.</summary>
    private Task<Dictionary<Guid, int>> CompletedLessonsAsync(Guid studentId, CancellationToken ct) =>
        _db.CourseLessonCompletions.AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .ToDictionaryAsync(c => c.LessonId, c => c.Stars, ct);

    private static void Apply(LessonCourse course, SaveLessonCourseRequest request)
    {
        course.Title = Required(request.Title, "Title", 120);
        course.Description = Optional(request.Description, 500);
        course.Emoji = Optional(request.Emoji, 16) ?? LessonCourse.DefaultEmoji;
        course.Color = ColorHex(request.Color);
        course.Category = CategoryOf(request.Category) ?? course.Category;
        course.Price = PriceOf(request.Price) ?? course.Price;
    }

    private static decimal? PriceOf(decimal? value)
    {
        if (value is null) return null;
        var price = Math.Round(value.Value, 2);
        if (price is >= 0 and <= LessonCourse.MaxPrice) return price;
        throw ValidationException.Field("Price", "price_invalid", $"Price must be from 0 to {LessonCourse.MaxPrice}.",
            new Dictionary<string, string> { ["max"] = LessonCourse.MaxPrice.ToString("0") });
    }

    private static string? CategoryOf(string? value)
    {
        var category = Optional(value, 20)?.ToLowerInvariant();
        if (category is null || LessonCourse.Categories.Contains(category)) return category;
        throw ValidationException.Field("Category", "category_invalid", "Category must be one of: " + string.Join(", ", LessonCourse.Categories) + ".");
    }

    private static void Apply(CourseLesson lesson, SaveCourseLessonRequest request)
    {
        lesson.Title = Required(request.Title, "Title", 120);
        var content = request.Content?.Trim() ?? string.Empty;
        if (content.Length > MaxContentLength)
            throw ValidationException.Field("Content", "too_long", $"Content must be at most {MaxContentLength} characters.",
                new Dictionary<string, string> { ["max"] = MaxContentLength.ToString() });
        lesson.Content = content;
        lesson.Emoji = Optional(request.Emoji, 16) ?? "⭐";
    }

    private static string ColorHex(string? value)
    {
        var color = value?.Trim();
        if (string.IsNullOrEmpty(color)) return LessonCourse.DefaultColor;
        if (!HexColor.IsMatch(color))
            throw ValidationException.Field("Color", "color_invalid", "Color must be a hex value like #58CC02.");
        return color.ToUpperInvariant();
    }

    private static LessonCourseDto ToDto(LessonCourse c, int lessonCount, int completed) => new()
    {
        Id = c.Id,
        Title = c.Title,
        Description = c.Description,
        Emoji = c.Emoji,
        Color = c.Color,
        Category = c.Category,
        Price = c.Price,
        BundlePrice = c.BundlePrice,
        HasImage = c.ImageStoredName != null,
        ImageVersion = c.ImageStoredName,
        IsPublished = c.IsPublished,
        IsNew = c.IsNewAt(DateTime.UtcNow),
        LessonCount = lessonCount,
        CompletedLessons = completed
    };

    /// <summary>The course as admins see it: everything open, nothing finished.</summary>
    private static LessonCourseDetailDto ToDetail(LessonCourse c) => ToDetail(c, null);

    /// <summary>
    /// The course with its sections and lessons. With a student's finished lessons (<paramref name="done"/>),
    /// lessons after the first unfinished one are locked and sent without text or files. With <paramref name="mustPay"/> only the free lesson is open.
    /// </summary>
    private static LessonCourseDetailDto ToDetail(LessonCourse c, Dictionary<Guid, int>? done, bool mustPay = false)
    {
        var open = done is null ? null : OpenLessonIds(c, done, mustPay);
        CourseLessonDto Lesson(CourseLesson l)
        {
            var locked = open is not null && !open.Contains(l.Id);
            return new CourseLessonDto
            {
                Id = l.Id,
                SectionId = l.SectionId,
                Title = l.Title,
                Content = locked ? string.Empty : l.Content,
                Narration = locked ? string.Empty : l.Narration,
                NarrationLanguage = l.NarrationLanguage,
                Emoji = l.Emoji,
                OrderIndex = l.OrderIndex,
                IsCompleted = done?.ContainsKey(l.Id) ?? false,
                Stars = done?.GetValueOrDefault(l.Id) ?? 0,
                IsLocked = locked,
                Files = locked ? [] : l.Files.Where(f => !f.IsDeleted).OrderBy(f => f.CreatedAt).Select(f => new CourseLessonFileDto
                {
                    Id = f.Id,
                    FileName = f.FileName,
                    ContentType = f.ContentType,
                    SizeBytes = f.SizeBytes
                }).ToList(),
                Exercises = locked ? [] : l.Exercises.Where(e => !e.IsDeleted).OrderBy(e => e.OrderIndex).Select(e => new LessonExerciseDto
                {
                    Id = e.Id,
                    Kind = e.Kind,
                    CodeLanguage = e.CodeLanguage,
                    Environment = e.Environment,
                    Difficulty = e.Difficulty,
                    Prompt = e.Prompt,
                    Setup = e.Setup,
                    Solution = e.Solution,
                    Hint = e.Hint
                }).ToList()
            };
        }

        var sections = c.Sections.Where(s => !s.IsDeleted).OrderBy(s => s.OrderIndex).Select(s => new CourseSectionDto
        {
            Id = s.Id,
            Title = s.Title,
            OrderIndex = s.OrderIndex,
            IsAiPractice = s.IsAiPractice,
            Lessons = c.Lessons.Where(l => !l.IsDeleted && l.SectionId == s.Id).OrderBy(l => l.OrderIndex).Select(Lesson).ToList()
        }).ToList();
        var lessons = sections.SelectMany(s => s.Lessons).ToList();
        return new LessonCourseDetailDto
        {
            Id = c.Id,
            Title = c.Title,
            Description = c.Description,
            Emoji = c.Emoji,
            Color = c.Color,
            Category = c.Category,
            Price = c.Price,
            BundlePrice = c.BundlePrice,
            HasImage = c.ImageStoredName != null,
            ImageVersion = c.ImageStoredName,
            IsPublished = c.IsPublished,
            IsNew = c.IsNewAt(DateTime.UtcNow),
            LessonCount = lessons.Count,
            CompletedLessons = lessons.Count(l => l.IsCompleted),
            Sections = sections
        };
    }
}
