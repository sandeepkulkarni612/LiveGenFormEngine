using System.Security.Cryptography;
using System.Text;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;

namespace LiveGenFormEngineServer.Services;

public interface IEmployeeDocumentService
{
    Task<EmployeeDocumentDirectoryResponse> GetDirectoryAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<EmployeeDocumentCategoryResponse>> GetCategoriesAsync(CancellationToken cancellationToken);
    Task<EmployeeDocumentCategoryResponse> CreateCategoryAsync(
        CreateEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken);
    Task RenameCategoryAsync(
        Guid categoryId,
        RenameEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken);
    Task DeleteCategoryAsync(Guid categoryId, CancellationToken cancellationToken);
    Task<IReadOnlyList<EmployeeDocumentResponse>> GetDocumentsAsync(
        string? employeeEmail,
        bool includeVersions,
        CancellationToken cancellationToken);
    Task<EmployeeDocumentResponse> UploadAsync(
        string employeeEmail,
        Guid categoryId,
        string title,
        string expirationType,
        DateTimeOffset? effectiveAt,
        DateTimeOffset? expiresAt,
        Guid? documentGroupId,
        IFormFile file,
        CancellationToken cancellationToken);
    Task UpdateMetadataAsync(
        Guid documentId,
        UpdateEmployeeDocumentMetadataRequest request,
        CancellationToken cancellationToken);
    Task<EmployeeDocumentDownload> DownloadAsync(Guid documentId, CancellationToken cancellationToken);
    Task<EmployeeDocumentResponse> ReviewAsync(
        Guid documentId,
        ReviewEmployeeDocumentRequest request,
        CancellationToken cancellationToken);
    Task DeleteAsync(Guid documentId, CancellationToken cancellationToken);
}

