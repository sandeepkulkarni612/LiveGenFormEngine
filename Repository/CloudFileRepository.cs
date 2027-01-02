using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Http;
using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;

namespace LiveGenFormEngineServer.Repository
{
    //  Result carrier returned to the service / controller 
    public class CloudDriveResult
    {
        public int StatusCode { get; init; } = 200;
        public object? Payload { get; init; }
        // When a physical file should be streamed back:
        public string? ServeFilePath { get; init; }
        public string? MimeType { get; init; }
        public string? FileName { get; init; }
        public bool EnableRangeProcessing { get; init; }
        public bool IsFileResult => ServeFilePath != null;

        public static CloudDriveResult Ok(object payload) => new() { StatusCode = 200, Payload = payload };
        public static CloudDriveResult Created(object payload) => new() { StatusCode = 201, Payload = payload };
        public static CloudDriveResult BadRequest(string msg) => new() { StatusCode = 400, Payload = new { message = msg } };
        public static CloudDriveResult Unauthorized(string msg) => new() { StatusCode = 401, Payload = new { message = msg } };
        public static CloudDriveResult NotFound(string msg) => new() { StatusCode = 404, Payload = new { message = msg } };
        public static CloudDriveResult Conflict(string msg) => new() { StatusCode = 409, Payload = new { message = msg } };
        public static CloudDriveResult Gone(string msg) => new() { StatusCode = 410, Payload = new { message = msg } };
        public static CloudDriveResult PayloadTooLarge(string msg) => new() { StatusCode = 413, Payload = new { message = msg } };
        public static CloudDriveResult Error(string msg) => new() { StatusCode = 500, Payload = new { message = msg } };
        public static CloudDriveResult File(string path, string mime, string name, bool range = false)
            => new() { StatusCode = 200, ServeFilePath = path, MimeType = mime, FileName = name, EnableRangeProcessing = range };
    }

    // 
    public class CloudFileRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _tokenService;
        private readonly AppSettingUtilityService _appSettings;

        private readonly string _encryptionKey;
        private readonly string _cloudDriveUserName;
        private readonly string _tempFilesRoot;

        private const long DefaultStorageLimitBytes = 15L * 1024 * 1024 * 1024; // 15 GB
        private const string TrashFolderName = "__trash__";

        private static readonly ConcurrentDictionary<string, (string LocalPath, DateTime ExpiresAt)>
            _shareTokens = new();

