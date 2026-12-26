using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>
/// A course of lessons that an admin or the SuperAdmin builds on the Lessons page (e.g. "C++").
/// Once it is published, every student sees it under Lessons, next to the built-in English course.
/// </summary>
public class LessonCourse : BaseEntity
{
    public const string DefaultColor = "#6C63FF";
    public const string DefaultEmoji = "📘";

    /// <summary>What a new course costs, in somoni, until an admin sets another price.</summary>
    public const decimal DefaultPrice = 5;
    public const decimal MaxPrice = 10_000;

    public const string CategoryProgramming = "programming";
    public const string CategoryLanguages = "languages";
    /// <summary>Where a course is shown on the Lessons page. cluster1 … cluster5: preparation for the entrance exams.</summary>
    public static readonly string[] Categories =
        [CategoryProgramming, "cluster1", "cluster2", "cluster3", "cluster4", "cluster5", CategoryLanguages];

    /// <summary>How long a course is called new after it was created.</summary>
    public static readonly TimeSpan NewPeriod = TimeSpan.FromDays(14);

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Emoji { get; set; } = DefaultEmoji;
    /// <summary>Course color as #RRGGBB, used for the cards and the lesson path.</summary>
    public string Color { get; set; } = DefaultColor;
    /// <summary>One of <see cref="Categories"/>.</summary>
    public string Category { get; set; } = CategoryProgramming;
    /// <summary>What a student pays once to open the course, in somoni. 0: the course is free.</summary>
    public decimal Price { get; set; } = DefaultPrice;
    /// <summary>
    /// What this course and all the courses inside it cost when bought together, in somoni (e.g. 10 instead of 5 + 5 + 5).
    /// Null: there is no discount, every course is bought on its own.
    /// </summary>
    public decimal? BundlePrice { get; set; }
    /// <summary>False: a draft that only admins see. A new course is a draft until an admin publishes it.</summary>
    public bool IsPublished { get; set; }
    public int OrderIndex { get; set; }
    /// <summary>A picture the admin uploaded instead of the emoji: its file name in the uploads folder, or null.</summary>
    public string? ImageStoredName { get; set; }
    public string? ImageContentType { get; set; }

    public ICollection<CourseSection> Sections { get; set; } = [];
    public ICollection<CourseLesson> Lessons { get; set; } = [];
    /// <summary>Other courses shown inside this one, e.g. "SQL" and "C#" inside ".NET".</summary>
    public ICollection<CourseInclude> Includes { get; set; } = [];

    /// <summary>A student who has joined keeps the course even when it is hidden later: they may have paid for it.</summary>
    public bool IsVisibleTo(bool enrolled) => IsPublished || enrolled;

    public bool IsNewAt(DateTime now) => now - CreatedAt < NewPeriod;
}