public sealed class EmployeeDocumentService : IEmployeeDocumentService
{
    private const long MaximumFileSize = 25 * 1024 * 1024;
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xls", ".xlsx"
    };
    private static readonly HashSet<string> AllowedExpirationTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "both_manual", "manual_effective_date", "manual_expiration_date", "no_expiration_date"
    };
    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    };
    private static readonly string[] DefaultCategories =
    [
        "Identity proof",
        "Employment contract",
        "Education certificate",
        "Tax document",
        "Training certificate",
        "Other"
    ];
    private static readonly SemaphoreSlim InitializationLock = new(1, 1);
    private static bool _tablesInitialized;

    private readonly string _connectionString;
    private readonly IHeaderTokenValidationService _tokenService;
    private readonly AppSettingUtilityService _appSettings;
    private readonly IWebHostEnvironment _environment;
    private readonly IConfiguration _configuration;

    public EmployeeDocumentService(
        SqlConnectionService connectionService,
        IHeaderTokenValidationService tokenService,
        AppSettingUtilityService appSettings,
        IWebHostEnvironment environment,
        IConfiguration configuration)
    {
        _connectionString = connectionService.GetConnectionString();
        _tokenService = tokenService;
        _appSettings = appSettings;
        _environment = environment;
        _configuration = configuration;
    }

    public async Task<EmployeeDocumentDirectoryResponse> GetDirectoryAsync(CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            SELECT ur.email,
                   COALESCE(ur.first_name, ''),
                   COALESCE(ur.last_name, ''),
                   COALESCE(r.name, '')
            FROM livegen.user_registration ur
            LEFT JOIN livegen.roles r
              ON r.record_id = ur.role_id
             AND r.user_schema_name = ur.user_schema_name
             AND r.is_delete = FALSE
            WHERE ur.user_schema_name = @schema
              AND ur.is_delete = FALSE
              AND ur.is_active = TRUE
              AND (
                    @canManage
                    OR LOWER(TRIM(ur.email)) = LOWER(TRIM(@callerEmail))
                    OR LOWER(TRIM(COALESCE(ur.created_by, ''))) = LOWER(TRIM(@callerEmail))
                  )
            ORDER BY LOWER(ur.first_name), LOWER(ur.last_name), LOWER(ur.email);
            """;

        var employees = new List<EmployeeDocumentEmployeeResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@callerEmail", caller.Email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            employees.Add(new EmployeeDocumentEmployeeResponse(
                reader.GetString(0),
                reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3)));
        }

        return new EmployeeDocumentDirectoryResponse(caller.CanManage, employees);
    }

    public async Task<IReadOnlyList<EmployeeDocumentCategoryResponse>> GetCategoriesAsync(
        CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await SeedDefaultCategoriesAsync(connection, caller, cancellationToken);

        const string sql = """
            SELECT record_id, name, is_required, requires_expiry
            FROM livegen.employee_document_categories
            WHERE user_schema_name = @schema AND is_active = TRUE
            ORDER BY name;
            """;
        var categories = new List<EmployeeDocumentCategoryResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            categories.Add(new EmployeeDocumentCategoryResponse(
                reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2), reader.GetBoolean(3)));
        }

        return categories;
    }

    public async Task<EmployeeDocumentCategoryResponse> CreateCategoryAsync(
        CreateEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
            throw new ArgumentException("Category name is required and must be 100 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);
        await SeedDefaultCategoriesAsync(connection, caller, cancellationToken);

        const string sql = """
            INSERT INTO livegen.employee_document_categories
                (record_id, user_schema_name, name, is_required, requires_expiry, created_by)
            VALUES
                (@id, @schema, @name, @required, @requiresExpiry, @actor)
            RETURNING record_id, name, is_required, requires_expiry;
            """;
        try
        {
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@id", Guid.NewGuid());
            command.Parameters.AddWithValue("@schema", caller.Schema);
            command.Parameters.AddWithValue("@name", name);
            command.Parameters.AddWithValue("@required", request.IsRequired);
            command.Parameters.AddWithValue("@requiresExpiry", request.RequiresExpiry);
            command.Parameters.AddWithValue("@actor", caller.Email);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            await reader.ReadAsync(cancellationToken);
            return new EmployeeDocumentCategoryResponse(
                reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2), reader.GetBoolean(3));
        }
        catch (PostgresException exception) when (exception.SqlState == "23505")
        {
            throw new InvalidOperationException("A document category with that name already exists.");
        }
    }

    public async Task RenameCategoryAsync(
        Guid categoryId,
        RenameEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
            throw new ArgumentException("Category name is required and must be 100 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);

        const string sql = """
            UPDATE livegen.employee_document_categories
            SET name = @name
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_active = TRUE;
            """;
        try
        {
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@name", name);
            command.Parameters.AddWithValue("@id", categoryId);
            command.Parameters.AddWithValue("@schema", caller.Schema);
            if (await command.ExecuteNonQueryAsync(cancellationToken) == 0)
                throw new KeyNotFoundException("Document category was not found.");
        }
        catch (PostgresException exception) when (exception.SqlState == "23505")
        {
            throw new InvalidOperationException("A document category with that name already exists.");
        }
    }

    public async Task DeleteCategoryAsync(Guid categoryId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string findSql = """
            SELECT record_id
            FROM livegen.employee_document_categories
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_active = TRUE
            FOR UPDATE;
            """;
        await using (var findCommand = new NpgsqlCommand(findSql, connection, transaction))
        {
            findCommand.Parameters.AddWithValue("@id", categoryId);
            findCommand.Parameters.AddWithValue("@schema", caller.Schema);
            if (await findCommand.ExecuteScalarAsync(cancellationToken) is null)
                throw new KeyNotFoundException("Document category was not found.");
        }

        const string documentsExistSql = """
            SELECT EXISTS (
                SELECT 1
                FROM livegen.employee_documents
                WHERE user_schema_name = @schema
                  AND category_id = @id
            );
            """;
        await using (var documentsCommand = new NpgsqlCommand(documentsExistSql, connection, transaction))
        {
            documentsCommand.Parameters.AddWithValue("@schema", caller.Schema);
            documentsCommand.Parameters.AddWithValue("@id", categoryId);
            if (Convert.ToBoolean(await documentsCommand.ExecuteScalarAsync(cancellationToken)))
                throw new InvalidOperationException("This category cannot be deleted because documents are assigned to it.");
        }

        const string deleteSql = """
            DELETE FROM livegen.employee_document_categories
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_active = TRUE;
            """;
        await using (var deleteCommand = new NpgsqlCommand(deleteSql, connection, transaction))
        {
            deleteCommand.Parameters.AddWithValue("@id", categoryId);
            deleteCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await deleteCommand.ExecuteNonQueryAsync(cancellationToken);
        }
        await transaction.CommitAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<EmployeeDocumentResponse>> GetDocumentsAsync(
        string? employeeEmail,
        bool includeVersions,
        CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        string? targetEmail = null;
        if (!string.IsNullOrWhiteSpace(employeeEmail))
        {
            targetEmail = await ResolveEmployeeAsync(connection, caller, employeeEmail, cancellationToken);
        }
        else if (!caller.CanManage)
        {
            targetEmail = caller.Email;
        }

        const string sql = """
            SELECT d.record_id, d.document_group_id, d.version, d.employee_email, d.category_id,
                   c.name, d.title, d.original_file_name, d.content_type, d.file_size, d.status,
                   d.review_comment, d.reviewed_by, d.reviewed_at, d.uploaded_by, d.uploaded_at,
                   d.expiration_type, d.effective_at, d.expires_at, d.is_current
            FROM livegen.employee_documents d
            JOIN livegen.employee_document_categories c
              ON c.record_id = d.category_id AND c.user_schema_name = d.user_schema_name
            WHERE d.user_schema_name = @schema
              AND d.is_deleted = FALSE
              AND (@employeeEmail::text IS NULL OR LOWER(d.employee_email) = LOWER(@employeeEmail))
              AND (@includeVersions OR d.is_current = TRUE)
            ORDER BY d.uploaded_at DESC, d.version DESC;
            """;
        var documents = new List<EmployeeDocumentResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@employeeEmail", (object?)targetEmail ?? DBNull.Value);
        command.Parameters.AddWithValue("@includeVersions", includeVersions);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            documents.Add(ReadDocument(reader));
        }

        return documents;
    }

    public async Task<EmployeeDocumentResponse> UploadAsync(
        string employeeEmail,
        Guid categoryId,
        string title,
        string expirationType,
        DateTimeOffset? effectiveAt,
        DateTimeOffset? expiresAt,
        Guid? documentGroupId,
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length <= 0)
            throw new ArgumentException("Choose a non-empty document to upload.");
        if (file.Length > MaximumFileSize)
            throw new ArgumentException("Documents must be 25 MB or smaller.");

        var normalizedTitle = title?.Trim();
        if (string.IsNullOrWhiteSpace(normalizedTitle) || normalizedTitle.Length > 150)
            throw new ArgumentException("Document title is required and must be 150 characters or fewer.");

        var safeOriginalName = Path.GetFileName(file.FileName.Replace('\\', '/'));
        var extension = Path.GetExtension(safeOriginalName);
        if (!AllowedExtensions.Contains(extension))
            throw new ArgumentException("Supported document types are PDF, Word, Excel, PNG, and JPG.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        var canonicalEmployeeEmail = await ResolveEmployeeAsync(connection, caller, employeeEmail, cancellationToken);
        var category = await GetCategoryAsync(connection, caller, categoryId, cancellationToken);
        var normalizedExpirationType = expirationType?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedExpirationType)
            || !AllowedExpirationTypes.Contains(normalizedExpirationType))
            throw new ArgumentException("Choose a valid expiration type.");

        var usesEffectiveDate = normalizedExpirationType is "both_manual" or "manual_effective_date";
        var usesExpirationDate = normalizedExpirationType is "both_manual" or "manual_expiration_date";
        if (category.RequiresExpiry && !usesExpirationDate)
            throw new ArgumentException("This document category requires an expiration date.");
        if (usesEffectiveDate && effectiveAt is null)
            throw new ArgumentException("An effective date is required for this expiration type.");
        if (usesExpirationDate && expiresAt is null)
            throw new ArgumentException("An expiration date is required for this expiration type.");
        if (!usesEffectiveDate)
            effectiveAt = null;
        if (!usesExpirationDate)
            expiresAt = null;
        if (expiresAt.HasValue && expiresAt.Value.UtcDateTime.Date < DateTime.UtcNow.Date)
            throw new ArgumentException("Expiration date cannot be in the past.");
        if (effectiveAt.HasValue && expiresAt.HasValue && effectiveAt.Value > expiresAt.Value)
            throw new ArgumentException("Effective date cannot be after the expiration date.");

        var groupId = documentGroupId ?? Guid.NewGuid();
        var storageFileName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var contentType = ContentTypes[extension];
        var root = GetStorageRoot();
        var storageDirectory = Path.Combine(root, GetSchemaDirectory(caller.Schema));
        var filePath = Path.Combine(storageDirectory, storageFileName);
        Directory.CreateDirectory(storageDirectory);

        try
        {
            await using (var output = new FileStream(
                filePath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true))
            {
                await file.CopyToAsync(output, cancellationToken);
            }

            await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
            const string categoryLockSql = """
                SELECT record_id
                FROM livegen.employee_document_categories
                WHERE record_id = @categoryId
                  AND user_schema_name = @schema
                  AND is_active = TRUE
                FOR KEY SHARE;
                """;
            await using (var categoryLockCommand = new NpgsqlCommand(categoryLockSql, connection, transaction))
            {
                categoryLockCommand.Parameters.AddWithValue("@categoryId", categoryId);
                categoryLockCommand.Parameters.AddWithValue("@schema", caller.Schema);
                if (await categoryLockCommand.ExecuteScalarAsync(cancellationToken) is null)
                    throw new KeyNotFoundException("Document category was not found or is no longer active.");
            }

            var version = 1;
            if (documentGroupId.HasValue)
            {
                const string lockSql = "SELECT pg_advisory_xact_lock(hashtext(@groupId::text));";
                await using (var lockCommand = new NpgsqlCommand(lockSql, connection, transaction))
                {
                    lockCommand.Parameters.AddWithValue("@groupId", groupId);
                    await lockCommand.ExecuteNonQueryAsync(cancellationToken);
                }

                const string versionSql = """
                    SELECT COALESCE(MAX(version), 0) + 1
                    FROM livegen.employee_documents
                    WHERE user_schema_name = @schema
                      AND employee_email = @employeeEmail
                      AND category_id = @categoryId
                      AND document_group_id = @groupId
                      AND is_deleted = FALSE;
                    """;
                await using (var versionCommand = new NpgsqlCommand(versionSql, connection, transaction))
                {
                    versionCommand.Parameters.AddWithValue("@schema", caller.Schema);
                    versionCommand.Parameters.AddWithValue("@employeeEmail", canonicalEmployeeEmail);
                    versionCommand.Parameters.AddWithValue("@categoryId", categoryId);
                    versionCommand.Parameters.AddWithValue("@groupId", groupId);
                    version = Convert.ToInt32(await versionCommand.ExecuteScalarAsync(cancellationToken));
                    if (version <= 1)
                        throw new KeyNotFoundException("The document to replace was not found.");
                }

                const string markPreviousSql = """
                    UPDATE livegen.employee_documents
                    SET is_current = FALSE
                    WHERE user_schema_name = @schema
                      AND employee_email = @employeeEmail
                      AND category_id = @categoryId
                      AND document_group_id = @groupId
                      AND is_deleted = FALSE;
                    """;
                await using var previousCommand = new NpgsqlCommand(markPreviousSql, connection, transaction);
                previousCommand.Parameters.AddWithValue("@schema", caller.Schema);
                previousCommand.Parameters.AddWithValue("@employeeEmail", canonicalEmployeeEmail);
                previousCommand.Parameters.AddWithValue("@categoryId", categoryId);
                previousCommand.Parameters.AddWithValue("@groupId", groupId);
                await previousCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            var documentId = Guid.NewGuid();
            var uploadedAt = DateTimeOffset.UtcNow;
            const string insertSql = """
                INSERT INTO livegen.employee_documents
                    (record_id, user_schema_name, document_group_id, version, employee_email,
                     category_id, title, original_file_name, storage_file_name, content_type,
                         file_size, status, uploaded_by, uploaded_at, expiration_type, effective_at,
                         expires_at, is_current)
                VALUES
                    (@id, @schema, @groupId, @version, @employeeEmail, @categoryId, @title,
                     @originalName, @storageName, @contentType, @fileSize, 'pending',
                         @actor, @uploadedAt, @expirationType, @effectiveAt, @expiresAt, TRUE);
                """;
            await using (var insertCommand = new NpgsqlCommand(insertSql, connection, transaction))
            {
                insertCommand.Parameters.AddWithValue("@id", documentId);
                insertCommand.Parameters.AddWithValue("@schema", caller.Schema);
                insertCommand.Parameters.AddWithValue("@groupId", groupId);
                insertCommand.Parameters.AddWithValue("@version", version);
                insertCommand.Parameters.AddWithValue("@employeeEmail", canonicalEmployeeEmail);
                insertCommand.Parameters.AddWithValue("@categoryId", categoryId);
                insertCommand.Parameters.AddWithValue("@title", normalizedTitle);
                insertCommand.Parameters.AddWithValue("@originalName", safeOriginalName);
                insertCommand.Parameters.AddWithValue("@storageName", storageFileName);
                insertCommand.Parameters.AddWithValue("@contentType", contentType);
                insertCommand.Parameters.AddWithValue("@fileSize", file.Length);
                insertCommand.Parameters.AddWithValue("@actor", caller.Email);
                insertCommand.Parameters.AddWithValue("@uploadedAt", uploadedAt);
                insertCommand.Parameters.AddWithValue("@expirationType", normalizedExpirationType);
                insertCommand.Parameters.AddWithValue("@effectiveAt", (object?)effectiveAt?.ToUniversalTime() ?? DBNull.Value);
                insertCommand.Parameters.AddWithValue("@expiresAt", (object?)expiresAt?.ToUniversalTime() ?? DBNull.Value);
                await insertCommand.ExecuteNonQueryAsync(cancellationToken);
            }

            await AddEventAsync(connection, transaction, caller, documentId, canonicalEmployeeEmail,
                "uploaded", $"Document version {version} uploaded.", cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return new EmployeeDocumentResponse(
                documentId, groupId, version, canonicalEmployeeEmail, categoryId, category.Name,
                normalizedTitle, safeOriginalName, contentType, file.Length, "pending", null, null,
                null, caller.Email, uploadedAt, normalizedExpirationType, effectiveAt?.ToUniversalTime(),
                expiresAt?.ToUniversalTime(), true);
        }
        catch
        {
            if (File.Exists(filePath))
                File.Delete(filePath);
            throw;
        }
    }

    public async Task<EmployeeDocumentDownload> DownloadAsync(
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        const string sql = """
            SELECT employee_email, storage_file_name, original_file_name, content_type
            FROM livegen.employee_documents
            WHERE record_id = @id AND user_schema_name = @schema AND is_deleted = FALSE;
            """;
        string employeeEmail;
        string storageFileName;
        string originalFileName;
        string contentType;
        await using (var command = new NpgsqlCommand(sql, connection))
        {
            command.Parameters.AddWithValue("@id", documentId);
            command.Parameters.AddWithValue("@schema", caller.Schema);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new KeyNotFoundException("Document was not found.");
            employeeEmail = reader.GetString(0);
            storageFileName = reader.GetString(1);
            originalFileName = reader.GetString(2);
            contentType = reader.GetString(3);
        }

        await ResolveEmployeeAsync(connection, caller, employeeEmail, cancellationToken);
        await AddEventAsync(connection, null, caller, documentId, employeeEmail, "downloaded",
            "Document downloaded.", cancellationToken);
        var path = Path.Combine(GetStorageRoot(), GetSchemaDirectory(caller.Schema), storageFileName);
        if (!File.Exists(path))
            throw new FileNotFoundException("The stored document file was not found.");

        return new EmployeeDocumentDownload(
            new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true),
            contentType,
            originalFileName);
    }

    public async Task UpdateMetadataAsync(
        Guid documentId,
        UpdateEmployeeDocumentMetadataRequest request,
        CancellationToken cancellationToken)
    {
        var title = request.Title?.Trim();
        if (string.IsNullOrWhiteSpace(title) || title.Length > 150)
            throw new ArgumentException("Document title is required and must be 150 characters or fewer.");

        var expirationType = request.ExpirationType?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(expirationType) || !AllowedExpirationTypes.Contains(expirationType))
            throw new ArgumentException("Choose a valid expiration type.");

        var usesEffectiveDate = expirationType is "both_manual" or "manual_effective_date";
        var usesExpirationDate = expirationType is "both_manual" or "manual_expiration_date";
        var effectiveAt = request.EffectiveAt;
        var expiresAt = request.ExpiresAt;
        if (usesEffectiveDate && effectiveAt is null)
            throw new ArgumentException("An effective date is required for this expiration type.");
        if (usesExpirationDate && expiresAt is null)
            throw new ArgumentException("An expiration date is required for this expiration type.");
        if (!usesEffectiveDate)
            effectiveAt = null;
        if (!usesExpirationDate)
            expiresAt = null;
        if (expiresAt.HasValue && expiresAt.Value.UtcDateTime.Date < DateTime.UtcNow.Date)
            throw new ArgumentException("Expiration date cannot be in the past.");
        if (effectiveAt.HasValue && expiresAt.HasValue && effectiveAt.Value > expiresAt.Value)
            throw new ArgumentException("Effective date cannot be after the expiration date.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string findSql = """
            SELECT employee_email, category_id
            FROM livegen.employee_documents
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_current = TRUE
              AND is_deleted = FALSE
            FOR UPDATE;
            """;
        string employeeEmail;
        Guid categoryId;
        await using (var findCommand = new NpgsqlCommand(findSql, connection, transaction))
        {
            findCommand.Parameters.AddWithValue("@id", documentId);
            findCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await using var reader = await findCommand.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new KeyNotFoundException("Current document was not found.");
            employeeEmail = reader.GetString(0);
            categoryId = reader.GetGuid(1);
        }

        employeeEmail = await ResolveEmployeeAsync(connection, caller, employeeEmail, cancellationToken, transaction);
        var category = await GetCategoryAsync(connection, caller, categoryId, cancellationToken, transaction);
        if (category.RequiresExpiry && !usesExpirationDate)
            throw new ArgumentException("This document category requires an expiration date.");

        const string updateSql = """
            UPDATE livegen.employee_documents
            SET title = @title,
                expiration_type = @expirationType,
                effective_at = @effectiveAt,
                expires_at = @expiresAt
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_current = TRUE
              AND is_deleted = FALSE;
            """;
        await using (var updateCommand = new NpgsqlCommand(updateSql, connection, transaction))
        {
            updateCommand.Parameters.AddWithValue("@title", title);
            updateCommand.Parameters.AddWithValue("@expirationType", expirationType);
            updateCommand.Parameters.AddWithValue("@effectiveAt", (object?)effectiveAt?.ToUniversalTime() ?? DBNull.Value);
            updateCommand.Parameters.AddWithValue("@expiresAt", (object?)expiresAt?.ToUniversalTime() ?? DBNull.Value);
            updateCommand.Parameters.AddWithValue("@id", documentId);
            updateCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await updateCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await AddEventAsync(connection, transaction, caller, documentId, employeeEmail,
            "metadata_updated", "Document title or expiration metadata updated.", cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public async Task<EmployeeDocumentResponse> ReviewAsync(
        Guid documentId,
        ReviewEmployeeDocumentRequest request,
        CancellationToken cancellationToken)
    {
        var status = request.Status?.Trim().ToLowerInvariant();
        if (status is not ("approved" or "rejected"))
            throw new ArgumentException("Review status must be approved or rejected.");
        var comment = request.Comment?.Trim();
        if (status == "rejected" && string.IsNullOrWhiteSpace(comment))
            throw new ArgumentException("Provide a reason when rejecting a document.");
        if (comment?.Length > 1000)
            throw new ArgumentException("Review comment must be 1000 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string reviewSql = """
            UPDATE livegen.employee_documents
            SET status = @status,
                review_comment = @comment,
                reviewed_by = @actor,
                reviewed_at = CURRENT_TIMESTAMP
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_current = TRUE
              AND is_deleted = FALSE
            RETURNING document_group_id, version, employee_email, category_id, title,
                      original_file_name, content_type, file_size, uploaded_by, uploaded_at,
                      expiration_type, effective_at, expires_at;
            """;
        Guid groupId;
        int version;
        string employeeEmail;
        Guid categoryId;
        string title;
        string originalName;
        string contentType;
        long fileSize;
        string uploadedBy;
        DateTimeOffset uploadedAt;
        string expirationType;
        DateTimeOffset? effectiveAt;
        DateTimeOffset? expiresAt;
        await using (var command = new NpgsqlCommand(reviewSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@status", status);
            command.Parameters.AddWithValue("@comment", (object?)comment ?? DBNull.Value);
            command.Parameters.AddWithValue("@actor", caller.Email);
            command.Parameters.AddWithValue("@id", documentId);
            command.Parameters.AddWithValue("@schema", caller.Schema);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new KeyNotFoundException("Current document was not found.");
            groupId = reader.GetGuid(0);
            version = reader.GetInt32(1);
            employeeEmail = reader.GetString(2);
            categoryId = reader.GetGuid(3);
            title = reader.GetString(4);
            originalName = reader.GetString(5);
            contentType = reader.GetString(6);
            fileSize = reader.GetInt64(7);
            uploadedBy = reader.GetString(8);
            uploadedAt = reader.GetFieldValue<DateTimeOffset>(9);
            expirationType = reader.GetString(10);
            effectiveAt = reader.IsDBNull(11) ? null : reader.GetFieldValue<DateTimeOffset>(11);
            expiresAt = reader.IsDBNull(12) ? null : reader.GetFieldValue<DateTimeOffset>(12);
        }

        var category = await GetCategoryAsync(connection, caller, categoryId, cancellationToken, transaction);
        await AddEventAsync(connection, transaction, caller, documentId, employeeEmail,
            status, comment ?? $"Document {status}.", cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new EmployeeDocumentResponse(
            documentId, groupId, version, employeeEmail, categoryId, category.Name, title, originalName,
            contentType, fileSize, status, comment, caller.Email, DateTimeOffset.UtcNow, uploadedBy,
            uploadedAt, expirationType, effectiveAt, expiresAt, true);
    }

    public async Task DeleteAsync(Guid documentId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        const string findSql = """
            SELECT employee_email
            FROM livegen.employee_documents
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_current = TRUE
              AND is_deleted = FALSE
            FOR UPDATE;
            """;
        string employeeEmail;
        await using (var command = new NpgsqlCommand(findSql, connection, transaction))
        {
            command.Parameters.AddWithValue("@id", documentId);
            command.Parameters.AddWithValue("@schema", caller.Schema);
            var result = await command.ExecuteScalarAsync(cancellationToken);
            employeeEmail = result?.ToString() ?? string.Empty;
        }

        if (string.IsNullOrWhiteSpace(employeeEmail))
            throw new KeyNotFoundException("Current document was not found.");
        await ResolveEmployeeAsync(connection, caller, employeeEmail, cancellationToken, transaction);
        const string deleteSql = """
            UPDATE livegen.employee_documents
            SET is_deleted = TRUE
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND is_current = TRUE
              AND is_deleted = FALSE;
            """;
        await using (var deleteCommand = new NpgsqlCommand(deleteSql, connection, transaction))
        {
            deleteCommand.Parameters.AddWithValue("@id", documentId);
            deleteCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await deleteCommand.ExecuteNonQueryAsync(cancellationToken);
        }
        await AddEventAsync(connection, transaction, caller, documentId, employeeEmail,
            "deleted", "Document marked as deleted.", cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task EnsureTablesAsync(CancellationToken cancellationToken)
    {
        if (_tablesInitialized)
            return;

        await InitializationLock.WaitAsync(cancellationToken);
        try
        {
            if (_tablesInitialized)
                return;

            const string sql = """
                CREATE TABLE IF NOT EXISTS livegen.employee_document_categories
                (
                    record_id UUID PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    name TEXT NOT NULL,
                    is_required BOOLEAN NOT NULL DEFAULT FALSE,
                    requires_expiry BOOLEAN NOT NULL DEFAULT FALSE,
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    created_by TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ux_employee_document_categories_scope_name
                    ON livegen.employee_document_categories (user_schema_name, LOWER(name));

                CREATE TABLE IF NOT EXISTS livegen.employee_document_category_seed_state
                (
                    user_schema_name TEXT PRIMARY KEY,
                    seeded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS livegen.employee_documents
                (
                    record_id UUID PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    document_group_id UUID NOT NULL,
                    version INTEGER NOT NULL,
                    employee_email TEXT NOT NULL,
                    category_id UUID NOT NULL,
                    title TEXT NOT NULL,
                    original_file_name TEXT NOT NULL,
                    storage_file_name TEXT NOT NULL,
                    content_type TEXT NOT NULL,
                    file_size BIGINT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected')),
                    review_comment TEXT,
                    reviewed_by TEXT,
                    reviewed_at TIMESTAMPTZ,
                    uploaded_by TEXT NOT NULL,
                    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    expiration_type TEXT NOT NULL DEFAULT 'no_expiration_date',
                    effective_at TIMESTAMPTZ,
                    expires_at TIMESTAMPTZ,
                    is_current BOOLEAN NOT NULL DEFAULT TRUE,
                    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
                    CONSTRAINT uq_employee_document_version UNIQUE
                        (user_schema_name, document_group_id, version)
                );
                ALTER TABLE livegen.employee_documents
                    ADD COLUMN IF NOT EXISTS expiration_type TEXT NOT NULL DEFAULT 'no_expiration_date';
                ALTER TABLE livegen.employee_documents
                    ADD COLUMN IF NOT EXISTS effective_at TIMESTAMPTZ;
                UPDATE livegen.employee_documents
                SET expiration_type = 'manual_expiration_date'
                WHERE expiration_type = 'no_expiration_date' AND expires_at IS NOT NULL;
                CREATE INDEX IF NOT EXISTS ix_employee_documents_employee
                    ON livegen.employee_documents (user_schema_name, LOWER(employee_email), uploaded_at DESC)
                    WHERE is_deleted = FALSE;
                CREATE INDEX IF NOT EXISTS ix_employee_documents_expiry
                    ON livegen.employee_documents (user_schema_name, expires_at)
                    WHERE is_deleted = FALSE AND is_current = TRUE;

                CREATE TABLE IF NOT EXISTS livegen.employee_document_events
                (
                    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    document_id UUID,
                    employee_email TEXT,
                    actor_email TEXT NOT NULL,
                    action TEXT NOT NULL,
                    details TEXT NOT NULL,
                    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS ix_employee_document_events_scope_date
                    ON livegen.employee_document_events (user_schema_name, occurred_at DESC);
                """;
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var command = new NpgsqlCommand(sql, connection);
            await command.ExecuteNonQueryAsync(cancellationToken);
            _tablesInitialized = true;
        }
        finally
        {
            InitializationLock.Release();
        }
    }

    private static async Task SeedDefaultCategoriesAsync(
        NpgsqlConnection connection,
        CallerContext caller,
        CancellationToken cancellationToken)
    {
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        const string lockSql = """
            SELECT pg_advisory_xact_lock(
                hashtext('employee_document_category_seed'),
                hashtext(@schema));
            """;
        await using (var lockCommand = new NpgsqlCommand(lockSql, connection, transaction))
        {
            lockCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await lockCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        const string initializedSql = """
            SELECT EXISTS (
                SELECT 1
                FROM livegen.employee_document_category_seed_state
                WHERE user_schema_name = @schema
            );
            """;
        await using (var initializedCommand = new NpgsqlCommand(initializedSql, connection, transaction))
        {
            initializedCommand.Parameters.AddWithValue("@schema", caller.Schema);
            if (Convert.ToBoolean(await initializedCommand.ExecuteScalarAsync(cancellationToken)))
            {
                await transaction.CommitAsync(cancellationToken);
                return;
            }
        }

        const string hasCategoriesSql = """
            SELECT EXISTS (
                SELECT 1
                FROM livegen.employee_document_categories
                WHERE user_schema_name = @schema
            );
            """;
        bool hasCategories;
        await using (var hasCategoriesCommand = new NpgsqlCommand(hasCategoriesSql, connection, transaction))
        {
            hasCategoriesCommand.Parameters.AddWithValue("@schema", caller.Schema);
            hasCategories = Convert.ToBoolean(await hasCategoriesCommand.ExecuteScalarAsync(cancellationToken));
        }

        if (!hasCategories)
        {
            const string seedSql = """
                INSERT INTO livegen.employee_document_categories
                    (record_id, user_schema_name, name, is_required, requires_expiry, created_by)
                VALUES
                    (@id, @schema, @name, FALSE, FALSE, @actor)
                ON CONFLICT DO NOTHING;
                """;
            foreach (var name in DefaultCategories)
            {
                await using var seedCommand = new NpgsqlCommand(seedSql, connection, transaction);
                seedCommand.Parameters.AddWithValue("@id", Guid.NewGuid());
                seedCommand.Parameters.AddWithValue("@schema", caller.Schema);
                seedCommand.Parameters.AddWithValue("@name", name);
                seedCommand.Parameters.AddWithValue("@actor", caller.Email);
                await seedCommand.ExecuteNonQueryAsync(cancellationToken);
            }
        }

        const string markInitializedSql = """
            INSERT INTO livegen.employee_document_category_seed_state (user_schema_name)
            VALUES (@schema)
            ON CONFLICT (user_schema_name) DO NOTHING;
            """;
        await using (var markInitializedCommand = new NpgsqlCommand(markInitializedSql, connection, transaction))
        {
            markInitializedCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await markInitializedCommand.ExecuteNonQueryAsync(cancellationToken);
        }
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<CallerContext> GetCallerAsync(
        NpgsqlConnection connection,
        CancellationToken cancellationToken)
    {
        var tokenEmail = _tokenService.GetUserEmail()?.Trim();
        var schema = _tokenService.GetUserSchemaName()?.Trim();
        if (string.IsNullOrWhiteSpace(tokenEmail) || string.IsNullOrWhiteSpace(schema))
            throw new UnauthorizedAccessException("Authenticated employee identity is unavailable.");

        const string sql = """
            SELECT ur.email, COALESCE(r.name, '')
            FROM livegen.user_registration ur
            LEFT JOIN livegen.roles r
              ON r.record_id = ur.role_id
             AND r.user_schema_name = ur.user_schema_name
             AND r.is_delete = FALSE
            WHERE ur.user_schema_name = @schema
              AND LOWER(TRIM(ur.email)) = LOWER(TRIM(@email))
              AND ur.is_active = TRUE
              AND ur.is_delete = FALSE
            ORDER BY ur.id DESC
            LIMIT 1;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", schema);
        command.Parameters.AddWithValue("@email", tokenEmail);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new UnauthorizedAccessException("Active employee account was not found.");

        var email = reader.GetString(0);
        var role = reader.GetString(1);
        var canManage = role.Equals("Admin", StringComparison.OrdinalIgnoreCase)
            || role.Equals("HR", StringComparison.OrdinalIgnoreCase)
            || role.Equals("Human Resources", StringComparison.OrdinalIgnoreCase);
        return new CallerContext(email, schema, canManage);
    }

    private static void EnsureCanManage(CallerContext caller)
    {
        if (!caller.CanManage)
            throw new UnauthorizedAccessException("Only tenant administrators or HR users can manage document categories and reviews.");
    }

    private static async Task<string> ResolveEmployeeAsync(
        NpgsqlConnection connection,
        CallerContext caller,
        string employeeEmail,
        CancellationToken cancellationToken,
        NpgsqlTransaction? transaction = null)
    {
        if (string.IsNullOrWhiteSpace(employeeEmail))
            throw new ArgumentException("Employee email is required.");

        const string sql = """
            SELECT email
            FROM livegen.user_registration
            WHERE user_schema_name = @schema
              AND LOWER(TRIM(email)) = LOWER(TRIM(@employeeEmail))
              AND is_active = TRUE
              AND is_delete = FALSE
              AND (
                    @canManage
                    OR LOWER(TRIM(email)) = LOWER(TRIM(@callerEmail))
                    OR LOWER(TRIM(COALESCE(created_by, ''))) = LOWER(TRIM(@callerEmail))
                  )
            ORDER BY id DESC
            LIMIT 1;
            """;
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@employeeEmail", employeeEmail.Trim());
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@callerEmail", caller.Email);
        var result = await command.ExecuteScalarAsync(cancellationToken);
        return result?.ToString()
            ?? throw new UnauthorizedAccessException("You do not have access to this employee's documents.");
    }

    private static async Task<EmployeeDocumentCategoryResponse> GetCategoryAsync(
        NpgsqlConnection connection,
        CallerContext caller,
        Guid categoryId,
        CancellationToken cancellationToken,
        NpgsqlTransaction? transaction = null)
    {
        const string sql = """
            SELECT record_id, name, is_required, requires_expiry
            FROM livegen.employee_document_categories
            WHERE record_id = @id AND user_schema_name = @schema AND is_active = TRUE;
            """;
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        command.Parameters.AddWithValue("@id", categoryId);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new KeyNotFoundException("Document category was not found.");
        return new EmployeeDocumentCategoryResponse(
            reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2), reader.GetBoolean(3));
    }

    private static async Task AddEventAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction? transaction,
        CallerContext caller,
        Guid? documentId,
        string? employeeEmail,
        string action,
        string details,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO livegen.employee_document_events
                (user_schema_name, document_id, employee_email, actor_email, action, details)
            VALUES (@schema, @documentId, @employeeEmail, @actor, @action, @details);
            """;
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@documentId", (object?)documentId ?? DBNull.Value);
        command.Parameters.AddWithValue("@employeeEmail", (object?)employeeEmail ?? DBNull.Value);
        command.Parameters.AddWithValue("@actor", caller.Email);
        command.Parameters.AddWithValue("@action", action);
        command.Parameters.AddWithValue("@details", details);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private static EmployeeDocumentResponse ReadDocument(NpgsqlDataReader reader)
    {
        return new EmployeeDocumentResponse(
            reader.GetGuid(0),
            reader.GetGuid(1),
            reader.GetInt32(2),
            reader.GetString(3),
            reader.GetGuid(4),
            reader.GetString(5),
            reader.GetString(6),
            reader.GetString(7),
            reader.GetString(8),
            reader.GetInt64(9),
            reader.GetString(10),
            reader.IsDBNull(11) ? null : reader.GetString(11),
            reader.IsDBNull(12) ? null : reader.GetString(12),
            reader.IsDBNull(13) ? null : reader.GetFieldValue<DateTimeOffset>(13),
            reader.GetString(14),
            reader.GetFieldValue<DateTimeOffset>(15),
            reader.GetString(16),
            reader.IsDBNull(17) ? null : reader.GetFieldValue<DateTimeOffset>(17),
            reader.IsDBNull(18) ? null : reader.GetFieldValue<DateTimeOffset>(18),
            reader.GetBoolean(19));
    }

    private string GetStorageRoot()
    {
        var configuredPath = _configuration["EmployeeDocuments:StoragePath"];
        var uploadRoot = _appSettings.GetFileUploadPath();
        var path = !string.IsNullOrWhiteSpace(configuredPath)
            ? configuredPath
            : !string.IsNullOrWhiteSpace(uploadRoot)
                ? Path.Combine(uploadRoot, "employee-documents")
                : Path.Combine(_environment.ContentRootPath, "App_Data", "employee-documents");
        if (string.IsNullOrWhiteSpace(path))
            path = Path.Combine(_environment.ContentRootPath, "App_Data", "employee-documents");
        return Path.IsPathRooted(path) ? path : Path.Combine(_environment.ContentRootPath, path);
    }

    private static string GetSchemaDirectory(string schema)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(schema));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private sealed record CallerContext(string Email, string Schema, bool CanManage);
}
