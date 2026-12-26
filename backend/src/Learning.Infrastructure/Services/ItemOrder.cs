using Learning.Domain.Exceptions;

namespace Learning.Infrastructure.Services;

/// <summary>Puts items into the order an admin chose by dragging cards.</summary>
public static class ItemOrder
{
    /// <summary>
    /// The named items share out the places they already had, in the new order; all others stay where they are.
    /// Example: A B C D with [C, A] gives C B A D.
    /// </summary>
    public static List<T> Arrange<T>(List<T> items, List<Guid> ids, Func<T, Guid> idOf)
    {
        var named = items.Where(i => ids.Contains(idOf(i))).ToDictionary(idOf);
        // A repeated id, or one that is no longer there: the admin's page is out of date.
        if (ids.Count == 0 || named.Count != ids.Count)
            throw ValidationException.Field("Ids", "order_invalid", "The list has changed. Reload the page and try again.");

        var next = 0;
        return items.Select(i => named.ContainsKey(idOf(i)) ? named[ids[next++]] : i).ToList();
    }
}
