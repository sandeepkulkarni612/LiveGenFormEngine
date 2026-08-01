using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Hosting;
using System.Security.Cryptography;
using System.Text;

namespace LiveGenFormEngineServer.Services
{
    public class AESFileEncryptionUtilityService
    {

        public static string _uploadDirectory = string.Empty;

        public AESFileEncryptionUtilityService(AppSettingUtilityService filePathUtilityService)
             //IWebHostEnvironment webHostEnvironment, SqlConnectionService configuration, IConfiguration fileUploadConfiguration,
             //FileConvertToBase64Service fileConvertToBase64Service)
        {
          //  _webHostEnvironment = webHostEnvironment;
            //_connectionString = configuration.GetConnectionString();
           // _fileConvertToBase64Service = fileConvertToBase64Service;
            // string uploadPath = fileUploadConfiguration["FileUploadFolderName:folderName"];
            // this._uploadDirectory = Directory.GetCurrentDirectory() + $"/" + uploadPath + "/";
           // this.fileSecrateKey = filePathUtilityService.GetJwtSecretKey();
            _uploadDirectory = filePathUtilityService.GetFileUploadPath();
        }

        // Encrypt File
        public static void EncryptFile(string inputFilePath, string outputFilePath, string key)
        {
            byte[] keyBytes = SHA256.HashData(Encoding.UTF8.GetBytes(key)); // 256-bit key
            byte[] ivBytes = RandomNumberGenerator.GetBytes(16);            // 128-bit IV

            using (FileStream fsOutput = new FileStream(outputFilePath, FileMode.Create))
            {
                // Write IV at start of file
                fsOutput.Write(ivBytes, 0, ivBytes.Length);

                using (Aes aes = Aes.Create())
                {
                    aes.Key = keyBytes;
                    aes.IV = ivBytes;
                    aes.Mode = CipherMode.CBC;
                    aes.Padding = PaddingMode.PKCS7;

                    using var cryptoStream = new CryptoStream(fsOutput, aes.CreateEncryptor(), CryptoStreamMode.Write);
                    using var fsInput = new FileStream(inputFilePath, FileMode.Open);

                    fsInput.CopyTo(cryptoStream);
                }
            }
        }

        // Decrypt File
        public static void DecryptFile(string inputFilePath, string outputFilePath, string key)
        {
            byte[] keyBytes = SHA256.HashData(Encoding.UTF8.GetBytes(key)); // 256-bit key

            using (FileStream fsInput = new FileStream(inputFilePath, FileMode.Open))
            {
                // Read IV from file start
                byte[] ivBytes = new byte[16];
                fsInput.ReadExactly(ivBytes, 0, ivBytes.Length);

                using (Aes aes = Aes.Create())
                {
                    aes.Key = keyBytes;
                    aes.IV = ivBytes;
                    aes.Mode = CipherMode.CBC;
                    aes.Padding = PaddingMode.PKCS7;

                    using var cryptoStream = new CryptoStream(fsInput, aes.CreateDecryptor(), CryptoStreamMode.Read);
                    using var fsOutput = new FileStream(outputFilePath, FileMode.Create);

                    cryptoStream.CopyTo(fsOutput);
                }
            }
        }

        // Return Decrypted File Path
        public static string getDecryptedFileFullPath(string inputFilePath, string key, string tempFolderGuid, string? tempRootOverride = null)
        {
            string aesFileName = System.IO.Path.GetFileNameWithoutExtension(inputFilePath);
            string ext = System.IO.Path.GetExtension(inputFilePath);
            string outputFileName = aesFileName + ext;

            string encryptedInputPath = inputFilePath.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                ? inputFilePath
                : inputFilePath + ".aes";

            return getDecryptedFileFullPathFromEncrypted(encryptedInputPath, key, tempFolderGuid, outputFileName, tempRootOverride);
        }

        public static string getDecryptedFileFullPathFromEncrypted(string encryptedFilePath, string key, string tempFolderGuid, string outputFileName, string? tempRootOverride = null)
        {
            if (string.IsNullOrWhiteSpace(encryptedFilePath) || !File.Exists(encryptedFilePath))
            {
                throw new FileNotFoundException("Encrypted file not found.", encryptedFilePath);
            }

            string tempRoot = string.IsNullOrWhiteSpace(tempRootOverride)
                ? System.IO.Path.Combine(Path.GetTempPath(), "LiveGenFormEngine", "TempFiles")
                : tempRootOverride;
            if (!Path.IsPathRooted(tempRoot))
                tempRoot = Path.Combine(Directory.GetCurrentDirectory(), tempRoot);

            if (!Directory.Exists(tempRoot))
                Directory.CreateDirectory(tempRoot);

            string tempFolderPath = System.IO.Path.Combine(tempRoot, tempFolderGuid.ToUpper());
            if (!Directory.Exists(tempFolderPath))
                Directory.CreateDirectory(tempFolderPath); // ensure folder created

            string safeOutputFileName = Path.GetFileName(outputFileName);
            if (string.IsNullOrWhiteSpace(safeOutputFileName))
            {
                safeOutputFileName = Path.GetFileNameWithoutExtension(encryptedFilePath);
            }

            string tempFilePath = System.IO.Path.Combine(tempFolderPath, safeOutputFileName);

            byte[] keyBytes = SHA256.HashData(Encoding.UTF8.GetBytes(key)); // 256-bit key

            using (FileStream fsInput = new FileStream(encryptedFilePath, FileMode.Open))
            {
                // Read IV from file start
                byte[] ivBytes = new byte[16];
                fsInput.ReadExactly(ivBytes, 0, ivBytes.Length);

                using (Aes aes = Aes.Create())
                {
                    aes.Key = keyBytes;
                    aes.IV = ivBytes;
                    aes.Mode = CipherMode.CBC;
                    aes.Padding = PaddingMode.PKCS7;

                    using var cryptoStream = new CryptoStream(fsInput, aes.CreateDecryptor(), CryptoStreamMode.Read);
                    using var fsOutput = new FileStream(tempFilePath, FileMode.Create);

                    cryptoStream.CopyTo(fsOutput);
                }
            }

            return tempFilePath;
        }
    }
}



//class Program
//{
//    static void Main(string[] args)
//    {
//        string key = "My-Strong-Password-Key"; // Use strong key

//        string input = "sample.txt";
//        string encrypted = "sample_encrypted.aes";
//        string decrypted = "sample_decrypted.txt";

//        AESFileEncryptionUtility.EncryptFile(input, encrypted, key);
//        Console.WriteLine("File encrypted successfully.");

//        AESFileEncryptionUtility.DecryptFile(encrypted, decrypted, key);
//        Console.WriteLine("File decrypted successfully.");
//    }
//}

