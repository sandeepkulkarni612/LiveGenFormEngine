using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace LiveGenFormEngineServer.Services
{
    public static class CloudDriveEncryptionService
    {
        private static readonly byte[] Magic = Encoding.ASCII.GetBytes("LGVLTGCM");
        private const byte FormatVersion = 1;
        private const int HeaderLength = 8 + 1 + sizeof(long);
        private const int NonceLength = 12;
        private const int TagLength = 16;
        private const int ChunkSize = 1024 * 1024;

        public static void EncryptFile(string inputFilePath, string outputFilePath, string key)
        {
            var keyBytes = GetKeyBytes(key);
            var expectedLength = new FileInfo(inputFilePath).Length;
            var header = CreateHeader(expectedLength);
            var buffer = new byte[ChunkSize];
            ulong chunkIndex = 0;
            long totalBytes = 0;

            try
            {
                using var input = new FileStream(inputFilePath, FileMode.Open, FileAccess.Read, FileShare.Read);
                using var output = new FileStream(outputFilePath, FileMode.Create, FileAccess.Write, FileShare.None);
                using var aes = new AesGcm(keyBytes, TagLength);

                output.Write(header);

                while (true)
                {
                    var bytesRead = input.Read(buffer, 0, buffer.Length);
                    if (bytesRead == 0)
                    {
                        break;
                    }

                    totalBytes += bytesRead;
                    if (totalBytes > expectedLength)
                    {
                        throw new IOException("The input file changed while it was being encrypted.");
                    }

                    var nonce = RandomNumberGenerator.GetBytes(NonceLength);
                    var ciphertext = new byte[bytesRead];
                    var tag = new byte[TagLength];
                    var associatedData = CreateAssociatedData(header, chunkIndex, (uint)bytesRead, isFinal: false);

                    aes.Encrypt(nonce, buffer.AsSpan(0, bytesRead), ciphertext, tag, associatedData);
                    WriteFrame(output, (uint)bytesRead, nonce, ciphertext, tag);
                    chunkIndex++;
                }

                if (totalBytes != expectedLength)
                {
                    throw new IOException("The input file changed while it was being encrypted.");
                }

                var finalNonce = RandomNumberGenerator.GetBytes(NonceLength);
                var finalTag = new byte[TagLength];
                var finalAssociatedData = CreateAssociatedData(header, chunkIndex, 0, isFinal: true);
                aes.Encrypt(finalNonce, Array.Empty<byte>(), Array.Empty<byte>(), finalTag, finalAssociatedData);
                WriteFrame(output, 0, finalNonce, Array.Empty<byte>(), finalTag);
            }
            catch
            {
                TryDelete(outputFilePath);
                throw;
            }
            finally
            {
                CryptographicOperations.ZeroMemory(keyBytes);
            }
        }

        public static void DecryptFile(string inputFilePath, string outputFilePath, string key)
        {
            var keyBytes = GetKeyBytes(key);
            try
            {
                using var input = new FileStream(inputFilePath, FileMode.Open, FileAccess.Read, FileShare.Read);
                if (!HasGcmHeader(input))
                {
                    input.Dispose();
                    AESFileEncryptionUtilityService.DecryptFile(inputFilePath, outputFilePath, key);
                    return;
                }

                input.Position = 0;
                var header = new byte[HeaderLength];
                input.ReadExactly(header);
                ValidateHeader(header, out var expectedLength);

                using var output = new FileStream(outputFilePath, FileMode.Create, FileAccess.Write, FileShare.None);
                using var aes = new AesGcm(keyBytes, TagLength);

                ulong chunkIndex = 0;
                long totalBytes = 0;
                var foundFinalFrame = false;

                while (input.Position < input.Length)
                {
                    var frameLength = ReadUInt32(input);
                    if (frameLength > ChunkSize)
                    {
                        throw new InvalidDataException("Encrypted file contains an invalid frame length.");
                    }

                    var nonce = new byte[NonceLength];
                    input.ReadExactly(nonce);
                    var ciphertext = new byte[frameLength];
                    input.ReadExactly(ciphertext);
                    var tag = new byte[TagLength];
                    input.ReadExactly(tag);

                    var isFinal = frameLength == 0;
                    var associatedData = CreateAssociatedData(header, chunkIndex, frameLength, isFinal);
                    var plaintext = new byte[frameLength];
                    aes.Decrypt(nonce, ciphertext, tag, plaintext, associatedData);

                    if (isFinal)
                    {
                        if (totalBytes != expectedLength || input.Position != input.Length)
                        {
                            throw new InvalidDataException("Encrypted file is truncated or contains trailing data.");
                        }

                        foundFinalFrame = true;
                        break;
                    }

                    totalBytes += plaintext.Length;
                    if (totalBytes > expectedLength)
                    {
                        throw new InvalidDataException("Encrypted file contains more data than its header declares.");
                    }

                    output.Write(plaintext);
                    chunkIndex++;
                }

                if (!foundFinalFrame)
                {
                    throw new InvalidDataException("Encrypted file is missing its authenticated final frame.");
                }
            }
            catch
            {
                TryDelete(outputFilePath);
                throw;
            }
            finally
            {
                CryptographicOperations.ZeroMemory(keyBytes);
            }
        }

        private static byte[] GetKeyBytes(string key)
        {
            if (string.IsNullOrWhiteSpace(key))
            {
                throw new InvalidOperationException(
                    "Vault encryption is not configured. Set CloudDrive.EncryptionKey in database settings or configuration.");
            }

            return SHA256.HashData(Encoding.UTF8.GetBytes($"LiveGen CloudDrive AES-256-GCM v{FormatVersion}\0{key}"));
        }

        private static byte[] CreateHeader(long plaintextLength)
        {
            var header = new byte[HeaderLength];
            Magic.CopyTo(header, 0);
            header[Magic.Length] = FormatVersion;
            BinaryPrimitives.WriteInt64LittleEndian(header.AsSpan(Magic.Length + 1), plaintextLength);
            return header;
        }

        private static bool HasGcmHeader(FileStream input)
        {
            var originalPosition = input.Position;
            var magic = new byte[Magic.Length];
            try
            {
                input.ReadExactly(magic);
                return magic.AsSpan().SequenceEqual(Magic);
            }
            catch (EndOfStreamException)
            {
                return false;
            }
            finally
            {
                input.Position = originalPosition;
            }
        }

        private static void ValidateHeader(byte[] header, out long plaintextLength)
        {
            if (!header.AsSpan(0, Magic.Length).SequenceEqual(Magic) ||
                header[Magic.Length] != FormatVersion)
            {
                throw new InvalidDataException("Encrypted file has an unsupported format.");
            }

            plaintextLength = BinaryPrimitives.ReadInt64LittleEndian(header.AsSpan(Magic.Length + 1));
            if (plaintextLength < 0)
            {
                throw new InvalidDataException("Encrypted file contains an invalid plaintext length.");
            }
        }

        private static byte[] CreateAssociatedData(byte[] header, ulong chunkIndex, uint frameLength, bool isFinal)
        {
            var associatedData = new byte[header.Length + sizeof(ulong) + sizeof(uint) + 1];
            header.CopyTo(associatedData, 0);
            var offset = header.Length;
            BinaryPrimitives.WriteUInt64LittleEndian(associatedData.AsSpan(offset), chunkIndex);
            offset += sizeof(ulong);
            BinaryPrimitives.WriteUInt32LittleEndian(associatedData.AsSpan(offset), frameLength);
            associatedData[^1] = isFinal ? (byte)1 : (byte)0;
            return associatedData;
        }

        private static void WriteFrame(
            Stream output,
            uint frameLength,
            byte[] nonce,
            byte[] ciphertext,
            byte[] tag)
        {
            Span<byte> lengthBytes = stackalloc byte[sizeof(uint)];
            BinaryPrimitives.WriteUInt32LittleEndian(lengthBytes, frameLength);
            output.Write(lengthBytes);
            output.Write(nonce);
            output.Write(ciphertext);
            output.Write(tag);
        }

        private static uint ReadUInt32(Stream input)
        {
            Span<byte> lengthBytes = stackalloc byte[sizeof(uint)];
            input.ReadExactly(lengthBytes);
            return BinaryPrimitives.ReadUInt32LittleEndian(lengthBytes);
        }

        private static void TryDelete(string path)
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
    }
}
