namespace SmartWorld.Domain.Exceptions;

public class ConflictException : DomainException
{
    public ConflictException(string message, string code = "conflict", IReadOnlyDictionary<string, string>? args = null)
        : base(message, code, args)
    {
    }
}
