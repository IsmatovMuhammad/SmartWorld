using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Infrastructure.Authentication;
using Learning.Infrastructure.Data;
using Learning.Infrastructure.Identity;
using Learning.Infrastructure.Repositories;
using Learning.Infrastructure.Services;
using Learning.Infrastructure.Services.CodeRunning;

namespace Learning.Infrastructure;

public static class DependencyInjection
{
    /// <summary>
    /// Registers PostgreSQL AppDbContext, ASP.NET Core Identity, JWT Authentication, and Infrastructure services for Learning.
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
            .AddPolicy("StudentAccess", policy => policy.RequireRole(Roles.All))
            // A plain [Authorize] also needs a current role: a token of a role that no longer exists opens nothing.
            .SetDefaultPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireRole(Roles.All).Build());

        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<IAuthService, AuthService>();

        services.AddScoped<IUserManagementService, UserManagementService>();
        services.AddScoped<IBranchService, BranchService>();
        services.AddScoped<StudentLearningService>();
        services.AddScoped<IStudentLearningService>(sp => sp.GetRequiredService<StudentLearningService>());
        services.AddScoped<IRecordsService, RecordsService>();
        services.AddScoped<ILearningPathService, LearningPathService>();
        services.AddScoped<ILessonCourseService, LessonCourseService>();
        services.AddScoped<ICourseIncludeService, CourseIncludeService>();
        services.AddScoped<ICourseBundleService, CourseBundleService>();
        services.AddScoped<ICoursePublishService, CoursePublishService>();
        // The neural network: Google's Gemini API. Its key is Ai:ApiKey or GEMINI_API_KEY.
        services.AddHttpClient<IAiService, GeminiAiService>(client =>
        {
            var baseUrl = configuration["Ai:BaseUrl"] is { Length: > 0 } url ? url : GeminiAiService.DefaultBaseUrl;
            client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
            // Reading a long lesson aloud takes minutes; other requests have shorter limits of their own.
            client.Timeout = TimeSpan.FromMinutes(8);
        });
        services.AddScoped<IAiConversationService, AiConversationService>();
        services.AddScoped<ILessonExampleService, LessonExampleService>();
        services.AddScoped<IExerciseTranslationService, ExerciseTranslationService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<ITopUpService, TopUpService>();
        services.AddScoped<MainCourseFinder>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IOperationsService, OperationsService>();
        services.AddScoped<IPracticeService, PracticeService>();
        services.AddSingleton<ICodeRunner, LocalCodeRunner>();
        services.AddScoped<IAiUsageService, AiUsageService>();
        services.AddScoped<IEmailSender, EmailSender>();

        return services;
    }
}
