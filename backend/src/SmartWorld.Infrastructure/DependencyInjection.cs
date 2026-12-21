using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;
using SmartWorld.Infrastructure.Authentication;
using SmartWorld.Infrastructure.Data;
using SmartWorld.Infrastructure.Identity;
using SmartWorld.Infrastructure.Repositories;
using SmartWorld.Infrastructure.Services;

namespace SmartWorld.Infrastructure;

public static class DependencyInjection
{
    /// <summary>
    /// Registers PostgreSQL AppDbContext, ASP.NET Core Identity, JWT Authentication, and Infrastructure services for SmartWorld.
    /// </summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' was not found.");

        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql =>
                npgsql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName)));

        services.AddIdentity<ApplicationUser, ApplicationRole>(options =>
            {
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = false;
                options.Password.RequiredLength = 8;
                options.User.RequireUniqueEmail = true;
            })
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders();

        var jwtSection = configuration.GetSection(JwtOptions.SectionName);
        services.Configure<JwtOptions>(jwtSection);
        services.Configure<GoogleAuthOptions>(configuration.GetSection(GoogleAuthOptions.SectionName));
        services.AddSingleton<GoogleTokenValidator>();
        var jwtOptions = jwtSection.Get<JwtOptions>() ?? new JwtOptions();

        if (string.IsNullOrWhiteSpace(jwtOptions.Key) || jwtOptions.Key.Length < 32)
        {
            throw new InvalidOperationException("Jwt:Key must be configured with at least 32 characters.");
        }

        services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwtOptions.Issuer,
                    ValidAudience = jwtOptions.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
                    ClockSkew = TimeSpan.Zero,
                    RoleClaimType = ClaimTypes.Role,
                    NameClaimType = ClaimTypes.NameIdentifier
                };

                // Reject tokens of users that were deleted or deactivated after the token was issued.
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var idValue = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                        if (!Guid.TryParse(idValue, out var userId))
                        {
                            context.Fail("Invalid token subject.");
                            return;
                        }

                        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                        var active = await db.Users.AnyAsync(u => u.Id == userId && u.IsActive);
                        if (!active) context.Fail("Account is no longer active.");
                    }
                };
            });

        services.AddAuthorizationBuilder()
            .AddPolicy("SuperAdminOnly", policy => policy.RequireRole(Roles.SuperAdmin))
            .AddPolicy("AdminOrAbove", policy => policy.RequireRole(Roles.SuperAdmin, Roles.Admin))
            .AddPolicy("TeacherOrAbove", policy => policy.RequireRole(Roles.SuperAdmin, Roles.Admin, Roles.Teacher))
            .AddPolicy("StudentAccess", policy => policy.RequireRole(Roles.SuperAdmin, Roles.Admin, Roles.Teacher, Roles.Student));

        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<IAuthService, AuthService>();

        services.AddScoped<IUserManagementService, UserManagementService>();
        services.AddScoped<IBranchService, BranchService>();
        services.AddScoped<IAcademicService, AcademicService>();
        services.AddScoped<StudentLearningService>();
        services.AddScoped<IStudentLearningService>(sp => sp.GetRequiredService<StudentLearningService>());
        services.AddScoped<IRecordsService, RecordsService>();
        services.AddScoped<ILearningPathService, LearningPathService>();
        services.AddScoped<ILessonCourseService, LessonCourseService>();
        // The local neural network (Ollama). Answers of a small model on a laptop can take a minute or two.
        services.AddHttpClient<IAiService, OllamaAiService>(client =>
        {
            var baseUrl = configuration["Ai:BaseUrl"] is { Length: > 0 } url ? url : "http://localhost:11434";
            client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
            client.Timeout = TimeSpan.FromMinutes(5);
        });
        services.AddHostedService<AiWarmUpService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddHostedService<BillingBackgroundService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IClassroomService, ClassroomService>();
        services.AddScoped<IJournalService, JournalService>();
        services.AddScoped<IOperationsService, OperationsService>();
        services.AddScoped<IPracticeService, PracticeService>();
        services.AddScoped<IEmailSender, EmailSender>();

        return services;
    }
}
