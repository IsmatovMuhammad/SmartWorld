namespace SmartWorld.Domain.Exceptions;

public class NotFoundException : DomainException
{
    public NotFoundException(string message, string code = "not_found", IReadOnlyDictionary<string, string>? args = null)
        : base(message, code, args)
    {
    }

    /// <summary>Code "not_found" with the entity name as argument, e.g. { entity: "Student" }.</summary>
    public NotFoundException(string entityName, object key)
        : base($"{entityName} with identifier '{key}' was not found.", "not_found",
            new Dictionary<string, string> { ["entity"] = entityName })
    {
    }
}
