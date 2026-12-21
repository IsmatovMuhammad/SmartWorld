using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class HomeworkSubmission : BaseEntity
{
    public Guid HomeworkId { get; set; }
    public Guid StudentId { get; set; }
    public string AnswerText { get; set; } = string.Empty;
    public string? AttachmentUrl { get; set; }
    /// <summary>The student's answers to the homework questions as JSON: {questionId: answer}.</summary>
    public string? AnswersJson { get; set; }
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
    public int? Score { get; set; }
    public string? TeacherFeedback { get; set; }
    public DateTime? GradedAt { get; set; }
    public HomeworkSubmissionStatus Status { get; set; } = HomeworkSubmissionStatus.Submitted;

    public Homework Homework { get; set; } = null!;
    public Student Student { get; set; } = null!;
}
