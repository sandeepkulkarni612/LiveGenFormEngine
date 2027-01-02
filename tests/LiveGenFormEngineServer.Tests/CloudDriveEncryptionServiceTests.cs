using System.Security.Cryptography;
using LiveGenFormEngineServer.Services;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

[TestFixture]
public sealed class CloudDriveEncryptionServiceTests
{
    private const string EncryptionKey = "test-only-cloud-drive-key";
    private string _tempDirectory = null!;

    [SetUp]
    public void SetUp()
    {
        _tempDirectory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(_tempDirectory);
    }

    [TearDown]
    public void TearDown()
    {
        if (Directory.Exists(_tempDirectory))
        {
            Directory.Delete(_tempDirectory, recursive: true);
        }
    }

    [TestCase(0)]
    [TestCase(257)]
    [TestCase(1_048_593)]
    public void EncryptAndDecryptFile_RoundTripsData(int length)
    {
        var plaintext = RandomNumberGenerator.GetBytes(length);
        var inputPath = Path.Combine(_tempDirectory, "input.bin");
        var encryptedPath = Path.Combine(_tempDirectory, "stored.aes");
        var decryptedPath = Path.Combine(_tempDirectory, "output.bin");
        File.WriteAllBytes(inputPath, plaintext);

        CloudDriveEncryptionService.EncryptFile(inputPath, encryptedPath, EncryptionKey);
        CloudDriveEncryptionService.DecryptFile(encryptedPath, decryptedPath, EncryptionKey);

        Assert.That(File.ReadAllBytes(decryptedPath), Is.EqualTo(plaintext));
    }

    [Test]
    public void DecryptFile_ReadsExistingCbcFiles()
    {
        var plaintext = RandomNumberGenerator.GetBytes(128);
        var inputPath = Path.Combine(_tempDirectory, "input.bin");
        var encryptedPath = Path.Combine(_tempDirectory, "legacy.aes");
        var decryptedPath = Path.Combine(_tempDirectory, "output.bin");
        File.WriteAllBytes(inputPath, plaintext);

        AESFileEncryptionUtilityService.EncryptFile(inputPath, encryptedPath, EncryptionKey);
        CloudDriveEncryptionService.DecryptFile(encryptedPath, decryptedPath, EncryptionKey);

        Assert.That(File.ReadAllBytes(decryptedPath), Is.EqualTo(plaintext));
    }

    [Test]
    public void DecryptFile_RejectsTamperedGcmDataAndRemovesPartialOutput()
    {
        var inputPath = Path.Combine(_tempDirectory, "input.bin");
        var encryptedPath = Path.Combine(_tempDirectory, "stored.aes");
        var decryptedPath = Path.Combine(_tempDirectory, "output.bin");
        File.WriteAllBytes(inputPath, RandomNumberGenerator.GetBytes(1_048_593));
        CloudDriveEncryptionService.EncryptFile(inputPath, encryptedPath, EncryptionKey);

        using (var encrypted = new FileStream(encryptedPath, FileMode.Open, FileAccess.ReadWrite))
        {
            encrypted.Position = 8 + 1 + sizeof(long) + sizeof(uint) + 12;
            var originalByte = encrypted.ReadByte();
            encrypted.Position--;
            encrypted.WriteByte((byte)(originalByte ^ 0x01));
        }

        Assert.Catch<CryptographicException>(
            () => CloudDriveEncryptionService.DecryptFile(encryptedPath, decryptedPath, EncryptionKey));
        Assert.That(File.Exists(decryptedPath), Is.False);
    }

    [Test]
    public void EncryptFile_RequiresConfiguredKey()
    {
        var inputPath = Path.Combine(_tempDirectory, "input.bin");
        var encryptedPath = Path.Combine(_tempDirectory, "stored.aes");
        File.WriteAllBytes(inputPath, Array.Empty<byte>());

        Assert.Throws<InvalidOperationException>(
            () => CloudDriveEncryptionService.EncryptFile(inputPath, encryptedPath, string.Empty));
        Assert.That(File.Exists(encryptedPath), Is.False);
    }
}
