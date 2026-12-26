using Learning.Application.DTOs.Learning;

namespace Learning.Application.Interfaces;

/// <summary>One lower price for a course together with all the courses inside it: admins set it, students buy.</summary>
public interface ICourseBundleService
{
    /// <summary>
    /// Saves the lower price; null takes it away. Throws Validation unless it is above 0 and below what the courses cost one by one.
    /// </summary>
    Task<LessonCourseDetailDto> SetPriceAsync(Guid courseId, decimal? price, Actor actor, CancellationToken ct = default);

    /// <summary>
    /// Takes the money from the student's balance once and opens every course they do not have yet.
    /// Throws Conflict when the price differs from <paramref name="agreedPrice"/> or the balance is too low.
    /// </summary>
    Task<LessonCourseDetailDto> BuyAsync(Guid userId, Guid courseId, decimal agreedPrice, CancellationToken ct = default);
}
