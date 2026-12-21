using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A course of lessons that an admin or the SuperAdmin builds on the Lessons page (e.g. "C++").
/// Every student sees it under Lessons, next to the built-in English course.
/// </summary>
public class LessonCourse : BaseEntity
{
    public const string DefaultColor = "#6C63FF";
    public const string DefaultEmoji = "📘";

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Emoji { get; set; } = DefaultEmoji;
    /// <summary>Course color as #RRGGBB, used for the cards and the lesson path.</summary>
    public string Color { get; set; } = DefaultColor;
    public int OrderIndex { get; set; }
    /// <summary>A picture the admin uploaded instead of the emoji: its file name in the uploads folder, or null.</summary>
    public string? ImageStoredName { get; set; }
    public string? ImageContentType { get; set; }

    public ICollection<CourseSection> Sections { get; set; } = [];
    public ICollection<CourseLesson> Lessons { get; set; } = [];
}
