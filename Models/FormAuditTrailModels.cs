using System.Text.Json;

namespace LiveGenFormEngineServer.Models
{
    /// <summary>One form-record audit event returned by the audit trail API.</summary>
    public sealed record FormAuditEventResponse(
        Guid EventId,
        string FormCode,
        Guid FormRecordId,
        string Action,
        string? ActorEmail,
        string Source,
        DateTimeOffset OccurredAt,
        JsonElement? BeforeSnapshot,
        JsonElement? AfterSnapshot);

    /// <summary>A paginated collection of form-record audit events.</summary>
    public sealed record FormAuditSearchResponse(
        IReadOnlyList<FormAuditEventResponse> Items,
        long TotalCount,
        int Page,
        int PageSize);
}
