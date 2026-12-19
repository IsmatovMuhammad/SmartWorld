namespace SmartWorld.Domain.Exceptions;

public class ForbiddenException : DomainException
{
    public ForbiddenException(
        string message = "You do not have permission to perform this action.",
        string code = "forbidden",
        IReadOnlyDictionary<string, string>? args = null)
        : base(message, code, args)
    {
    }
}
