using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SmartWorld.Application.Interfaces;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Loads the neural network's model into memory when the backend starts, so the first request of the day
/// does not wait for it. Ollama may start after the backend, so it tries a few times, then gives up quietly.
/// </summary>
public class AiWarmUpService : BackgroundService
{
    private const int Attempts = 5;
    private static readonly TimeSpan Pause = TimeSpan.FromSeconds(30);

    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<AiWarmUpService> _logger;

    public AiWarmUpService(IServiceScopeFactory scopes, ILogger<AiWarmUpService> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);
            for (var attempt = 1; attempt <= Attempts; attempt++)
            {
                using (var scope = _scopes.CreateScope())
                {
                    if (await scope.ServiceProvider.GetRequiredService<IAiService>().WarmUpAsync(stoppingToken))
                    {
                        _logger.LogInformation("The neural network's model is loaded and kept in memory.");
                        return;
                    }
                }
                if (attempt < Attempts) await Task.Delay(Pause, stoppingToken);
            }
            _logger.LogInformation("Ollama did not answer; the model will load on the first AI request.");
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
        }
    }
}
