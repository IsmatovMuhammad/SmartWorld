namespace Learning.Application.DTOs.Learning;

/// <summary>What the student sends to open a course.</summary>
public record EnrollCourseRequest
{
    /// <summary>The price the student saw and agreed to, in somoni. When the course costs another amount now, nothing is paid.</summary>
    public decimal Price { get; init; }
}
