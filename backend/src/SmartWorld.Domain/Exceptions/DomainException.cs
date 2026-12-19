namespace SmartWorld.Domain.Exceptions;

/// <summary>
/// Base exception for SmartWorld domain rule violations.
/// <see cref="Code"/> is a stable, language-neutral error code (e.g. "email_exists") that clients translate;
/// <see cref="Args"/> carries the values to insert into the translated text. The English message stays
/// available for logs and API consumers.
/// </summary>
public class DomainException : Exception
{
    public string Code { get; }
    public IReadOnlyDictionary<string, string> Args { get; }

    public DomainException(string message, string code = "error", IReadOnlyDictionary<string, string>? args = null)
        : base(message)
    {
        Code = code;
        Args = args ?? new Dictionary<string, string>();
    }

    public DomainException(string message, Exception innerException) : base(message, innerException)
    {
        Code = "error";
        Args = new Dictionary<string, string>();
    }
}
