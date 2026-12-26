using System.Net;
using System.Text.Json;
using Learning.Application.Common;
using Learning.Domain.Exceptions;

namespace Learning.WebAPI.Middleware;

/// <summary>
/// Catches unhandled exceptions across Learning API requests and formats uniform ApiResponse payloads.
/// </summary>
public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // The user closed the page before the answer was ready: not an error of the server.
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, message, errors) = exception switch
        {
            ValidationException validationEx => (
                (int)HttpStatusCode.BadRequest,
                validationEx.Message,
                validationEx.Errors),
            NotFoundException notFoundEx => (
                (int)HttpStatusCode.NotFound,
                notFoundEx.Message,
                null),
            ForbiddenException forbiddenEx => (
                (int)HttpStatusCode.Forbidden,
                forbiddenEx.Message,
                null),
            ConflictException conflictEx => (
                (int)HttpStatusCode.Conflict,
                conflictEx.Message,
                null),
            UnauthorizedAccessException unauthorizedEx => (
                (int)HttpStatusCode.Unauthorized,
                unauthorizedEx.Message,
                null),
            DomainException domainEx => (
                (int)HttpStatusCode.BadRequest,
                domainEx.Message,
                null),
            _ => (
                (int)HttpStatusCode.InternalServerError,
                "An unexpected error occurred in Learning API.",
                (IReadOnlyDictionary<string, string[]>?)null)
        };

        if (statusCode >= 500)
        {
            _logger.LogError(exception, "Unhandled exception while processing {Method} {Path}",
                context.Request.Method, context.Request.Path);
        }
        else
        {
            _logger.LogWarning("Handled domain exception ({StatusCode}) on {Method} {Path}: {Message}",
                statusCode, context.Request.Method, context.Request.Path, exception.Message);
        }

        context.Response.ContentType = "application/json";
        context.Response.StatusCode = statusCode;

        var (errorCode, errorArgs) = exception switch
        {
            DomainException domainEx => (domainEx.Code, domainEx.Args),
            UnauthorizedAccessException => ("unauthorized", (IReadOnlyDictionary<string, string>?)null),
            _ => ("server_error", null)
        };

        var response = ApiResponse<object>.Fail(statusCode, message, errors, errorCode, errorArgs);
        var json = JsonSerializer.Serialize(response, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        await context.Response.WriteAsync(json);
    }
}
