namespace LiveGenFormEngineServer.Models;

/// <summary>Employee identity used by the document-management directory.</summary>
public sealed record EmployeeDocumentEmployeeResponse(
    string Email,
    string FirstName,
    string LastName,
    string RoleName);

/// <summary>Employee directory and the caller's document-management permission.</summary>
public sealed record EmployeeDocumentDirectoryResponse(
    bool CanManageDocuments,
    IReadOnlyList<EmployeeDocumentEmployeeResponse> Employees);

/// <summary>Document type available for an employee upload.</summary>
public sealed record EmployeeDocumentCategoryResponse(
    Guid RecordId,
    string Name,
    bool IsRequired,
    bool RequiresExpiry);

/// <summary>Document metadata returned without exposing its storage path.</summary>
public sealed record EmployeeDocumentResponse(
    Guid RecordId,
    Guid DocumentGroupId,
    int Version,
    string EmployeeEmail,
    Guid CategoryId,
    string CategoryName,
    string Title,
    string FileName,
    string ContentType,
    long FileSize,
    string Status,
    string? ReviewComment,
    string? ReviewedBy,
    DateTimeOffset? ReviewedAt,
    string UploadedBy,
    DateTimeOffset UploadedAt,
    string ExpirationType,
    DateTimeOffset? EffectiveAt,
    DateTimeOffset? ExpiresAt,
    bool IsCurrent);

/// <summary>Review decision for an employee document.</summary>
public sealed record ReviewEmployeeDocumentRequest(string Status, string? Comment);

/// <summary>Updates an employee document's title and expiration metadata without replacing its file.</summary>
public sealed record UpdateEmployeeDocumentMetadataRequest(
    string Title,
    string ExpirationType,
    DateTimeOffset? EffectiveAt,
    DateTimeOffset? ExpiresAt);

/// <summary>Configuration for a tenant's employee document category.</summary>
public sealed record CreateEmployeeDocumentCategoryRequest(
    string Name,
    bool IsRequired,
    bool RequiresExpiry);

/// <summary>New name for an employee document category.</summary>
public sealed record RenameEmployeeDocumentCategoryRequest(string Name);

/// <summary>Downloaded document stream and safe response metadata.</summary>
public sealed record EmployeeDocumentDownload(
    Stream Content,
    string ContentType,
    string FileName);
