using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class StickyNotesRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly IEncryptionService _encryptionService;

        public StickyNotesRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService,
            IEncryptionService encryptionService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
            _encryptionService = encryptionService;
        }

        public async Task<Dictionary<string, object>> AddNoteAsync(StickyNoteUpsertModel note)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string encryptedNoteText = _encryptionService.Encrypt(note.NoteText ?? string.Empty);
            string title = string.IsNullOrWhiteSpace(note.Title) ? "Untitled" : note.Title.Trim();
            string noteColor = string.IsNullOrWhiteSpace(note.NoteColor) ? "#fef08a" : note.NoteColor.Trim();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            Guid fileUploadGuid = Guid.NewGuid();
            string sql = $@" INSERT INTO {schemaName}.sticky_notes
                    (title, note_text_enc, note_color, is_pinned, file_upload_guid, created_by, updated_by)
                VALUES
                    (@title, @noteTextEnc, @noteColor, @isPinned, @fileUploadGuid, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@noteTextEnc", encryptedNoteText),
                new NpgsqlParameter("@noteColor", noteColor),
                new NpgsqlParameter("@isPinned", note.IsPinned),
                new NpgsqlParameter("@fileUploadGuid", fileUploadGuid),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Sticky note created successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty },
                { "fileUploadGuid", fileUploadGuid.ToString() }
            };
        }

        public async Task<Dictionary<string, object>> UpdateNoteAsync(Guid recordId, StickyNoteUpsertModel note)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string encryptedNoteText = _encryptionService.Encrypt(note.NoteText ?? string.Empty);
            string title = string.IsNullOrWhiteSpace(note.Title) ? "Untitled" : note.Title.Trim();
            string noteColor = string.IsNullOrWhiteSpace(note.NoteColor) ? "#fef08a" : note.NoteColor.Trim();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            Guid fileUploadGuid = Guid.NewGuid();
            string sql = $@"
                UPDATE {schemaName}.sticky_notes
                SET title = @title,
                    note_text_enc = @noteTextEnc,
                    note_color = @noteColor,
                    is_pinned = @isPinned,
                    file_upload_guid = COALESCE(file_upload_guid, @fileUploadGuid),
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false
                RETURNING file_upload_guid;";

            var updatedGuid = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@noteTextEnc", encryptedNoteText),
                new NpgsqlParameter("@noteColor", noteColor),
                new NpgsqlParameter("@isPinned", note.IsPinned),
                new NpgsqlParameter("@fileUploadGuid", fileUploadGuid),
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", recordId));

            int rows = updatedGuid != null ? 1 : 0;

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Sticky note updated successfully" : "Sticky note not found" },
                { ApiResultKeys.RowsAffected, rows },
                { "fileUploadGuid", updatedGuid?.ToString() ?? string.Empty }
            };
        }

        public async Task<Dictionary<string, object>> DeleteNoteAsync(Guid recordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string sql = $@"
                UPDATE {schemaName}.sticky_notes
                SET is_delete = true,
                    is_active = false,
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", recordId));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Sticky note deleted successfully" : "Sticky note not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListNotesAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    title,
                    note_text_enc,
                    note_color,
                    is_pinned,
                    file_upload_guid,
                    created_date,
                    updated_date
                FROM {schemaName}.sticky_notes
                WHERE is_delete = false
                ORDER BY is_pinned DESC, updated_date DESC, created_date DESC;";

            List<Dictionary<string, object>> notes = await _pgSqlQueryExecutor.QueryListAsync(sql);

            foreach (Dictionary<string, object> note in notes)
            {
                string cipherText = note.TryGetValue("NoteTextEnc", out object? encryptedValue)
                    ? encryptedValue?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(cipherText))
                {
                    try
                    {
                        note["NoteText"] = _encryptionService.Decrypt(cipherText);
                    }
                    catch
                    {
                        note["NoteText"] = string.Empty;
                    }
                }
                else
                {
                    note["NoteText"] = string.Empty;
                }

                note.Remove("NoteTextEnc");
            }

            return notes;
        }

        public async Task<(byte[] Content, string FileName)> ExportBackupAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    title,
                    note_text_enc,
                    note_color,
                    is_pinned,
                    created_date,
                    updated_date
                FROM {schemaName}.sticky_notes
                WHERE is_delete = false
                ORDER BY is_pinned DESC, updated_date DESC, created_date DESC;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QueryListAsync(sql);

            var backup = new
            {
                version = "1.0",
                exportedAtUtc = DateTime.UtcNow,
                notes = rows.Select(row => new
                {
                    title = row.TryGetValue("Title", out object? t) ? t?.ToString() ?? string.Empty : string.Empty,
                    noteTextEnc = row.TryGetValue("NoteTextEnc", out object? n) ? n?.ToString() ?? string.Empty : string.Empty,
                    noteColor = row.TryGetValue("NoteColor", out object? c) ? c?.ToString() ?? "#fef08a" : "#fef08a",
                    isPinned = row.TryGetValue("IsPinned", out object? p) && p != null && Convert.ToBoolean(p),
                    createdDate = row.TryGetValue("CreatedDate", out object? cd) ? cd : null,
                    updatedDate = row.TryGetValue("UpdatedDate", out object? ud) ? ud : null
                }).ToList()
            };

            string json = JsonSerializer.Serialize(backup, new JsonSerializerOptions { WriteIndented = true });
            byte[] content = Encoding.UTF8.GetBytes(json);
            string fileName = $"sticky-notes-{DateTime.UtcNow:yyyyMMddHHmmss}.skf";

            return (content, fileName);
        }

        public async Task<Dictionary<string, object>> ImportBackupAsync(Stream stream)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            using var reader = new StreamReader(stream, Encoding.UTF8, true, 1024, leaveOpen: true);
            string json = await reader.ReadToEndAsync();
            using JsonDocument doc = JsonDocument.Parse(json);

            if (!doc.RootElement.TryGetProperty("notes", out JsonElement notesElement) || notesElement.ValueKind != JsonValueKind.Array)
                throw new Exception("Invalid .skf format. Missing notes array.");

            int importedCount = 0;

            foreach (JsonElement note in notesElement.EnumerateArray())
            {
                string title = note.TryGetProperty("title", out JsonElement t) ? t.GetString() ?? "Untitled" : "Untitled";
                string noteColor = note.TryGetProperty("noteColor", out JsonElement c) ? c.GetString() ?? "#fef08a" : "#fef08a";
                bool isPinned = note.TryGetProperty("isPinned", out JsonElement p) && p.ValueKind == JsonValueKind.True;

                string encrypted = note.TryGetProperty("noteTextEnc", out JsonElement enc) ? enc.GetString() ?? string.Empty : string.Empty;
                string plain = note.TryGetProperty("noteText", out JsonElement plainNode) ? plainNode.GetString() ?? string.Empty : string.Empty;

                if (string.IsNullOrWhiteSpace(encrypted))
                {
                    encrypted = _encryptionService.Encrypt(plain);
                }
                else
                {
                    try
                    {
                        string decrypted = _encryptionService.Decrypt(encrypted);
                        encrypted = _encryptionService.Encrypt(decrypted);
                    }
                    catch
                    {
                        // If ciphertext cannot be decrypted with current key, keep original as-is.
                    }
                }

                string insertSql = $@"
                    INSERT INTO {schemaName}.sticky_notes
                    (title, note_text_enc, note_color, is_pinned, created_by, updated_by)
                    VALUES
                    (@title, @noteTextEnc, @noteColor, @isPinned, @createdBy, @updatedBy);";

                await _pgSqlQueryExecutor.ExecuteAsync(
                    insertSql,
                    new NpgsqlParameter("@title", title),
                    new NpgsqlParameter("@noteTextEnc", encrypted),
                    new NpgsqlParameter("@noteColor", noteColor),
                    new NpgsqlParameter("@isPinned", isPinned),
                    new NpgsqlParameter("@createdBy", userEmail),
                    new NpgsqlParameter("@updatedBy", userEmail));

                importedCount++;
            }

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, $"Imported {importedCount} notes from backup." }
            };
        }

        public async Task<Dictionary<string, object>> SendBackupToEmailAsync(string toEmail)
        {
            (byte[] content, string fileName) = await ExportBackupAsync();

            string tempPath = Path.Combine(Path.GetTempPath(), $"{Guid.NewGuid()}-{fileName}");
            await File.WriteAllBytesAsync(tempPath, content);

            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            var emailJob = new Dictionary<string, object>
            {
                { "ToEmail", toEmail },
                { "EmailSubject", "Sticky Notes Backup (.skf)" },
                { "EmailBody", "Please find attached your Sticky Notes backup file." },
                { "EmailType", "StickyNotesBackup" },
                { "FromEmail", "livegenformengine@gmail.com" },
                { "FileAttachmentLink", tempPath },
                //{ "CreatedBy", userEmail },
                { "EmailToStatus", "New" }
            };

            _pgSqlQueryExecutor.ApplyCommonDefaults(emailJob, true);
            string jobId = await _pgSqlQueryExecutor.DynamicInsertAsync("livegen", "email_jobs", emailJob);

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Backup queued for email delivery." },
                { ApiResultKeys.ResultGuid, jobId }
            };
        }

        private async Task<string> GetCurrentUserSchemaAsync()
        {
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(userEmail))
                throw new UnauthorizedAccessException("User email not found in token.");

            string sql = @"
                SELECT user_schema_name
                FROM livegen.user_registration
                WHERE email = @userEmail
                  AND is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            List<Dictionary<string, object>> userData = await _pgSqlQueryExecutor.QuerySingleAsync(
                sql,
                new NpgsqlParameter("@userEmail", userEmail));

            string schemaName = userData.FirstOrDefault()?.TryGetValue("UserSchemaName", out object? schemaObj) == true
                ? schemaObj?.ToString() ?? string.Empty
                : string.Empty;

            if (string.IsNullOrWhiteSpace(schemaName))
                throw new Exception("User schema not found.");

            if (!Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new Exception("Invalid schema name detected.");

            await _pgSqlQueryExecutor.EnsureStickyNotesTableAsync(schemaName);
            return schemaName;
        }
    }
}
