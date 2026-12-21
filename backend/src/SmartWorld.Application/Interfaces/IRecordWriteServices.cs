using SmartWorld.Application.DTOs.Practice;
using SmartWorld.Application.DTOs.Records;

namespace SmartWorld.Application.Interfaces;

/// <summary>Teacher work in class: homework and exams. Students submit homework.</summary>
public interface IClassroomService
{
    Task<HomeworkRecordDto> CreateHomeworkAsync(HomeworkRequest request, Actor actor, CancellationToken ct = default);
    Task<HomeworkRecordDto> UpdateHomeworkAsync(Guid id, HomeworkRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteHomeworkAsync(Guid id, Actor actor, CancellationToken ct = default);
    Task<HomeworkSubmissionsDto> GetHomeworkSubmissionsAsync(Guid id, Actor actor, CancellationToken ct = default);
    Task<HomeworkSubmissionDto> GradeSubmissionAsync(Guid submissionId, GradeHomeworkRequest request, Actor actor, CancellationToken ct = default);
    Task<HomeworkRecordDto> SubmitHomeworkAsync(Guid homeworkId, SubmitHomeworkRequest request, Actor actor, CancellationToken ct = default);
    Task<HomeworkRecordDto> SubmitLevelAsync(Guid homeworkId, string levelId, SubmitLevelRequest request, Actor actor, CancellationToken ct = default);

    Task<ExamRecordDto> CreateExamAsync(ExamRequest request, Actor actor, CancellationToken ct = default);
    Task<ExamRecordDto> UpdateExamAsync(Guid id, ExamRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteExamAsync(Guid id, Actor actor, CancellationToken ct = default);
    Task<ExamResultsDto> GetExamResultsAsync(Guid id, Actor actor, CancellationToken ct = default);
    Task<ExamResultsDto> SaveExamResultsAsync(Guid id, SaveExamResultsRequest request, Actor actor, CancellationToken ct = default);
}

/// <summary>Admin: centre expenses.</summary>
public interface IOperationsService
{
    Task<ExpenseRecordDto> CreateExpenseAsync(ExpenseRequest request, Actor actor, CancellationToken ct = default);
    Task<ExpenseRecordDto> UpdateExpenseAsync(Guid id, ExpenseRequest request, Actor actor, CancellationToken ct = default);
    Task DeleteExpenseAsync(Guid id, Actor actor, CancellationToken ct = default);
}

/// <summary>Student practice that used to live only in the browser: words and the Leo chat.</summary>
public interface IPracticeService
{
    Task<WordsProgressDto> GetWordsAsync(Guid userId, CancellationToken ct = default);
    Task<WordsProgressDto> AnswerWordAsync(Guid userId, AnswerWordRequest request, CancellationToken ct = default);
    /// <summary>One-time move of progress kept in the browser. Ignored when the student already has words on the server.</summary>
    Task<WordsProgressDto> ImportWordsAsync(Guid userId, WordsProgressDto progress, CancellationToken ct = default);

    Task<List<LeoChatMessageDto>> GetLeoChatAsync(Guid userId, CancellationToken ct = default);
    Task<List<LeoChatMessageDto>> AppendLeoChatAsync(Guid userId, AppendLeoMessagesRequest request, CancellationToken ct = default);
    Task ClearLeoChatAsync(Guid userId, CancellationToken ct = default);
}

/// <summary>Sends e-mail. When no mail server is configured the message is written to the log instead.</summary>
public interface IEmailSender
{
    Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default);
}
