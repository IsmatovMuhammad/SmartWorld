using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Learning.Tests.TestData;

/// <summary>SQLite does not know the PostgreSQL row lock "FOR UPDATE", so it is cut off before the command runs.</summary>
public class RemoveForUpdateInterceptor : DbCommandInterceptor
{
    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
        DbCommand command, CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        command.CommandText = command.CommandText.Replace("FOR UPDATE", "");
        return base.NonQueryExecutingAsync(command, eventData, result, cancellationToken);
    }
}
