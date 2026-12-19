using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SmartWorld.Infrastructure.Data;

namespace SmartWorld.Infrastructure.Services;

/// <summary>Creates the new monthly invoices and marks overdue ones, once at startup and then every hour.</summary>
public class BillingBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<BillingBackgroundService> _logger;

    public BillingBackgroundService(IServiceScopeFactory scopes, ILogger<BillingBackgroundService> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Give migrations/seeding a moment to finish on startup.
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                using var scope = _scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                await PaymentService.SyncAsync(db, null, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Monthly billing sync failed.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
