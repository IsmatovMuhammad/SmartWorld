using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>
/// Example code the AI writes from a lesson and explains step by step; the student sees it before the practice tasks.
/// A lesson has one example per explanation language, shared by all its students.
/// </summary>
public class LessonExample : BaseEntity
{
    public Guid LessonId { get; set; }
    /// <summary>Language of the explanation: ru, en or tg.</summary>
    public string Language { get; set; } = "ru";
    /// <summary>A SQL dialect, python, javascript, or "text" when the lesson is not about code.</summary>
    public string CodeLanguage { get; set; } = string.Empty;
    /// <summary>SQL that creates the tables the example reads; empty for other code.</summary>
    public string Setup { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;

    public List<LessonExampleStep> Steps { get; set; } = [];
    public CourseLesson Lesson { get; set; } = null!;
}
