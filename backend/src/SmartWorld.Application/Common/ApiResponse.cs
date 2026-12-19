namespace SmartWorld.Application.Common;

/// <summary>
/// Unified API response wrapper used across all SmartWorld endpoints.
/// </summary>
public class ApiResponse<T>
{
    public int StatusCode { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public IReadOnlyDictionary<string, string[]>? Errors { get; set; }

    /// <summary>Stable, language-neutral error code (e.g. "email_exists") for clients to translate.</summary>
    public string? ErrorCode { get; set; }

    /// <summary>Values for the translated error text, e.g. { "email": "a@b.c" }.</summary>
    public IReadOnlyDictionary<string, string>? ErrorArgs { get; set; }

    public static ApiResponse<T> Ok(T data, string message = "Success") =>
        new() { StatusCode = 200, Message = message, Data = data };

    public static ApiResponse<T> Created(T data, string message = "Created successfully") =>
        new() { StatusCode = 201, Message = message, Data = data };

    public static ApiResponse<T> Fail(
        int statusCode,
        string message,
        IReadOnlyDictionary<string, string[]>? errors = null,
        string? errorCode = null,
        IReadOnlyDictionary<string, string>? errorArgs = null) =>
        new() { StatusCode = statusCode, Message = message, Errors = errors, ErrorCode = errorCode, ErrorArgs = errorArgs };
}
