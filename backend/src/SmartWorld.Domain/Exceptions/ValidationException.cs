namespace SmartWorld.Domain.Exceptions;

public class ValidationException : DomainException
{
    public IReadOnlyDictionary<string, string[]> Errors { get; }

    public ValidationException(string message, string code = "validation", IReadOnlyDictionary<string, string>? args = null)
        : base(message, code, args)
    {
        Errors = new Dictionary<string, string[]>();
    }

    public ValidationException(
        IDictionary<string, string[]> errors,
        string code = "validation",
        IReadOnlyDictionary<string, string>? args = null)
        : base("One or more validation errors occurred.", code, args)
    {
        Errors = new Dictionary<string, string[]>(errors);
    }

    /// <summary>A single-field validation error with a code, e.g. Field("Price", "price_negative", "Price cannot be negative.").</summary>
    public static ValidationException Field(string field, string code, string message, IDictionary<string, string>? extraArgs = null)
    {
        var args = new Dictionary<string, string> { ["field"] = field };
        if (extraArgs is not null)
        {
            foreach (var (k, v) in extraArgs) args[k] = v;
        }
        return new ValidationException(new Dictionary<string, string[]> { [field] = [message] }, code, args);
    }
}
