using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi.Models;
using Serilog;
using SmartWorld.Application;
using SmartWorld.Application.Common;
using SmartWorld.Infrastructure;
using SmartWorld.Infrastructure.Data.Seed;
using SmartWorld.WebAPI.Middleware;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, services, configuration) =>
    configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .WriteTo.Console());

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        // Invalid request bodies (missing required fields, malformed JSON) use the same ApiResponse shape
        // as every other error, with a code the client can translate: "required" or "invalid_input".
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(e => e.Value is { Errors.Count: > 0 })
                .ToDictionary(
                    e => e.Key,
                    e => e.Value!.Errors.Select(x => string.IsNullOrEmpty(x.ErrorMessage) ? "The value is not valid." : x.ErrorMessage).ToArray());

            // A body that is not valid JSON produces a "$..." entry (plus a generic "request is required");
            // report the JSON problem first. Otherwise report the first invalid field.
            var jsonError = errors.FirstOrDefault(e => e.Key.StartsWith('$'));
            var first = jsonError.Key is not null ? jsonError : errors.FirstOrDefault();
            var field = (first.Key ?? string.Empty).TrimStart('$', '.');
            if (field.Length > 0) field = char.ToUpperInvariant(field[0]) + field[1..];
            if (field.Equals("request", StringComparison.OrdinalIgnoreCase)) field = string.Empty;
            var isRequired = jsonError.Key is null &&
                first.Value?.Any(m => m.EndsWith("field is required.", StringComparison.Ordinal)) == true;

            var response = ApiResponse<object>.Fail(
                StatusCodes.Status400BadRequest,
                "One or more validation errors occurred.",
                errors,
                isRequired ? "required" : "invalid_input",
                new Dictionary<string, string> { ["field"] = field });
            return new BadRequestObjectResult(response);
        };
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "SmartWorld API",
        Version = "v1",
        Description = "SmartWorld — English Learning Management Platform API"
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token."
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("SmartWorldCors", policy =>
    {
        policy.WithOrigins(
                builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
                ?? ["http://localhost:5173", "http://localhost:3000"])
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

await IdentitySeeder.SeedAsync(app.Services);

// Request logging must wrap the exception middleware, so it records the final status code
// (e.g. 404/400 from domain exceptions) instead of logging them as 500.
app.UseSerilogRequestLogging();
app.UseMiddleware<GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "SmartWorld API v1");
        options.DocumentTitle = "SmartWorld API Documentation";
    });
}

app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

if (!app.Environment.IsDevelopment())
    app.UseHsts();

// HTTP requests are redirected to HTTPS (https://localhost:7067 in development).
app.UseHttpsRedirection();
app.UseCors("SmartWorldCors");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
