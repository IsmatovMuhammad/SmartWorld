using Learning.Application.DTOs.Practice;
using Learning.Application.DTOs.Records;

namespace Learning.Application.Interfaces;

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
