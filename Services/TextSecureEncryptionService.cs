using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace LiveGenFormEngineServer.Services
{

    public interface IEncryptionService
    {
        string Encrypt(string plainText);
        string Decrypt(string cipherText);
    }

    public class TextSecureEncryptionService : IEncryptionService
    {
        private readonly string _key;

        public TextSecureEncryptionService(string key)
        {
            _key = key;
        }

        public string Encrypt(string plainText)
        {
            byte[] keyBytes = GetKeyBytes(_key);

            using (Aes aes = Aes.Create())
            {
                aes.Key = keyBytes;
                aes.GenerateIV();

                ICryptoTransform encryptor = aes.CreateEncryptor();

                using (MemoryStream ms = new MemoryStream())
                {
                    // Store IV at beginning
                    ms.Write(aes.IV, 0, aes.IV.Length);

                    using (CryptoStream cs = new CryptoStream(ms, encryptor, CryptoStreamMode.Write))
                    using (StreamWriter sw = new StreamWriter(cs))
                    {
                        sw.Write(plainText);
                    }

                    return Convert.ToBase64String(ms.ToArray());
                }
            }
        }

        public string Decrypt(string cipherText)
        {
            byte[] fullCipher = Convert.FromBase64String(cipherText);

            byte[] keyBytes = GetKeyBytes(_key);

            using (Aes aes = Aes.Create())
            {
                aes.Key = keyBytes;

                // Extract IV
                byte[] iv = new byte[16];
                Array.Copy(fullCipher, 0, iv, 0, iv.Length);

                aes.IV = iv;

                // Extract encrypted data
                byte[] cipher = new byte[fullCipher.Length - iv.Length];
                Array.Copy(fullCipher, iv.Length, cipher, 0, cipher.Length);

                ICryptoTransform decryptor = aes.CreateDecryptor();

                using (MemoryStream ms = new MemoryStream(cipher))
                using (CryptoStream cs = new CryptoStream(ms, decryptor, CryptoStreamMode.Read))
                using (StreamReader sr = new StreamReader(cs))
                {
                    return sr.ReadToEnd();
                }
            }
        }

        private byte[] GetKeyBytes(string key)
        {
            // Ensure 32-byte key for AES-256
            return Encoding.UTF8.GetBytes(key.PadRight(32).Substring(0, 32));
        }
    }
}




