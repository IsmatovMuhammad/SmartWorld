namespace Learning.Application.DTOs.Learning;

/// <summary>A course shown inside another one, e.g. "SQL" inside ".NET".</summary>
public record IncludedCourseDto
{
    /// <summary>Id of the link itself: used to rename or remove it. The course has its own id in <see cref="Course"/>.</summary>
    public Guid Id { get; init; }
    /// <summary>The name to show: the special one for this place, or else the course's own name.</summary>
    public string Title { get; init; } = string.Empty;
    /// <summary>The course itself; for a student with their progress.</summary>
    public LessonCourseDto Course { get; init; } = new();
}

public record AddCourseIncludeRequest
{
    /// <summary>The course to place inside.</summary>
    public Guid CourseId { get; init; }
    /// <summary>Its name inside the outer course; empty keeps its own name.</summary>
    public string? Title { get; init; }
}

public record RenameCourseIncludeRequest
{
    /// <summary>The new name; empty goes back to the course's own name.</summary>
    public string? Title { get; init; }
}
