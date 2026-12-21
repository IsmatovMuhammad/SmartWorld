using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>One lesson (a node on the path) of a <see cref="LessonCourse"/>: a title and the lesson text.</summary>
public class CourseLesson : BaseEntity
{
    public Guid CourseId { get; set; }
    /// <summary>The section the lesson belongs to; <see cref="OrderIndex"/> is its place inside that section.</summary>
    public Guid SectionId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Emoji { get; set; } = "⭐";
    /// <summary>Text the lecture is read aloud with (written by the AI, checked by an admin); empty when there is none.</summary>
    public string Narration { get; set; } = string.Empty;
    /// <summary>"ru" or "en": the voice the narration is read with.</summary>
    public string NarrationLanguage { get; set; } = "ru";
    public int OrderIndex { get; set; }

    public LessonCourse Course { get; set; } = null!;
    public CourseSection Section { get; set; } = null!;
    public ICollection<CourseLessonFile> Files { get; set; } = [];
    public ICollection<CourseLessonExercise> Exercises { get; set; } = [];
}
