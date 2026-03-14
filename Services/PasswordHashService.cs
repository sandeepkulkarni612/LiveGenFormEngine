using LiveGenFormEngineServer.Models;
using System.Security.Cryptography;

namespace LiveGenFormEngineServer.Services
{
    public class PasswordHashService
    {
        private const int SaltSize = 16; // 128-bit salt
        private const int HashSize = 32; // 256-bit hash
        private const int Iterations = 10000; // PBKDF2 iterations

        /// <summary>
        /// Generates a hashed password with a random salt.
        /// </summary>
        public Login PasswordConvertInHashAndSalt(string password)
        {
            byte[] salt = new byte[SaltSize];
            RandomNumberGenerator.Fill(salt); // Generate random salt

            byte[] hash = PBKDF2Hash(password, salt, Iterations, HashSize);

            Login login = new Login();
            login.PasswordHash = Convert.ToBase64String(hash);
            login.PasswordSalt = Convert.ToBase64String(salt);

            return login;
        }

        /// <summary>
        /// Verifies a password against a stored hash and salt.
        /// </summary>
        public bool VerifyPassword(string password, string storedHash, string storedSalt)
        {
            //var parts = storedHash.Split(':');
            //if (parts.Length != 2)
            //    return false;

            byte[] salt = Convert.FromBase64String(storedSalt);
            byte[] storedPasswordHash = Convert.FromBase64String(storedHash);

            byte[] computedHash = PBKDF2Hash(password, salt, Iterations, HashSize);

            return CompareHashes(storedPasswordHash, computedHash);
        }

        private byte[] PBKDF2Hash(string password, byte[] salt, int iterations, int hashSize)
        {
            using (var pbkdf2 = new Rfc2898DeriveBytes(password, salt, iterations, HashAlgorithmName.SHA256))
            {
                return pbkdf2.GetBytes(hashSize);
            }
        }

        private bool CompareHashes(byte[] hash1, byte[] hash2)
        {
            if (hash1.Length != hash2.Length)
                return false;

            int diff = 0;
            for (int i = 0; i < hash1.Length; i++)
            {
                diff |= hash1[i] ^ hash2[i]; // Bitwise XOR
            }
            return diff == 0;
        }

        public static string GeneratePassword(int length = 12, bool includeUpper = true, bool includeLower = true, bool includeDigits = true, bool includeSymbols = true, bool excludeAmbiguous = true)
        {
            if (length <= 0) throw new ArgumentException("Length must be > 0", nameof(length));

            const string upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // removed I, O (ambiguous)
            const string lower = "abcdefghijkmnopqrstuvwxyz"; // removed l
            const string digits = "23456789"; // removed 0,1
            const string symbols = "!@#$%^&*()-_=+[]{};:,.<>?";

            var pools = new List<string>();

            if (includeUpper) pools.Add(excludeAmbiguous ? upper : "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
            if (includeLower) pools.Add(excludeAmbiguous ? lower : "abcdefghijklmnopqrstuvwxyz");
            if (includeDigits) pools.Add(excludeAmbiguous ? digits : "0123456789");
            if (includeSymbols) pools.Add(symbols);

            if (pools.Count == 0)
                throw new ArgumentException("At least one character type must be included.");

            // Ensure length can accommodate one required char from each enabled pool
            if (length < pools.Count)
                throw new ArgumentException($"Length must be at least {pools.Count} to include one of each selected character type.");

            var passwordChars = new List<char>();

            // Pick one guaranteed char from each pool
            foreach (var pool in pools)
            {
                passwordChars.Add(GetRandomCharFrom(pool));
            }

            // Combine all enabled pools into one big pool for remaining chars
            var combinedPool = string.Concat(pools);

            for (int i = passwordChars.Count; i < length; i++)
            {
                passwordChars.Add(GetRandomCharFrom(combinedPool));
            }

            // Shuffle using cryptographically secure Fisher-Yates
            ShuffleInPlace(passwordChars);

            return new string(passwordChars.ToArray());
        }

        private static char GetRandomCharFrom(string pool)
        {
            int idx = RandomNumberGenerator.GetInt32(pool.Length);
            return pool[idx];
        }

        private static void ShuffleInPlace(IList<char> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = RandomNumberGenerator.GetInt32(i + 1);
                var tmp = list[i];
                list[i] = list[j];
                list[j] = tmp;
            }
        }
    }
}
