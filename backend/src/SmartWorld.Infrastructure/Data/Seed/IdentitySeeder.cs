using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SmartWorld.Domain.Common;
using SmartWorld.Infrastructure.Identity;

namespace SmartWorld.Infrastructure.Data.Seed;

/// <summary>
/// Applies migrations, ensures the four roles exist and creates the single SuperAdmin account.
/// No other users or demo data are ever created.
/// The SuperAdmin credentials are read from configuration (Seed:SuperAdmin:Email / Seed:SuperAdmin:Password,
/// or environment variables Seed__SuperAdmin__Email / Seed__SuperAdmin__Password).
/// </summary>
public static class IdentitySeeder
{
    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var services = scope.ServiceProvider;
        var logger = services.GetRequiredService<ILoggerFactory>().CreateLogger("IdentitySeeder");

        try
        {
            var dbContext = services.GetRequiredService<AppDbContext>();

            // Creates the database if it does not exist and applies any pending migrations.
            logger.LogInformation("Applying EF Core migrations for SmartWorld (if any)...");
            await dbContext.Database.MigrateAsync();

            var roleManager = services.GetRequiredService<RoleManager<ApplicationRole>>();
            foreach (var roleName in Roles.All)
            {
                if (!await roleManager.RoleExistsAsync(roleName))
                {
                    await roleManager.CreateAsync(new ApplicationRole
                    {
                        Name = roleName,
                        Description = $"SmartWorld {roleName} role"
                    });
                }
            }

            await EnsureSingleSuperAdminAsync(services, logger);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "IdentitySeeder encountered an issue during startup seeding.");
        }
    }

    private static async Task EnsureSingleSuperAdminAsync(IServiceProvider services, ILogger logger)
    {
        var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();

        var existingSuperAdmins = await userManager.GetUsersInRoleAsync(Roles.SuperAdmin);
        if (existingSuperAdmins.Count > 0)
        {
            if (existingSuperAdmins.Count > 1)
            {
                logger.LogError("More than one SuperAdmin account exists ({Count}). Only one is allowed.", existingSuperAdmins.Count);
            }
            return;
        }

        var configuration = services.GetRequiredService<IConfiguration>();
        var email = configuration["Seed:SuperAdmin:Email"]?.Trim().ToLowerInvariant();
        var password = configuration["Seed:SuperAdmin:Password"];

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogError(
                "SuperAdmin is not configured. Set Seed:SuperAdmin:Email and Seed:SuperAdmin:Password " +
                "(appsettings or environment variables Seed__SuperAdmin__Email / Seed__SuperAdmin__Password).");
            return;
        }

        if (await userManager.FindByEmailAsync(email) is not null)
        {
            logger.LogError("Cannot seed SuperAdmin: a non-SuperAdmin account with email {Email} already exists.", email);
            return;
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FirstName = "Super",
            LastName = "Admin",
            IsActive = true
        };

        // UserManager stores only the password hash.
        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            logger.LogError("Could not create SuperAdmin {Email}: {Errors}",
                email, string.Join(", ", result.Errors.Select(e => e.Description)));
            return;
        }

        await userManager.AddToRoleAsync(user, Roles.SuperAdmin);
        logger.LogInformation("Created SuperAdmin account {Email}.", email);
    }
}
