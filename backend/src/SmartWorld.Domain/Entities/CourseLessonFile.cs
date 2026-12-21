using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A file an admin attached to a <see cref="CourseLesson"/> (PDF, picture, document…). The bytes live on disk
/// under the uploads folder as <see cref="StoredName"/>; the database keeps only the description.
/// </summary>
public class CourseLessonFile : BaseEntity
{
    public Guid LessonId { get; set; }
    /// <summary>The name the file had on the admin's computer, shown to students.</summary>
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = "application/octet-stream";
    public long SizeBytes { get; set; }
    /// <summary>Random name of the file inside the uploads folder.</summary>
    public string StoredName { get; set; } = string.Empty;

    public CourseLesson Lesson { get; set; } = null!;
}
