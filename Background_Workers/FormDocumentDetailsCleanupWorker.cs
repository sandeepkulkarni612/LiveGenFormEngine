using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;

namespace LiveGenFormEngineServer.Background_Workers
{
    public sealed class FormDocumentDetailsCleanupWorker : BackgroundService
    {
        private const string JobName = "form_document_details_cleanup";
        private const int BatchSize = 500;
        private static readonly TimeSpan PollInterval = TimeSpan.FromMinutes(1);

        private readonly string _connectionString;
        private readonly string _configuredUploadPath;
        private readonly string _contentRootPath;
        private readonly ILogger<FormDocumentDetailsCleanupWorker> _logger;

        public FormDocumentDetailsCleanupWorker(
            SqlConnectionService sqlConnectionService,
            AppSettingUtilityService appSettingUtilityService,
            IWebHostEnvironment webHostEnvironment,
            ILogger<FormDocumentDetailsCleanupWorker> logger)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _configuredUploadPath = appSettingUtilityService.GetFileUploadPath();
            _contentRootPath = webHostEnvironment.ContentRootPath;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Form document details cleanup worker started.");
            var settingsReady = false;

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    if (!settingsReady)
                    {
                        await EnsureJobSettingAsync(stoppingToken);
                        settingsReady = true;
                    }

                    await RunCleanupIfDueAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Form document details cleanup check failed.");
                }

                try
                {
                    await Task.Delay(PollInterval, stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
            }

            _logger.LogInformation("Form document details cleanup worker stopped.");
        }

