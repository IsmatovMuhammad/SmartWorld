using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// Spaced-repetition state of one dictionary word for one student ("Words" section).
/// The better the student knows the word, the higher the box and the later it comes back.
/// </summary>
public class WordCard : BaseEntity
{
    public Guid StudentId { get; set; }
    /// <summary>The English word, as it appears in the front-end dictionary.</summary>
    public string Word { get; set; } = string.Empty;
    public int Box { get; set; }
    public DateOnly DueDate { get; set; }
    public int TimesKnown { get; set; }
    public int TimesForgotten { get; set; }

    public Student Student { get; set; } = null!;
}
