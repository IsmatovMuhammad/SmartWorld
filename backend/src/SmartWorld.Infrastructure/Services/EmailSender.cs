using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SmartWorld.Application.Interfaces;

namespace SmartWorld.Infrastructure.Services;

/// <summary>
/// Sends e-mail through the SMTP server in the "Email" configuration section
/// (Host, Port, UserName, Password, From, EnableSsl). Without a Host the e-mail is written to the log,
/// so password reset can still be tested locally (in Development only).
/// </summary>
public class EmailSender : IEmailSender
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<EmailSender> _logger;
    private readonly IHostEnvironment _environment;

    public EmailSender(IConfiguration configuration, ILogger<EmailSender> logger, IHostEnvironment environment)
    {
        _configuration = configuration;
        _logger = logger;
        _environment = environment;
    }

    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        var section = _configuration.GetSection("Email");
        var host = section["Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            // The body can hold a password-reset link, so it is only logged on a developer machine.
            if (_environment.IsDevelopment())
                _logger.LogWarning("Email is not configured (Email:Host). Message to {To} — {Subject}:\n{Body}", to, subject, htmlBody);
            else
                _logger.LogError("Email is not configured (Email:Host); a message to {To} ({Subject}) was not sent.", to, subject);
            return;
        }

        var from = section["From"] ?? section["UserName"] ?? "no-reply@smartworld.local";
        using var client = new SmtpClient(host, int.TryParse(section["Port"], out var port) ? port : 587)
        {
            EnableSsl = !bool.TryParse(section["EnableSsl"], out var ssl) || ssl,
            DeliveryMethod = SmtpDeliveryMethod.Network
        };
        if (!string.IsNullOrWhiteSpace(section["UserName"]))
            client.Credentials = new NetworkCredential(section["UserName"], section["Password"]);

        using var message = new MailMessage(from, to, subject, htmlBody) { IsBodyHtml = true };
        await client.SendMailAsync(message, ct);
        _logger.LogInformation("Email sent to {To}: {Subject}", to, subject);
    }
}