        private async Task EnsureJobSettingAsync(CancellationToken cancellationToken)
        {
            const string createTableSql = @"
                CREATE TABLE IF NOT EXISTS livegen.background_job_settings (
                    job_name TEXT PRIMARY KEY,
                    run_time_utc TIME WITHOUT TIME ZONE NOT NULL DEFAULT TIME '00:00:00',
                    last_run_utc_date DATE NULL
                );";

            const string insertSettingSql = @"
                INSERT INTO livegen.background_job_settings (job_name)
                VALUES (@jobName)
                ON CONFLICT (job_name) DO NOTHING;";

            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using (var createCommand = new NpgsqlCommand(createTableSql, connection))
            {
                await createCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            await using var insertCommand = new NpgsqlCommand(insertSettingSql, connection);
            insertCommand.Parameters.AddWithValue("@jobName", JobName);
            await insertCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        private async Task RunCleanupIfDueAsync(CancellationToken cancellationToken)
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

            const string scheduleSql = @"
                SELECT run_time_utc,
                       last_run_utc_date,
                       (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::time,
                       (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
                FROM livegen.background_job_settings
                WHERE job_name = @jobName
                FOR UPDATE;";

            TimeSpan scheduledTime;
            TimeSpan currentUtcTime;
            DateTime currentUtcDate;
            DateTime? lastRunUtcDate;

            await using (var scheduleCommand = new NpgsqlCommand(scheduleSql, connection, transaction))
            {
                scheduleCommand.Parameters.AddWithValue("@jobName", JobName);
                await using var reader = await scheduleCommand.ExecuteReaderAsync(cancellationToken);
                if (!await reader.ReadAsync(cancellationToken))
                {
                    throw new InvalidOperationException($"Missing schedule setting for job '{JobName}'.");
                }

                scheduledTime = reader.GetTimeSpan(0);
                lastRunUtcDate = reader.IsDBNull(1) ? null : reader.GetDateTime(1).Date;
                currentUtcTime = reader.GetTimeSpan(2);
                currentUtcDate = reader.GetDateTime(3).Date;
            }

            if (currentUtcTime < scheduledTime || lastRunUtcDate == currentUtcDate)
            {
                await transaction.RollbackAsync(cancellationToken);
                return;
            }

            var (deletedRows, failedFiles) = await DeleteSoftDeletedDocumentsAsync(
                connection,
                transaction,
                cancellationToken);

            if (failedFiles == 0)
            {
                const string updateRunDateSql = @"
                    UPDATE livegen.background_job_settings
                    SET last_run_utc_date = @runDate
                    WHERE job_name = @jobName;";

                await using var updateCommand = new NpgsqlCommand(updateRunDateSql, connection, transaction);
                updateCommand.Parameters.AddWithValue("@runDate", currentUtcDate);
                updateCommand.Parameters.AddWithValue("@jobName", JobName);
                await updateCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
            _logger.LogInformation(
                "Form document details cleanup completed for UTC date {UtcDate}. Deleted rows: {DeletedRows}. File failures: {FailedFiles}.",
                currentUtcDate,
                deletedRows,
                failedFiles);
        }

        private async Task<(int DeletedRows, int FailedFiles)> DeleteSoftDeletedDocumentsAsync(
            NpgsqlConnection connection,
            NpgsqlTransaction transaction,
            CancellationToken cancellationToken)
        {
            var deletedRows = 0;
            var failedFiles = 0;

            while (true)
            {
                var documents = new List<DeletedDocument>();
                const string selectSql = @"
                    SELECT id, azure_file_name, upload_path
                    FROM livegen.form_document_details
                    WHERE is_active = false
                      AND is_delete = true
                    ORDER BY id
                    LIMIT @batchSize
                    FOR UPDATE SKIP LOCKED;";

                await using (var selectCommand = new NpgsqlCommand(selectSql, connection, transaction))
                {
                    selectCommand.Parameters.AddWithValue("@batchSize", BatchSize);
                    await using var reader = await selectCommand.ExecuteReaderAsync(cancellationToken);
                    while (await reader.ReadAsync(cancellationToken))
                    {
                        documents.Add(new DeletedDocument(
                            reader.GetInt64(0),
                            reader.IsDBNull(1) ? null : reader.GetString(1),
                            reader.IsDBNull(2) ? null : reader.GetString(2)));
                    }
                }

                if (documents.Count == 0)
                {
                    break;
                }

                foreach (var document in documents)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    try
                    {
                        DeleteEncryptedFile(document);
                        await DeleteDocumentRowAsync(connection, transaction, document.Id, cancellationToken);
                        deletedRows++;
                    }
                    catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException or InvalidOperationException)
                    {
                        failedFiles++;
                        _logger.LogError(
                            ex,
                            "Could not delete encrypted file for soft-deleted form document row {DocumentId}; row will be retained for retry.",
                            document.Id);
                    }
                }

                if (failedFiles > 0 || documents.Count < BatchSize)
                {
                    break;
                }
            }

            return (deletedRows, failedFiles);
        }

        private void DeleteEncryptedFile(DeletedDocument document)
        {
            if (string.IsNullOrWhiteSpace(document.AzureFileName))
            {
                throw new InvalidOperationException($"Document row {document.Id} has no stored file name.");
            }

            var fileName = document.AzureFileName.Trim();
            if (fileName.Contains(Path.DirectorySeparatorChar) ||
                fileName.Contains(Path.AltDirectorySeparatorChar) ||
                fileName.Contains('/') ||
                fileName.Contains('\\') ||
                !string.Equals(Path.GetFileName(fileName), fileName, StringComparison.Ordinal))
            {
                throw new ArgumentException($"Document row {document.Id} contains an invalid file name.");
            }

            var uploadRoot = ResolveConfiguredUploadRoot();
            var recordedRoot = string.IsNullOrWhiteSpace(document.UploadPath)
                ? uploadRoot
                : Path.GetFullPath(document.UploadPath, _contentRootPath);

            EnsurePathIsWithinRoot(uploadRoot, recordedRoot);

            var encryptedFileName = fileName.EndsWith(".aes", StringComparison.OrdinalIgnoreCase)
                ? fileName
                : Path.GetFileNameWithoutExtension(fileName) + ".aes";
            var encryptedFilePath = Path.GetFullPath(Path.Combine(recordedRoot, encryptedFileName));
            EnsurePathIsWithinRoot(uploadRoot, encryptedFilePath);

            File.Delete(encryptedFilePath);
        }

        private string ResolveConfiguredUploadRoot()
        {
            var uploadPath = string.IsNullOrWhiteSpace(_configuredUploadPath)
                ? "UploadedFiles"
                : _configuredUploadPath;
            var fullPath = Path.IsPathRooted(uploadPath)
                ? Path.GetFullPath(uploadPath)
                : Path.GetFullPath(uploadPath, _contentRootPath);

            return Path.TrimEndingDirectorySeparator(fullPath);
        }

        private static void EnsurePathIsWithinRoot(string allowedRoot, string candidatePath)
        {
            var relativePath = Path.GetRelativePath(allowedRoot, candidatePath);
            if (Path.IsPathRooted(relativePath) ||
                relativePath.Equals("..", StringComparison.Ordinal) ||
                relativePath.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal) ||
                relativePath.StartsWith(".." + Path.AltDirectorySeparatorChar, StringComparison.Ordinal))
            {
                throw new InvalidOperationException("Stored upload path is outside the configured upload directory.");
            }
        }

        private static async Task DeleteDocumentRowAsync(
            NpgsqlConnection connection,
            NpgsqlTransaction transaction,
            long documentId,
            CancellationToken cancellationToken)
        {
            const string deleteSql = @"
                DELETE FROM livegen.form_document_details
                WHERE id = @id
                  AND is_active = false
                  AND is_delete = true;";

            await using var deleteCommand = new NpgsqlCommand(deleteSql, connection, transaction);
            deleteCommand.Parameters.AddWithValue("@id", documentId);
            await deleteCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        private sealed record DeletedDocument(long Id, string? AzureFileName, string? UploadPath);
    }
}
