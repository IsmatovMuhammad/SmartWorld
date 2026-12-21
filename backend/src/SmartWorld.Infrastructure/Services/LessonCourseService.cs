using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SmartWorld.Application.DTOs.Ai;
using SmartWorld.Application.DTOs.Learning;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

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
        Audit(_db, actor, "Update", "LessonCourse", course.Id, new { course.Title });
        await _db.SaveChangesAsync(ct);
        return ToDto(course, course.Lessons.Count, 0);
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
        var section = new CourseSection
        {
            CourseId = course.Id,
            Title = Required(request.Title, "Title", 80),
            OrderIndex = course.Sections.Count == 0 ? 1 : course.Sections.Max(s => s.OrderIndex) + 1
        };
        _db.Add(section);
        Audit(_db, actor, "Create", "CourseSection", section.Id, new { section.Title, CourseId = course.Id });
        await _db.SaveChangesAsync(ct);
        return ToDetail(course);
    }

    public async Task<LessonCourseDetailDto> UpdateSectionAsync(Guid sectionId, SaveCourseSectionRequest request, Actor actor, CancellationToken ct = default)
    {
        var section = await _db.Set<CourseSection>().FirstOrDefaultAsync(s => s.Id == sectionId, ct)
            ?? throw new NotFoundException("Section", sectionId);
        section.Title = Required(request.Title, "Title", 80);
        Audit(_db, actor, "Update", "CourseSection", section.Id, new { section.Title });
        await _db.SaveChangesAsync(ct);
        return ToDetail(await LoadCourseAsync(section.CourseId, tracking: false, ct));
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

        var fresh = new List<CourseLessonExercise>();
        foreach (var (item, i) in request.Exercises.Select((x, i) => (x, i)))
        {
            var kind = CourseLessonExercise.Kinds.Contains(item.Kind) ? item.Kind! : CourseLessonExercise.KindText;
            var languages = kind == CourseLessonExercise.KindSql ? CourseLessonExercise.SqlDialects
                : kind == CourseLessonExercise.KindCode ? CourseLessonExercise.CodeLanguages : [];
            var codeLanguage = (item.CodeLanguage ?? string.Empty).Trim().ToLowerInvariant();
            if (languages.Length > 0 && !languages.Contains(codeLanguage)) codeLanguage = languages[0];
            if (languages.Length == 0) codeLanguage = string.Empty;
            var environment = kind != CourseLessonExercise.KindText && CourseLessonExercise.Environments.Contains(item.Environment)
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
            fresh.Add(exercise);
        }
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

    public async Task<LessonFileContent> OpenLessonFileAsync(Guid fileId, CancellationToken ct = default)
    {
        var file = await _db.Set<CourseLessonFile>().AsNoTracking().FirstOrDefaultAsync(f => f.Id == fileId, ct)
            ?? throw new NotFoundException("File", fileId);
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
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().Include(l => l.Files)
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
        return new LessonSourceText(lesson.Title, result.Length > maxChars ? result[..maxChars] : result);
    }

    /// <summary>
    /// The material of the other lessons of the same course (lectures first): practice for a lesson that has
    /// little text of its own is made from what the course teaches.
    /// </summary>
    public async Task<string> GetCourseMaterialAsync(Guid lessonId, int maxChars, CancellationToken ct = default)
    {
        var courseId = await _db.Set<CourseLesson>().AsNoTracking().Where(l => l.Id == lessonId).Select(l => (Guid?)l.CourseId).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var others = await _db.Set<CourseLesson>().AsNoTracking()
            .Where(l => l.CourseId == courseId && l.Id != lessonId && !l.IsDeleted && !l.Section.IsDeleted)
            .Select(l => new { l.Id, Section = l.Section.Title, SectionOrder = l.Section.OrderIndex, l.OrderIndex })
            .ToListAsync(ct);
        var ordered = others
            .OrderBy(l => System.Text.RegularExpressions.Regex.IsMatch(l.Section, "lectur|лекци|лексия", System.Text.RegularExpressions.RegexOptions.IgnoreCase) ? 0 : 1)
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
        var done = await CompletedLessonIdsAsync(studentId, ct);
        var courses = await _db.Set<LessonCourse>().AsNoTracking()
            .Include(c => c.Lessons)
            .OrderBy(c => c.OrderIndex).ThenBy(c => c.CreatedAt)
            .ToListAsync(ct);
        return courses.Select(c => ToDto(c, c.Lessons.Count, c.Lessons.Count(l => done.Contains(l.Id)))).ToList();
    }

    public async Task<LessonCourseDetailDto> GetStudentCourseAsync(Guid userId, Guid courseId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var course = await LoadCourseAsync(courseId, tracking: false, ct);
        return ToDetail(course, await CompletedLessonIdsAsync(studentId, ct));
    }

    /// <summary>All lessons of a course in the order a student takes them: section by section, then along each path.</summary>
    private static List<CourseLesson> OrderedLessons(LessonCourse c)
    {
        var sectionOrder = c.Sections.Where(s => !s.IsDeleted).ToDictionary(s => s.Id, s => s.OrderIndex);
        return c.Lessons
            .Where(l => !l.IsDeleted && sectionOrder.ContainsKey(l.SectionId))
            .OrderBy(l => sectionOrder[l.SectionId]).ThenBy(l => l.OrderIndex)
            .ToList();
    }

    /// <summary>
    /// Lessons a student may open: every finished lesson, plus the first unfinished one. All later
    /// lessons wait until that one is finished.
    /// </summary>
    private static HashSet<Guid> OpenLessonIds(LessonCourse c, HashSet<Guid> done)
    {
        var open = new HashSet<Guid>();
        var reachedCurrent = false;
        foreach (var l in OrderedLessons(c))
        {
            if (done.Contains(l.Id)) open.Add(l.Id);
            else if (!reachedCurrent)
            {
                open.Add(l.Id);
                reachedCurrent = true;
            }
        }
        return open;
    }

    public async Task<LessonCourseDetailDto> CompleteLessonAsync(Guid userId, Guid lessonId, CancellationToken ct = default)
    {
        var studentId = await GetStudentIdAsync(_db, userId, ct);
        var lesson = await _db.Set<CourseLesson>().AsNoTracking().FirstOrDefaultAsync(l => l.Id == lessonId, ct)
            ?? throw new NotFoundException("Lesson", lessonId);
        var done = await CompletedLessonIdsAsync(studentId, ct);
        var course = await LoadCourseAsync(lesson.CourseId, tracking: false, ct);
        if (!OpenLessonIds(course, done).Contains(lessonId))
            throw new ForbiddenException("Finish the previous lesson first.", "lesson_locked");
        var already = done.Contains(lessonId);
        if (!already)
        {
            _db.Add(new CourseLessonCompletion { StudentId = studentId, LessonId = lessonId });
            await _db.SaveChangesAsync(ct);
        }
        return await GetStudentCourseAsync(userId, lesson.CourseId, ct);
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

    private async Task<HashSet<Guid>> CompletedLessonIdsAsync(Guid studentId, CancellationToken ct) =>
        (await _db.Set<CourseLessonCompletion>().AsNoTracking()
            .Where(c => c.StudentId == studentId)
            .Select(c => c.LessonId)
            .ToListAsync(ct)).ToHashSet();

    private static void Apply(LessonCourse course, SaveLessonCourseRequest request)
    {
        course.Title = Required(request.Title, "Title", 120);
        course.Description = Optional(request.Description, 500);
        course.Emoji = Optional(request.Emoji, 16) ?? LessonCourse.DefaultEmoji;
        course.Color = ColorHex(request.Color);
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
        HasImage = c.ImageStoredName != null,
        ImageVersion = c.ImageStoredName,
        LessonCount = lessonCount,
        CompletedLessons = completed
    };

    /// <summary>The course as admins see it: everything open, nothing finished.</summary>
    private static LessonCourseDetailDto ToDetail(LessonCourse c) => ToDetail(c, null);

    /// <summary>
    /// The course with its sections and lessons. With a student's finished lessons (<paramref name="done"/>),
    /// lessons after the first unfinished one are locked and sent without text or files.
    /// </summary>
    private static LessonCourseDetailDto ToDetail(LessonCourse c, HashSet<Guid>? done)
    {
        var open = done is null ? null : OpenLessonIds(c, done);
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
                IsCompleted = done?.Contains(l.Id) ?? false,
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
            HasImage = c.ImageStoredName != null,
            ImageVersion = c.ImageStoredName,
            LessonCount = lessons.Count,
            CompletedLessons = lessons.Count(l => l.IsCompleted),
            Sections = sections
        };
    }
}
