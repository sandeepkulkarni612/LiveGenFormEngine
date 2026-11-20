namespace LiveGenFormEngineServer.Models;

/// <summary>Employee identity used by leave management.</summary>
public sealed record LeaveEmployeeResponse(string Email, string FirstName, string LastName);

/// <summary>Whether the caller may manage leave configuration and approvals.</summary>
public sealed record LeaveDirectoryResponse(bool CanManage, IReadOnlyList<LeaveEmployeeResponse> Employees);

/// <summary>A leave type configured for the tenant.</summary>
public sealed record LeaveTypeResponse(Guid RecordId, string Name, bool IsActive);

/// <summary>Creates or updates a tenant leave type.</summary>
public sealed record SaveLeaveTypeRequest(string Name, bool IsActive);

/// <summary>A leave balance for one employee, leave type, and calendar year.</summary>
public sealed record LeaveBalanceResponse(
    string EmployeeEmail,
    string EmployeeName,
    Guid LeaveTypeId,
    string LeaveTypeName,
    int Year,
    int GrantedDays,
    int UsedDays,
    int AvailableDays);

/// <summary>Sets the manually granted annual leave balance for an employee.</summary>
public sealed record SetLeaveBalanceRequest(
    string EmployeeEmail,
    Guid LeaveTypeId,
    int Year,
    int GrantedDays);

/// <summary>A leave request and its current review state.</summary>
public sealed record LeaveRequestResponse(
    Guid RecordId,
    string EmployeeEmail,
    string EmployeeName,
    Guid LeaveTypeId,
    string LeaveTypeName,
    DateOnly StartDate,
    DateOnly EndDate,
    int RequestedDays,
    string? Reason,
    string Status,
    string? ReviewComment,
    string? ReviewedBy,
    DateTimeOffset? ReviewedAt,
    DateTimeOffset CreatedAt);

/// <summary>Submits a full-day leave request for the authenticated employee.</summary>
public sealed record CreateLeaveRequest(Guid LeaveTypeId, DateOnly StartDate, DateOnly EndDate, string? Reason);

/// <summary>Approves or rejects a pending leave request.</summary>
public sealed record ReviewLeaveRequest(string Status, string? Comment);

/// <summary>A leave summary grouped by employee, type, and request status.</summary>
public sealed record LeaveReportRowResponse(
    string EmployeeEmail,
    string EmployeeName,
    string LeaveTypeName,
    string Status,
    int RequestCount,
    int TotalDays);

/// <summary>A date range used to generate a leave report.</summary>
public sealed record LeaveReportRequest(DateOnly FromDate, DateOnly ToDate);
