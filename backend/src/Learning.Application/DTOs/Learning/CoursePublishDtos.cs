namespace Learning.Application.DTOs.Learning;

public record PublishCourseRequest
{
    public bool IsPublished { get; init; }
}

/// <summary>Whether students see the course now.</summary>
public record CoursePublishedDto(Guid Id, bool IsPublished);
