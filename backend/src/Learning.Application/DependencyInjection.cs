using System.Reflection;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace Learning.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Registers Learning Application layer services and FluentValidation validators.
    /// </summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(Assembly.GetExecutingAssembly());
        return services;
    }
}
