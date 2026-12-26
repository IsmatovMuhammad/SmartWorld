using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>
/// The text of a practice task in another language. The AI writes it once and all students read the saved one.
/// The program and its result are not here: they are the same in every language.
/// </summary>
public class ExerciseTranslation : BaseEntity
{
    public Guid ExerciseId { get; set; }
    /// <summary>ru, en or tg.</summary>
    public string Language { get; set; } = "ru";
    public string Prompt { get; set; } = string.Empty;
    public string Hint { get; set; } = string.Empty;
    /// <summary>
    /// One per line. For a test question its four answers in the same order as in the task, for a typed question
    /// the accepted answers. Empty for a program.
    /// </summary>
    public string Answers { get; set; } = string.Empty;

    public CourseLessonExercise Exercise { get; set; } = null!;
}
