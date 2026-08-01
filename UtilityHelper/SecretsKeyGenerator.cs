using System.Security.Cryptography;
using System.Text;

namespace LiveGenFormEngineServer.UtilityHelper
{
    public class SecretsKeyGenerator
    {
        public string GenerateAlphaNumericClientSecretKey(int length = 21)
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
            var data = new byte[length];
            using var rng = RandomNumberGenerator.Create();
            rng.GetBytes(data);

            var result = new StringBuilder(length);
            foreach (var b in data)
                result.Append(chars[b % chars.Length]);

            return result.ToString();
        }

        public string GenerateSecureLicenseKeyForMobileApp()
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

            string GenerateBlock(int length)
            {
                var bytes = RandomNumberGenerator.GetBytes(length);
                return new string(bytes
                    .Select(b => chars[b % chars.Length])
                    .ToArray());
            }

            return $"{GenerateBlock(3)}-{GenerateBlock(5)}-{GenerateBlock(3)}";
        }

        public string GenerateSecureQrSecrateKeyForMobileApp()
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

            string GenerateBlock(int length)
            {
                var bytes = RandomNumberGenerator.GetBytes(length);
                return new string(bytes
                    .Select(b => chars[b % chars.Length])
                    .ToArray());
            }

            return $"{GenerateBlock(4)}-{GenerateBlock(4)}-{GenerateBlock(4)}";
        }

    }
}


