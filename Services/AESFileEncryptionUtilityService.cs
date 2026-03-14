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
                fsInput.Read(ivBytes, 0, ivBytes.Length);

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
        public static string getDecryptedFileFullPath(string inputFilePath, string key, string tempFolderGuid)
        {
            //string key = this.fileSecrateKey; // Use strong key 1m4eIt9O-=LyQLj/W3:Ihv5=(cj9mcb-pfN

            string aesFileName = System.IO.Path.GetFileNameWithoutExtension(inputFilePath);
            string ext = System.IO.Path.GetExtension(inputFilePath);
            _uploadDirectory = System.IO.Path.GetDirectoryName(inputFilePath);

            // 1. Create main temp folder if not exists
            string tempRoot = System.IO.Path.Combine(Directory.GetCurrentDirectory(), "TempFiles");
            if (!Directory.Exists(tempRoot))
                Directory.CreateDirectory(tempRoot);

            string tempFolderPath = System.IO.Path.Combine(tempRoot, tempFolderGuid.ToUpper());
            if (!Directory.Exists(tempFolderPath))
                Directory.CreateDirectory(tempFolderPath); // ensure folder created

            string encryptedFileName =  aesFileName + ".aes";
            string encryptedFilePath = System.IO.Path.Combine(_uploadDirectory, encryptedFileName);

            // 3. Prepare file path inside GUID folder
            string tempFileName = aesFileName + ext;  // original uploaded file name
            string tempFilePath = System.IO.Path.Combine(tempFolderPath, tempFileName);

            byte[] keyBytes = SHA256.HashData(Encoding.UTF8.GetBytes(key)); // 256-bit key

            using (FileStream fsInput = new FileStream(encryptedFilePath, FileMode.Open))
            {
                // Read IV from file start
                byte[] ivBytes = new byte[16];
                fsInput.Read(ivBytes, 0, ivBytes.Length);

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

