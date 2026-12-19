using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Homework : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid TeacherId { get; set; }
    public Guid? LessonId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime DueDate { get; set; }
    public int MaxScore { get; set; } = 100;
    public bool IsExtraPractice { get; set; }

    public Group Group { get; set; } = null!;
    public Teacher Teacher { get; set; } = null!;
    public Lesson? Lesson { get; set; }
    public ICollection<HomeworkSubmission> Submissions { get; set; } = [];
}
