using LiveGenFormEngineServer.Controllers;
using LiveGenFormEngineServer.Services;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class AIFormTrainerRegistrationTests
{
    [Test]
    public void RegistersAutomationAndItsGenerationDependencies()
    {
        var services = new ServiceCollection();
        RegisterServices.Register(services);

        Assert.Multiple(() =>
        {
            Assert.That(services, Has.Some.Matches<ServiceDescriptor>(service =>
                service.ServiceType == typeof(IAIFormTrainerAutomationService) &&
                service.ImplementationType == typeof(AIFormTrainerAutomationService) &&
                service.Lifetime == ServiceLifetime.Singleton));
            Assert.That(services, Has.Some.Matches<ServiceDescriptor>(service =>
                service.ServiceType == typeof(IAIFormGenerationService) &&
                service.ImplementationType == typeof(AIFormGenerationService) &&
                service.Lifetime == ServiceLifetime.Scoped));
            Assert.That(services, Has.Some.Matches<ServiceDescriptor>(service =>
                service.ServiceType == typeof(AIController) &&
                service.Lifetime == ServiceLifetime.Scoped));
        });
    }
}