        //  Constructor 
        public CloudFileRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService tokenService,
            AppSettingUtilityService appSettings,
            IConfiguration configuration,
            IHttpClientFactory httpClientFactory)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _tokenService = tokenService;
            _appSettings = appSettings;

            var dbEncryptionKey = _appSettings.GetCloudDriveEncryptionKey();
            _encryptionKey = !string.IsNullOrWhiteSpace(dbEncryptionKey)
                ? dbEncryptionKey
                : configuration["CloudDrive:EncryptionKey"] ?? string.Empty;

            var dbCloudUserName = _appSettings.GetCloudDriveUserName();
            _cloudDriveUserName = !string.IsNullOrWhiteSpace(dbCloudUserName)
                ? dbCloudUserName
                : (configuration["CloudDrive:Username"]
                   ?? configuration["CloudDrive:UserName"]
                   ?? "shri");

            _tempFilesRoot = _appSettings.GetTempFilesPath();
        }

        //  Local root path (from DB AppSettings  CloudFileServer field) 
        private string LocalRootPath => _appSettings.GetCloudDrivePath().TrimEnd('/', '\\');

        //  Local file-system helpers 

        private static string LocalJoin(string basePath, string relative)
            => Path.Combine(basePath.TrimEnd('/', '\\'), relative.TrimStart('/', '\\'));

        private record LocalStatResult(bool Exists, bool IsDirectory, long Size, DateTime LastModified);

        private static LocalStatResult LocalStat(string path)
        {
            if (Directory.Exists(path))
            {
                var di = new DirectoryInfo(path);
                return new LocalStatResult(true, true, 0, di.LastWriteTime);
            }
            if (System.IO.File.Exists(path))
            {
                var fi = new FileInfo(path);
                return new LocalStatResult(true, false, fi.Length, fi.LastWriteTime);
            }
            return new LocalStatResult(false, false, 0, DateTime.MinValue);
        }

        private record LocalListEntry(string Name, bool IsDirectory, long Size, DateTime LastModified);

        private static List<LocalListEntry> LocalList(string path)
        {
            var entries = new List<LocalListEntry>();
            if (!Directory.Exists(path)) return entries;
            foreach (var dir in Directory.GetDirectories(path))
            {
                var di = new DirectoryInfo(dir);
                entries.Add(new LocalListEntry(di.Name, true, 0, di.LastWriteTime));
            }
            foreach (var file in Directory.GetFiles(path))
            {
                var fi = new FileInfo(file);
                entries.Add(new LocalListEntry(fi.Name, false, fi.Length, fi.LastWriteTime));
            }
            return entries;
        }

        private static void LocalMkdir(string path) => Directory.CreateDirectory(path);

        private static void LocalDelete(string path)
        {
            if (Directory.Exists(path)) Directory.Delete(path, true);
            else if (System.IO.File.Exists(path)) System.IO.File.Delete(path);
        }

        private static void LocalMove(string from, string to)
        {
            if (Directory.Exists(from)) Directory.Move(from, to);
            else System.IO.File.Move(from, to, overwrite: true);
        }

        private static long LocalGetSize(string path)
        {
            if (System.IO.File.Exists(path)) return new FileInfo(path).Length;
            if (!Directory.Exists(path)) return 0;
            return Directory.GetFiles(path, "*", SearchOption.AllDirectories)
                            .Sum(f => new FileInfo(f).Length);
        }

        //  Combine local path segments 
        // (kept as alias for clarity at call sites)
        private static string RemoteJoin(string basePath, string relative)
            => LocalJoin(basePath, relative);

        //  Sanitize a user-schema name to safe path characters 
        private static string SanitizeSegment(string segment)
        {
            var invalid = System.IO.Path.GetInvalidFileNameChars()
                .Concat(new[] { '/', '\\' }).ToArray();
            return string.Concat(segment.Select(c => Array.IndexOf(invalid, c) >= 0 ? '_' : c));
        }

        // Get a per-user drive under the tenant/schema directory.
        private async Task<string> GetUserRootPathAsync(string userSchema)
        {
            var email = _tokenService.GetUserEmail();
            if (string.IsNullOrWhiteSpace(email))
            {
                throw new InvalidOperationException("The authenticated user email is missing.");
            }

            var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", email);
            if (userDetails == null || userDetails.Count == 0)
            {
                throw new InvalidOperationException("The authenticated user registration was not found.");
            }

            var user = userDetails[0];
            var mappedSchema = GetRowValue(user, "UserSchemaName");
            if (string.IsNullOrWhiteSpace(mappedSchema) ||
                !string.Equals(mappedSchema, userSchema, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("The authenticated user's storage schema could not be verified.");
            }

            var recordIdValue = GetRowValue(user, "RecordId");
            if (!Guid.TryParse(recordIdValue, out var recordId))
            {
                throw new InvalidOperationException("The authenticated user's persistent record ID is invalid.");
            }

            var schemaRoot = Path.GetFullPath(LocalJoin(LocalRootPath, SanitizeSegment(mappedSchema)));
            var root = Path.GetFullPath(Path.Combine(schemaRoot, recordId.ToString("N")));
            if (!root.StartsWith(schemaRoot.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar,
                    StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("The authenticated user's storage path is invalid.");
            }

            LocalMkdir(root);
            return root;
        }

        //  Validate a relative path under a given root (blocks path traversal) 
        private static string? ResolveSafeUserPath(string userRoot, string? relativePath)
        {
            if (string.IsNullOrEmpty(relativePath)) return userRoot;
            if (relativePath.Contains('\0')) return null;
            var clean = relativePath
                .Replace('/', Path.DirectorySeparatorChar)
                .Replace('\\', Path.DirectorySeparatorChar)
                .TrimStart(Path.DirectorySeparatorChar);
            var full = Path.GetFullPath(Path.Combine(userRoot, clean));
            var root = Path.GetFullPath(userRoot);
            return full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)
                   || full.Equals(root, StringComparison.OrdinalIgnoreCase)
                ? full : null;
        }

        //  Get trash folder path, creating it if needed 
        private async Task<string> GetTrashPathAsync(string userSchema)
        {
            var trash = LocalJoin(await GetUserRootPathAsync(userSchema), TrashFolderName);
            LocalMkdir(trash);
            return trash;
        }

        //  Find the .aes variant of a local display path 
        private static string? FindAesFile(string displayPath)
        {
            var newAes = displayPath + ".aes";
            if (System.IO.File.Exists(newAes)) return newAes;
            var dir = Path.GetDirectoryName(displayPath) ?? string.Empty;
            var noExt = Path.GetFileNameWithoutExtension(displayPath);
            var oldAes = Path.Combine(dir, noExt + ".aes");
            if (System.IO.File.Exists(oldAes)) return oldAes;
            return null;
        }

        private string GetTempRootPath()
        {
            var tempRoot = _tempFilesRoot;
            if (string.IsNullOrWhiteSpace(tempRoot))
                tempRoot = Path.Combine(Path.GetTempPath(), "LiveGenFormEngine", "TempFiles");

            if (!Path.IsPathRooted(tempRoot))
                tempRoot = Path.Combine(Directory.GetCurrentDirectory(), tempRoot);

            return tempRoot;
        }

        //  Decrypt a local .aes file to a temp location and return the plain path 
        private string DecryptToTemp(string localAesPath)
        {
            var tempRoot = GetTempRootPath();
            Directory.CreateDirectory(tempRoot);
            var tempDir = Path.Combine(tempRoot, Guid.NewGuid().ToString("N").ToUpper());
            Directory.CreateDirectory(tempDir);

            var aesName = Path.GetFileName(localAesPath);
            var plainName = aesName.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                ? Path.GetFileNameWithoutExtension(aesName) : aesName;
            var localPlain = Path.Combine(tempDir, plainName);

            CloudDriveEncryptionService.DecryptFile(localAesPath, localPlain, _encryptionKey);
            return localPlain;
        }

        //  Recursively copy a local directory 
        private static void CopyLocalDirectory(string src, string dest)
        {
            Directory.CreateDirectory(dest);
            foreach (var dir in Directory.GetDirectories(src))
                CopyLocalDirectory(dir, Path.Combine(dest, Path.GetFileName(dir)));
            foreach (var file in Directory.GetFiles(src))
                System.IO.File.Copy(file, Path.Combine(dest, Path.GetFileName(file)), overwrite: true);
        }

        //  Recursively collect file list for storage info 
        private static void CollectFiles(string dir, List<(string Ext, long Size)> files)
        {
            if (!Directory.Exists(dir)) return;
            foreach (var subDir in Directory.GetDirectories(dir))
            {
                if (Path.GetFileName(subDir).Equals(TrashFolderName, StringComparison.OrdinalIgnoreCase)) continue;
                CollectFiles(subDir, files);
            }
            foreach (var file in Directory.GetFiles(dir))
            {
                if (!file.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)) continue;
                var fi = new FileInfo(file);
                var ext = Path.GetExtension(Path.GetFileNameWithoutExtension(file)).ToLowerInvariant();
                files.Add((ext, fi.Length));
            }
        }

        //  Resolve email from JWT 
        private string? GetEmailFromRequest() => _tokenService.GetUserEmail();

        private static string? GetRowValue(Dictionary<string, object> row, string key)
        {
            if (!row.TryGetValue(key, out var value))
            {
                value = row.FirstOrDefault(
                    pair => string.Equals(pair.Key, key, StringComparison.OrdinalIgnoreCase)).Value;
            }

            return value?.ToString();
        }

        //  Get UserSchemaName from DB 
        private async Task<string?> GetUserSchemaAsync(string userEmail)
        {
            var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", userEmail);
            if (userDetails == null || userDetails.Count == 0) return null;
            return userDetails[0]["UserSchemaName"]?.ToString();
        }

        private async Task<long> GetUserStorageLimitBytesAsync(string userEmail)
        {
            var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", userEmail);
            if (userDetails == null || userDetails.Count == 0)
            {
                return DefaultStorageLimitBytes;
            }

            var row = userDetails[0];
            if (TryReadLong(row, "StorageSizeBytes", out var storageSizeBytes) && storageSizeBytes > 0)
            {
                return storageSizeBytes;
            }

            if (TryReadLong(row, "StorageSize", out var legacyStorageSize) && legacyStorageSize > 0)
            {
                return legacyStorageSize;
            }

            return DefaultStorageLimitBytes;
        }

        private static bool TryReadLong(Dictionary<string, object> row, string key, out long value)
        {
            value = 0;

            object? raw;
            if (!row.TryGetValue(key, out raw))
            {
                raw = row.FirstOrDefault(kvp => string.Equals(kvp.Key, key, StringComparison.OrdinalIgnoreCase)).Value;
            }

            if (raw == null)
            {
                return false;
            }

            switch (raw)
            {
                case long l:
                    value = l;
                    return true;
                case int i:
                    value = i;
                    return true;
                case short s:
                    value = s;
                    return true;
                case decimal d:
                    value = (long)d;
                    return true;
                case double db:
                    value = (long)db;
                    return true;
                case float f:
                    value = (long)f;
                    return true;
                case string str when long.TryParse(str, out var parsed):
                    value = parsed;
                    return true;
                default:
                    return false;
            }
        }

        //  LIST 
        public async Task<CloudDriveResult> ListAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var dir = ResolveSafeUserPath(userRoot, relativePath);
                if (dir == null) return CloudDriveResult.BadRequest("Invalid path");
                LocalMkdir(dir);

                var items = new List<object>();
                foreach (var entry in LocalList(dir))
                {
                    if (entry.Name.Equals(TrashFolderName, StringComparison.OrdinalIgnoreCase)) continue;

                    if (entry.IsDirectory)
                    {
                        items.Add(new { name = entry.Name, isFolder = true, updatedAt = entry.LastModified.ToString("yyyy-MM-ddTHH:mm:ss") });
                    }
                    else
                    {
                        bool isEncrypted = entry.Name.EndsWith(".aes", StringComparison.OrdinalIgnoreCase);
                        string displayName = isEncrypted ? Path.GetFileNameWithoutExtension(entry.Name) : entry.Name;
                        string displayExt = Path.GetExtension(displayName);
                        items.Add(new
                        {
                            name = displayName,
                            isFolder = false,
                            size = FormatFileSize(entry.Size),
                            updatedAt = entry.LastModified.ToString("yyyy-MM-ddTHH:mm:ss"),
                            mimeType = GetMimeType(displayExt),
                            encrypted = isEncrypted
                        });
                    }
                }
                return CloudDriveResult.Ok(items);
            }
            catch (Exception ex) { return CloudDriveResult.Error("List failed: " + ex.Message); }
        }

        //  UPLOAD 
        public async Task<CloudDriveResult> UploadAsync(IFormFile file, string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");
                if (file == null || file.Length == 0) return CloudDriveResult.BadRequest("No file provided");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var storageLimitBytes = await GetUserStorageLimitBytesAsync(email);

                var userRoot = await GetUserRootPathAsync(schema);
                var targetDir = ResolveSafeUserPath(userRoot, relativePath);
                if (targetDir == null) return CloudDriveResult.BadRequest("Invalid path");

                var used = LocalGetSize(userRoot);
                if (used + file.Length > storageLimitBytes)
                    return CloudDriveResult.PayloadTooLarge(
                        $"Storage limit of {FormatFileSize(storageLimitBytes)} reached. Used: {FormatFileSize(used)}.");

                LocalMkdir(targetDir);

                var safeName = Path.GetFileName(file.FileName);
                var localAes = Path.Combine(targetDir, safeName + ".aes");
                var tempDir = Path.Combine(GetTempRootPath(), Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(tempDir);
                var localPlain = Path.Combine(tempDir, safeName);
                var localAesTmp = localPlain + ".aes";
                try
                {
                    using (var fs = new FileStream(localPlain, FileMode.Create)) await file.CopyToAsync(fs);
                    CloudDriveEncryptionService.EncryptFile(localPlain, localAesTmp, _encryptionKey);
                    System.IO.File.Move(localAesTmp, localAes, overwrite: true);
                }
                finally
                {
                    if (System.IO.File.Exists(localPlain)) System.IO.File.Delete(localPlain);
                    if (System.IO.File.Exists(localAesTmp)) System.IO.File.Delete(localAesTmp);
                    if (Directory.Exists(tempDir)) Directory.Delete(tempDir, true);
                }

                return CloudDriveResult.Ok(new { message = "Uploaded and encrypted successfully", name = safeName });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Upload failed: " + ex.Message); }
        }

        //  DELETE 
        public async Task<CloudDriveResult> DeleteAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");

                var aesNew = full + ".aes";
                if (System.IO.File.Exists(aesNew)) { System.IO.File.Delete(aesNew); return CloudDriveResult.Ok(new { message = "File deleted" }); }
                var stat = LocalStat(full);
                if (stat.Exists)
                {
                    LocalDelete(full);
                    return CloudDriveResult.Ok(new { message = stat.IsDirectory ? "Folder deleted" : "File deleted" });
                }
                return CloudDriveResult.NotFound("File or folder not found");
            }
            catch (Exception ex) { return CloudDriveResult.Error("Delete failed: " + ex.Message); }
        }

        //  MOVE TO TRASH 
        public async Task<CloudDriveResult> MoveToTrashAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");

                var aesPath = FindAesFile(full);
                var sourcePath = aesPath ?? full;
                if (!LocalStat(sourcePath).Exists) return CloudDriveResult.NotFound("File not found");

                var trashDir = await GetTrashPathAsync(schema);
                var guid = Guid.NewGuid().ToString("N");
                var trashFilePath = Path.Combine(trashDir, guid + ".aes");
                var trashMetaPath = Path.Combine(trashDir, guid + ".meta");

                LocalMove(sourcePath, trashFilePath);

                var meta = JsonSerializer.Serialize(new
                {
                    originalPath = relativePath,
                    displayName = relativePath.Contains('/') || relativePath.Contains('\\')
                        ? Path.GetFileName(relativePath) : relativePath,
                    trashedAt = DateTime.UtcNow.ToString("o")
                });
                await System.IO.File.WriteAllTextAsync(trashMetaPath, meta, Encoding.UTF8);

                return CloudDriveResult.Ok(new { message = "Moved to trash", trashedId = guid });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Trash failed: " + ex.Message); }
        }

        //  LIST TRASH 
        public async Task<CloudDriveResult> ListTrashAsync()
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var trashDir = await GetTrashPathAsync(schema);
                var result = new List<object>();

                foreach (var entry in LocalList(trashDir))
                {
                    if (!entry.Name.EndsWith(".meta", StringComparison.OrdinalIgnoreCase)) continue;

                    try
                    {
                        var guid = Path.GetFileNameWithoutExtension(entry.Name);
                        var aesLocal = Path.Combine(trashDir, guid + ".aes");
                        var aesStat = LocalStat(aesLocal);
                        if (!aesStat.Exists) continue;

                        var metaPath = Path.Combine(trashDir, entry.Name);
                        var metaJson = await System.IO.File.ReadAllTextAsync(metaPath, Encoding.UTF8);
                        var metaEl = JsonSerializer.Deserialize<JsonElement>(metaJson);
                        var displayName = metaEl.GetProperty("displayName").GetString() ?? guid;
                        var origPath = metaEl.GetProperty("originalPath").GetString() ?? "";
                        var trashedAt = metaEl.GetProperty("trashedAt").GetString() ?? "";
                        var displayExt = Path.GetExtension(displayName);

                        result.Add(new
                        {
                            name = displayName,
                            trashedId = guid,
                            originalPath = origPath,
                            trashedAt,
                            size = FormatFileSize(aesStat.Size),
                            mimeType = GetMimeType(displayExt),
                            isFolder = false
                        });
                    }
                    catch { /* skip corrupt meta */ }
                }

                return CloudDriveResult.Ok(result.OrderByDescending(x => ((dynamic)x).trashedAt).ToList());
            }
            catch (Exception ex) { return CloudDriveResult.Error("List trash failed: " + ex.Message); }
        }

        //  RESTORE FROM TRASH 
        public async Task<CloudDriveResult> RestoreFromTrashAsync(string name)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var trashDir = await GetTrashPathAsync(schema);
                var trashFilePath = Path.Combine(trashDir, name + ".aes");
                var trashMetaPath = Path.Combine(trashDir, name + ".meta");

                if (!System.IO.File.Exists(trashFilePath)) return CloudDriveResult.NotFound("File not found in trash");
                if (!System.IO.File.Exists(trashMetaPath)) return CloudDriveResult.NotFound("Metadata not found");

                var metaJson = await System.IO.File.ReadAllTextAsync(trashMetaPath, Encoding.UTF8);
                var metaEl = JsonSerializer.Deserialize<JsonElement>(metaJson);
                var originalPath = metaEl.GetProperty("originalPath").GetString();
                if (string.IsNullOrEmpty(originalPath)) return CloudDriveResult.BadRequest("Invalid metadata");

                var restoreFull = ResolveSafeUserPath(userRoot, originalPath);
                if (restoreFull == null) return CloudDriveResult.BadRequest("Invalid restore path");

                var restoreDir = Path.GetDirectoryName(restoreFull) ?? userRoot;
                LocalMkdir(restoreDir);

                System.IO.File.Move(trashFilePath, restoreFull + ".aes", overwrite: true);
                System.IO.File.Delete(trashMetaPath);

                return CloudDriveResult.Ok(new { message = "Restored successfully", originalPath });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Restore failed: " + ex.Message); }
        }

        //  EMPTY TRASH 
        public async Task<CloudDriveResult> EmptyTrashAsync()
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var trashDir = await GetTrashPathAsync(schema);
                foreach (var entry in LocalList(trashDir))
                {
                    try { LocalDelete(Path.Combine(trashDir, entry.Name)); } catch { /* ignore */ }
                }

                return CloudDriveResult.Ok(new { message = "Trash emptied" });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Empty trash failed: " + ex.Message); }
        }

        //  CREATE FOLDER 
        public async Task<CloudDriveResult> CreateFolderAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");
                if (LocalStat(full).Exists) return CloudDriveResult.Conflict("Folder already exists");
                LocalMkdir(full);
                return CloudDriveResult.Ok(new { message = "Folder created" });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Create folder failed: " + ex.Message); }
        }

        //  RENAME 
        public async Task<CloudDriveResult> RenameAsync(string oldPath, string newPath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var fullOld = ResolveSafeUserPath(userRoot, oldPath);
                var fullNew = ResolveSafeUserPath(userRoot, newPath);
                if (fullOld == null || fullNew == null) return CloudDriveResult.BadRequest("Invalid path");

                var oldAes = fullOld + ".aes";
                var newAes = fullNew + ".aes";
                if (System.IO.File.Exists(oldAes))
                {
                    System.IO.File.Move(oldAes, newAes, overwrite: true);
                    return CloudDriveResult.Ok(new { message = "File renamed" });
                }
                var stat = LocalStat(fullOld);
                if (stat.Exists)
                {
                    LocalMove(fullOld, fullNew);
                    return CloudDriveResult.Ok(new { message = stat.IsDirectory ? "Folder renamed" : "File renamed" });
                }
                return CloudDriveResult.NotFound("Source not found");
            }
            catch (Exception ex) { return CloudDriveResult.Error("Rename failed: " + ex.Message); }
        }

        private static bool IsSameOrSubPath(string candidate, string rootDir)
        {
            var c = Path.GetFullPath(candidate).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var r = Path.GetFullPath(rootDir).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            return c.Equals(r, StringComparison.OrdinalIgnoreCase)
                || c.StartsWith(r + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
        }

        private static string ResolveFileDestination(string dest, string sourceName)
        {
            if (Directory.Exists(dest))
                return Path.Combine(dest, sourceName);
            return dest;
        }

        private static (bool Ok, int StatusCode, string Message) CopySingleLocal(string userRoot, string source, string destination)
        {
            var src = ResolveSafeUserPath(userRoot, source);
            var dest = ResolveSafeUserPath(userRoot, destination);
            if (src == null || dest == null) return (false, 400, "Invalid path");

            var srcAes = FindAesFile(src);
            if (srcAes != null)
            {
                var fileName = Path.GetFileName(src);
                var targetFile = ResolveFileDestination(dest, fileName);
                var targetAes = targetFile.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                    ? targetFile : targetFile + ".aes";
                if (Path.GetFullPath(srcAes).Equals(Path.GetFullPath(targetAes), StringComparison.OrdinalIgnoreCase))
                    return (true, 200, "File already in destination");
                LocalMkdir(Path.GetDirectoryName(targetAes) ?? userRoot);
                System.IO.File.Copy(srcAes, targetAes, overwrite: true);
                return (true, 200, "File copied");
            }

            var stat = LocalStat(src);
            if (stat.Exists)
            {
                if (stat.IsDirectory)
                {
                    var folderTarget = Directory.Exists(dest) && !Path.GetFullPath(dest).Equals(Path.GetFullPath(src), StringComparison.OrdinalIgnoreCase)
                        ? Path.Combine(dest, Path.GetFileName(src))
                        : dest;
                    if (IsSameOrSubPath(folderTarget, src))
                        return (false, 400, "Cannot copy a folder into itself or its subfolder");
                    CopyLocalDirectory(src, folderTarget);
                    return (true, 200, "Folder copied");
                }
                var targetFile = ResolveFileDestination(dest, Path.GetFileName(src));
                if (Path.GetFullPath(src).Equals(Path.GetFullPath(targetFile), StringComparison.OrdinalIgnoreCase))
                    return (true, 200, "File already in destination");
                LocalMkdir(Path.GetDirectoryName(targetFile) ?? userRoot);
                System.IO.File.Copy(src, targetFile, overwrite: true);
                return (true, 200, "File copied");
            }
            return (false, 404, "Source not found");
        }

        private static (bool Ok, int StatusCode, string Message) MoveSingleLocal(string userRoot, string source, string destination)
        {
            var src = ResolveSafeUserPath(userRoot, source);
            var dest = ResolveSafeUserPath(userRoot, destination);
            if (src == null || dest == null) return (false, 400, "Invalid path");

            var srcAes = FindAesFile(src);
            if (srcAes != null)
            {
                var fileName = Path.GetFileName(src);
                var targetFile = ResolveFileDestination(dest, fileName);
                var targetAes = targetFile.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                    ? targetFile : targetFile + ".aes";
                if (Path.GetFullPath(srcAes).Equals(Path.GetFullPath(targetAes), StringComparison.OrdinalIgnoreCase))
                    return (true, 200, "File already in destination");
                LocalMkdir(Path.GetDirectoryName(targetAes) ?? userRoot);
                System.IO.File.Move(srcAes, targetAes, overwrite: true);
                return (true, 200, "File moved");
            }

            var stat = LocalStat(src);
            if (stat.Exists)
            {
                if (stat.IsDirectory)
                {
                    var folderTarget = Directory.Exists(dest) && !Path.GetFullPath(dest).Equals(Path.GetFullPath(src), StringComparison.OrdinalIgnoreCase)
                        ? Path.Combine(dest, Path.GetFileName(src))
                        : dest;
                    if (Path.GetFullPath(src).Equals(Path.GetFullPath(folderTarget), StringComparison.OrdinalIgnoreCase))
                        return (true, 200, "Folder already in destination");
                    if (IsSameOrSubPath(folderTarget, src))
                        return (false, 400, "Cannot move a folder into itself or its subfolder");
                    if (Directory.Exists(folderTarget))
                        return (false, 409, "A folder with the same name already exists in the destination");
                    LocalMkdir(Path.GetDirectoryName(folderTarget) ?? userRoot);
                    Directory.Move(src, folderTarget);
                    return (true, 200, "Folder moved");
                }
                var targetFile = ResolveFileDestination(dest, Path.GetFileName(src));
                if (Path.GetFullPath(src).Equals(Path.GetFullPath(targetFile), StringComparison.OrdinalIgnoreCase))
                    return (true, 200, "File already in destination");
                LocalMkdir(Path.GetDirectoryName(targetFile) ?? userRoot);
                LocalMove(src, targetFile);
                return (true, 200, "File moved");
            }
            return (false, 404, "Source not found");
        }

        //  COPY
        public async Task<CloudDriveResult> CopyAsync(string source, string destination)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var result = CopySingleLocal(userRoot, source, destination);
                return result.Ok
                    ? CloudDriveResult.Ok(new { message = result.Message })
                    : result.StatusCode switch
                    {
                        400 => CloudDriveResult.BadRequest(result.Message),
                        404 => CloudDriveResult.NotFound(result.Message),
                        409 => CloudDriveResult.Conflict(result.Message),
                        _ => CloudDriveResult.Error(result.Message)
                    };
            }
            catch (Exception ex) { return CloudDriveResult.Error("Copy failed: " + ex.Message); }
        }

        //  COPY BATCH
        public async Task<CloudDriveResult> CopyBatchAsync(List<string> sources, string targetFolder)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                if (sources == null || sources.Count == 0)
                    return CloudDriveResult.BadRequest("No items selected");

                var userRoot = await GetUserRootPathAsync(schema);
                var destDir = ResolveSafeUserPath(userRoot, targetFolder ?? "");
                if (destDir == null) return CloudDriveResult.BadRequest("Invalid destination folder");
                LocalMkdir(destDir);

                var succeeded = new List<string>();
                var failed = new List<object>();

                foreach (var src in sources.Where(s => !string.IsNullOrWhiteSpace(s)))
                {
                    var name = Path.GetFileName(src.TrimEnd('/', '\\'));
                    var dest = string.IsNullOrWhiteSpace(targetFolder) ? name : $"{targetFolder.Trim('/')}/{name}";
                    var res = CopySingleLocal(userRoot, src, dest);
                    if (res.Ok) succeeded.Add(src);
                    else failed.Add(new { source = src, error = res.Message });
                }

                return CloudDriveResult.Ok(new
                {
                    message = $"Copied {succeeded.Count} item(s)",
                    succeeded,
                    failed
                });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Batch copy failed: " + ex.Message); }
        }

        //  MOVE
        public async Task<CloudDriveResult> MoveAsync(string source, string destination)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var result = MoveSingleLocal(userRoot, source, destination);
                return result.Ok
                    ? CloudDriveResult.Ok(new { message = result.Message })
                    : result.StatusCode switch
                    {
                        400 => CloudDriveResult.BadRequest(result.Message),
                        404 => CloudDriveResult.NotFound(result.Message),
                        409 => CloudDriveResult.Conflict(result.Message),
                        _ => CloudDriveResult.Error(result.Message)
                    };
            }
            catch (Exception ex) { return CloudDriveResult.Error("Move failed: " + ex.Message); }
        }

        //  MOVE BATCH
        public async Task<CloudDriveResult> MoveBatchAsync(List<string> sources, string targetFolder)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                if (sources == null || sources.Count == 0)
                    return CloudDriveResult.BadRequest("No items selected");

                var userRoot = await GetUserRootPathAsync(schema);
                var destDir = ResolveSafeUserPath(userRoot, targetFolder ?? "");
                if (destDir == null) return CloudDriveResult.BadRequest("Invalid destination folder");
                LocalMkdir(destDir);

                var succeeded = new List<string>();
                var failed = new List<object>();

                foreach (var src in sources.Where(s => !string.IsNullOrWhiteSpace(s)))
                {
                    var name = Path.GetFileName(src.TrimEnd('/', '\\'));
                    var dest = string.IsNullOrWhiteSpace(targetFolder) ? name : $"{targetFolder.Trim('/')}/{name}";
                    var res = MoveSingleLocal(userRoot, src, dest);
                    if (res.Ok) succeeded.Add(src);
                    else failed.Add(new { source = src, error = res.Message });
                }

                return CloudDriveResult.Ok(new
                {
                    message = $"Moved {succeeded.Count} item(s)",
                    succeeded,
                    failed
                });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Batch move failed: " + ex.Message); }
        }

        //  DOWNLOAD 
        public async Task<CloudDriveResult> DownloadAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");

                var aesPath = FindAesFile(full);
                string servePath;
                if (aesPath != null)
                    servePath = DecryptToTemp(aesPath);
                else if (System.IO.File.Exists(full))
                    servePath = full;
                else return CloudDriveResult.NotFound("File not found");

                var name = Path.GetFileName(servePath);
                return CloudDriveResult.File(servePath, GetMimeType(Path.GetExtension(name)), name);
            }
            catch (Exception ex) { return CloudDriveResult.Error("Download failed: " + ex.Message); }
        }

        //  PREVIEW 
        public async Task<CloudDriveResult> PreviewAsync(string relativePath)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");

                var aesPath = FindAesFile(full);
                string servePath;
                if (aesPath != null)
                    servePath = DecryptToTemp(aesPath);
                else if (System.IO.File.Exists(full))
                    servePath = full;
                else return CloudDriveResult.NotFound("File not found");

                var name = Path.GetFileName(servePath);
                return CloudDriveResult.File(servePath, GetMimeType(Path.GetExtension(servePath)), name, range: true);
            }
            catch (Exception ex) { return CloudDriveResult.Error("Preview failed: " + ex.Message); }
        }

        //  SHARE 
        public async Task<CloudDriveResult> GenerateShareLinkAsync(string relativePath, int expiryHours, string requestBase)
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var userRoot = await GetUserRootPathAsync(schema);
                var full = ResolveSafeUserPath(userRoot, relativePath);
                if (full == null) return CloudDriveResult.BadRequest("Invalid path");

                var aesPath = FindAesFile(full);
                var stored = aesPath ?? full;
                if (!LocalStat(stored).Exists) return CloudDriveResult.NotFound("File not found");

                // purge expired tokens
                foreach (var k in _shareTokens.Where(kv => kv.Value.ExpiresAt < DateTime.UtcNow).Select(kv => kv.Key).ToList())
                    _shareTokens.TryRemove(k, out _);

                var token = Guid.NewGuid().ToString("N");
                var expiry = DateTime.UtcNow.AddHours(expiryHours);
                _shareTokens[token] = (stored, expiry);

                var rawFileName = Path.GetFileName(stored);
                var displayFileName = rawFileName.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                    ? Path.GetFileNameWithoutExtension(rawFileName) : rawFileName;

                return CloudDriveResult.Ok(new
                {
                    token,
                    shareUrl = $"{requestBase}/api/CloudDrive/shared/{token}",
                    expiresAt = expiry.ToString("o"),
                    fileName = displayFileName
                });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Share failed: " + ex.Message); }
        }

        //  SHARED (PUBLIC) 
        public Task<CloudDriveResult> GetSharedFileAsync(string token, bool inline)
        {
            try
            {
                if (!_shareTokens.TryGetValue(token, out var entry)) return Task.FromResult(CloudDriveResult.NotFound("Share link not found"));
                if (entry.ExpiresAt < DateTime.UtcNow) { _shareTokens.TryRemove(token, out _); return Task.FromResult(CloudDriveResult.Gone("Share link has expired")); }

                if (!LocalStat(entry.LocalPath).Exists) return Task.FromResult(CloudDriveResult.NotFound("File no longer exists"));

                var rawName = Path.GetFileName(entry.LocalPath);
                var displayName = rawName.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                    ? Path.GetFileNameWithoutExtension(rawName) : rawName;

                string servePath;
                if (entry.LocalPath.EndsWith(".aes", StringComparison.OrdinalIgnoreCase))
                    servePath = DecryptToTemp(entry.LocalPath);
                else
                    servePath = entry.LocalPath;

                return Task.FromResult(CloudDriveResult.File(servePath, GetMimeType(Path.GetExtension(displayName)), displayName, range: inline));
            }
            catch (Exception ex) { return Task.FromResult(CloudDriveResult.Error("Shared file failed: " + ex.Message)); }
        }

        //  STORAGE INFO 
        public async Task<CloudDriveResult> GetStorageInfoAsync()
        {
            try
            {
                var email = GetEmailFromRequest();
                if (email == null) return CloudDriveResult.Unauthorized("Invalid or missing token");

                var schema = await GetUserSchemaAsync(email);
                if (string.IsNullOrWhiteSpace(schema)) return CloudDriveResult.Unauthorized("User schema not found");

                var storageLimitBytes = await GetUserStorageLimitBytesAsync(email);

                var root = await GetUserRootPathAsync(schema);
                var usedBytes = LocalGetSize(root);

                var allFiles = new List<(string Ext, long Size)>();
                CollectFiles(root, allFiles);

                var cats = new[]
                {
                    new { label="Documents", icon="fa-solid fa-file-word",  color="#3b82f6", bgColor="#eff6ff", exts=new[]{".doc",".docx",".pdf",".ppt",".pptx",".xls",".xlsx"} },
                    new { label="Image",     icon="fa-solid fa-image",       color="#7c3aed", bgColor="#f5f3ff", exts=new[]{".jpg",".jpeg",".png",".gif",".webp",".svg",".bmp"} },
                    new { label="Video",     icon="fa-solid fa-film",        color="#8b5cf6", bgColor="#ede9fe", exts=new[]{".mp4",".avi",".mkv",".mov",".wmv",".webm"} },
                    new { label="Audio",     icon="fa-solid fa-music",       color="#f59e0b", bgColor="#fffbeb", exts=new[]{".mp3",".wav",".flac",".ogg",".m4a",".aac"} },
                    new { label="ZIP",       icon="fa-solid fa-file-zipper", color="#ef4444", bgColor="#fef2f2", exts=new[]{".zip",".rar",".7z",".tar",".gz"} }
                };

                var breakdown = cats.Select(c =>
                {
                    var matches = allFiles.Where(x => c.exts.Contains(x.Ext)).ToList();
                    var sizeBytes = matches.Sum(x => x.Size);
                    return new { c.label, c.icon, c.color, c.bgColor, count = matches.Count, sizeBytes, size = FormatFileSize(sizeBytes) };
                }).ToList();

                return CloudDriveResult.Ok(new
                {
                    usedBytes,
                    limitBytes = storageLimitBytes,
                    usedFormatted = FormatFileSize(usedBytes),
                    limitFormatted = FormatFileSize(storageLimitBytes),
                    percentUsed = storageLimitBytes > 0 ? (double)usedBytes / storageLimitBytes * 100.0 : 0.0,
                    breakdown
                });
            }
            catch (Exception ex) { return CloudDriveResult.Error("Storage info failed: " + ex.Message); }
        }

        //  Private helpers 
        private static string FormatFileSize(long b)
        {
            if (b >= 1_073_741_824) return $"{b / 1_073_741_824.0:F1} GB";
            if (b >= 1_048_576) return $"{b / 1_048_576.0:F1} MB";
            if (b >= 1_024) return $"{b / 1_024.0:F1} KB";
            return $"{b} B";
        }

        private static string GetMimeType(string ext) => ext.ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            ".svg" => "image/svg+xml",
            ".pdf" => "application/pdf",
            ".xlsx" or ".xls" => "application/vnd.ms-excel",
            ".docx" or ".doc" => "application/msword",
            ".pptx" or ".ppt" => "application/vnd.ms-powerpoint",
            ".zip" => "application/zip",
            ".mp4" => "video/mp4",
            ".mp3" => "audio/mpeg",
            ".txt" => "text/plain",
            ".csv" => "text/csv",
            ".json" => "application/json",
            ".xml" => "application/xml",
            _ => "application/octet-stream"
        };
    }
}
