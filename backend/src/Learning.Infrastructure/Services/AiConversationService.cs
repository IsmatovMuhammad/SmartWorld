using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Learning.Application.DTOs.Ai;
using Learning.Application.Interfaces;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Services;

/// <summary>Stores the conversations of admins with the AI assistant.</summary>
public class AiConversationService : IAiConversationService
{
    private const int MaxConversations = 200;
    private const int MaxTitle = 80;
    private const int MaxContent = 20000;

    private readonly AppDbContext _db;
    private readonly IAiService _ai;

    public AiConversationService(AppDbContext db, IAiService ai)
    {
        _db = db;
        _ai = ai;
    }

    public Task<List<AiConversationDto>> GetAllAsync(Guid userId, CancellationToken ct = default) =>
        _db.AiConversations.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.LastMessageAt)
            .Take(MaxConversations)
            .Select(c => new AiConversationDto { Id = c.Id, Title = c.Title, Language = c.Language, LastMessageAt = c.LastMessageAt })
            .ToListAsync(ct);

    public async Task<AiConversationDetailDto> GetAsync(Guid userId, Guid id, CancellationToken ct = default)
    {
        var conversation = await FindAsync(userId, id, ct);
        var messages = await _db.AiConversationMessages.AsNoTracking()
            .Where(m => m.ConversationId == id)
            .OrderBy(m => m.CreatedAt)
            .Select(m => new AiChatMessage { Role = m.Role, Content = m.Content })
            .ToListAsync(ct);
        return new AiConversationDetailDto { Id = conversation.Id, Language = conversation.Language, Messages = messages };
    }

    public async Task<AiConversationDto> CreateAsync(Guid userId, CreateAiConversationRequest request, CancellationToken ct = default)
    {
        var title = Regex.Replace(Required(request.Question, "Question", MaxContent), @"\s+", " ");
        if (title.Length > MaxTitle) title = title[..(MaxTitle - 1)].TrimEnd() + "…";
        var conversation = new AiConversation { UserId = userId, Title = title, Language = LanguageOf(request.Language) };
        _db.AiConversations.Add(conversation);
        await _db.SaveChangesAsync(ct);
        return new AiConversationDto
        {
            Id = conversation.Id, Title = conversation.Title, Language = conversation.Language, LastMessageAt = conversation.LastMessageAt
        };
    }

    public async Task<AiChatResponse> ChatAsync(Guid userId, AiChatRequest request, CancellationToken ct = default)
    {
        if (request.ConversationId is not { } id) return await _ai.ChatAsync(request, ct);

        var conversation = await FindAsync(userId, id, ct);
        var question = Required(request.Messages.LastOrDefault(m => m.Role == "user")?.Content, "Messages", MaxContent);
        conversation.Language = LanguageOf(request.Language);
        // Saved before the network answers: the question stays in the history even when the answer fails.
        await AppendAsync(conversation, "user", question, ct);
        var response = await _ai.ChatAsync(request, ct);
        if (response.Reply.Length > 0) await AppendAsync(conversation, "assistant", response.Reply, ct);
        return response;
    }

    public async Task DeleteAsync(Guid userId, Guid id, CancellationToken ct = default)
    {
        _db.AiConversations.Remove(await FindAsync(userId, id, ct));
        await _db.SaveChangesAsync(ct);
    }

    private async Task<AiConversation> FindAsync(Guid userId, Guid id, CancellationToken ct) =>
        await _db.AiConversations.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId, ct)
        ?? throw new NotFoundException("Conversation", id);

    private async Task AppendAsync(AiConversation conversation, string role, string content, CancellationToken ct)
    {
        _db.AiConversationMessages.Add(new AiConversationMessage { ConversationId = conversation.Id, Role = role, Content = content });
        conversation.LastMessageAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    private static string LanguageOf(string? language) => language == "en" ? "en" : "ru";
}
