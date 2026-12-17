using System.ComponentModel.DataAnnotations;
using System.Buffers.Binary;
using System.Reflection;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Controllers;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Logging;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

public sealed class CompanySettingsTests
{
    [Test]
    public void UpdateRejectsAnUnpairedLogoBeforeConnecting()
    {
        var service = CreateService();
        var request = new UpdateCompanySettingsRequest
        {
            OrganizationName = "Example",
            SessionTimeInMinute = 30,
            ReportLogo = "data:image/png;base64,AAAA"
        };
        Assert.ThrowsAsync<ValidationException>(() => service.UpdateAsync(request, CancellationToken.None));
    }

    [Test]
    public void UpdateRejectsInvalidImagesBeforeConnecting()
    {
        var service = CreateService();
        var request = new UpdateCompanySettingsRequest
        {
            OrganizationName = "Example",
            SessionTimeInMinute = 30,
            ReportLogo = "data:image/png;base64,AAAA",
            NavigationLogo = "data:image/png;base64,AAAA"
        };
        Assert.ThrowsAsync<ValidationException>(() => service.UpdateAsync(request, CancellationToken.None));
    }

    [Test]
    public void UpdateRejectsTruncatedPngWithCorrectDimensions()
    {
        var image = new byte[24];
        new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }.CopyTo(image, 0);
        "IHDR"u8.CopyTo(image.AsSpan(12));
        BinaryPrimitives.WriteUInt32BigEndian(image.AsSpan(16), 512);
        BinaryPrimitives.WriteUInt32BigEndian(image.AsSpan(20), 512);
        var request = new UpdateCompanySettingsRequest
        {
            OrganizationName = "Example",
            SessionTimeInMinute = 30,
            ReportLogo = "data:image/png;base64," + Convert.ToBase64String(image),
            NavigationLogo = "data:image/png;base64,AAAA"
        };
        Assert.ThrowsAsync<ValidationException>(() => CreateService().UpdateAsync(request, CancellationToken.None));
    }

    [Test]
    public async Task ControllerForbidsAnUnauthorizedOwnerUpdate()
    {
        var controller = new CompanySettingsController(new DeniedCompanyService());
        var result = await controller.Update(new UpdateCompanySettingsRequest(), CancellationToken.None);
        Assert.That(result.Result, Is.InstanceOf<ForbidResult>());
    }

    [Test]
    public async Task PublicBrandingUsesRequestHostAndReturnsNotFoundForUnmappedHost()
    {
        var service = new PublicBrandingService();
        var controller = new CompanySettingsController(service)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };
        controller.Request.Host = new HostString("example.test", 443);
        var result = await controller.PublicBranding(CancellationToken.None);
        Assert.That(service.Host, Is.EqualTo("example.test"));
        Assert.That(result.Result, Is.InstanceOf<NotFoundResult>());
    }

    [Test]
    public async Task MissingLogoReturnsNoImageAndLogsWarning()
    {
        var logger = new RecordingLogger();
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var result = await ReadLogo(CreateService(logger), root, "company-512.png");

        Assert.That(result, Is.Null);
        Assert.That(logger.Warning, Does.Contain("company-512.png").And.Contain(root));
    }

    [Test]
    public async Task MissingNavigationLogoFallsBackToReportLogo()
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        var path = Path.Combine(root, "company-512.png");
        var image = new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 };
        try
        {
            await File.WriteAllBytesAsync(path, image);
            var logger = new RecordingLogger();
            var result = await ReadLogo(CreateService(logger), root, "company-512.png");
            Assert.That(result, Is.EqualTo("data:image/png;base64," + Convert.ToBase64String(image)));
            Assert.That(logger.Warning, Is.Null);
        }
        finally
        {
            File.Delete(path);
            Directory.Delete(root);
        }
    }

    private static Task<string?> ReadLogo(CompanySettingsService service, string root, string logo)
    {
        var method = typeof(CompanySettingsService).GetMethod("ReadLogoDataUrlAsync", BindingFlags.Instance | BindingFlags.NonPublic)!;
        return (Task<string?>)method.Invoke(service, [root, logo, CancellationToken.None])!;
    }

    private static CompanySettingsService CreateService(ILogger<CompanySettingsService>? logger = null)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=unused;Username=unused"
        }).Build();
        return new CompanySettingsService(new SqlConnectionService(config), null!, null!,
            logger ?? NullLogger<CompanySettingsService>.Instance);
    }

    private sealed class RecordingLogger : ILogger<CompanySettingsService>
    {
        public string? Warning { get; private set; }
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            if (logLevel == LogLevel.Warning) Warning = formatter(state, exception);
        }
    }

    private sealed class DeniedCompanyService : ICompanySettingsService
    {
        public Task<CompanySettingsResponse> GetAsync(CancellationToken cancellationToken) =>
            throw new UnauthorizedAccessException();
        public Task<CompanyBrandingResponse> GetBrandingAsync(CancellationToken cancellationToken) =>
            throw new UnauthorizedAccessException();
        public Task<CompanyBrandingResponse?> GetPublicBrandingAsync(string host, CancellationToken cancellationToken) =>
            throw new UnauthorizedAccessException();
        public Task<CompanySettingsResponse> UpdateAsync(UpdateCompanySettingsRequest request, CancellationToken cancellationToken) =>
            throw new UnauthorizedAccessException();
    }

    private sealed class PublicBrandingService : ICompanySettingsService
    {
        public string? Host { get; private set; }
        public Task<CompanyBrandingResponse?> GetPublicBrandingAsync(string host, CancellationToken cancellationToken)
        {
            Host = host;
            return Task.FromResult<CompanyBrandingResponse?>(null);
        }
        public Task<CompanySettingsResponse> GetAsync(CancellationToken cancellationToken) => throw new NotSupportedException();
        public Task<CompanySettingsResponse> UpdateAsync(UpdateCompanySettingsRequest request, CancellationToken cancellationToken) => throw new NotSupportedException();
        public Task<CompanyBrandingResponse> GetBrandingAsync(CancellationToken cancellationToken) => throw new NotSupportedException();
    }
}
