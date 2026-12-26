namespace Learning.Application.DTOs.Learning;

/// <summary>A course the student has joined, as the admin sees it in the student's profile.</summary>
public record ProfileCourseDto
{
    public Guid CourseId { get; init; }
    public string Title { get; init; } = string.Empty;
    public int CompletedLessons { get; init; }
    public int LessonCount { get; init; }
}
