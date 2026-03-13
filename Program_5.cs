

//using LiveGenFormEngineServer.Services;
//{
//    class Program_Conversion
//{
//    static void Main(string[] args)
//    {
//        string folderPath = @"E:\CloudFileUploadStorage\UploadedFiles";   // you will give this
//        string key = "shri-mahalaxmi-mata-prasnna-kolhapur";

//        EncryptAllFilesExceptAES(folderPath, key);

//        Console.WriteLine("All files encrypted and originals deleted.");
//    }

//    static void EncryptAllFilesExceptAES(string folderPath, string key)
//    {
//        // 1. Get all files except ".aes"
//        string[] files = Directory.GetFiles(folderPath)
//                                  .Where(f => !f.EndsWith(".aes", StringComparison.OrdinalIgnoreCase))
//                                  .ToArray();

//        foreach (var file in files)
//        {
//            try
//            {
//                string onlyDirName = Path.GetDirectoryName(file);

//                string onlyFileName = Path.GetFileNameWithoutExtension(file);

//                string encryptedFile = onlyDirName + "\\" + onlyFileName + ".aes"; // same folder, add .aes extension

//                AESFileEncryptionUtilityService.EncryptFile(file, encryptedFile, key);

//                Console.WriteLine($"Encrypted: {Path.GetFileName(file)}");

//                // 2. Delete original file after encryption
//                if (File.Exists(file))
//                {
//                    File.Delete(file);
//                    Console.WriteLine("Deleted original: " + file);
//                }
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"Error encrypting {file}: {ex.Message}");
//            }
//        }
//    }
//}

//using System;
//using Npgsql;

//class Program
//{
//    static void Main()
//    {
//        // PostgreSQL connection string
//        string connString = "Host=192.168.1.64;Port=5432;Database=LiveGenFormEngineDB;Username=postgres;Password=livegenformengine";

//        using (var conn = new NpgsqlConnection(connString))
//        {
//            try
//            {
//                conn.Open();
//                Console.WriteLine("Connected to PostgreSQL successfully!");

//                // Example query
//                using (var cmd = new NpgsqlCommand("SELECT id, name FROM my_table", conn))
//                using (var reader = cmd.ExecuteReader())
//                {
//                    while (reader.Read())
//                    {
//                        Console.WriteLine($"ID: {reader.GetInt32(0)}, Name: {reader.GetString(1)}");
//                    }
//                }
//            }
//            catch (Exception ex)
//            {
//                Console.WriteLine($"Error: {ex.Message}");
//            }
//        }
//    }
//}


