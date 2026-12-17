namespace LiveGenFormEngineServer.Models;

/// <summary>Company information editable by its owner.</summary>
public sealed record CompanySettingsResponse(
    string FirstName, string LastName, string Email, string Mobile,
    string OrganizationName, string OfficeAddress, string OfficeContact,
    string SupportMail, string SupportContact, int SessionTimeInMinute,
    bool HasLogo);

/// <summary>Company information and optional generated PNG logos.</summary>
public sealed record UpdateCompanySettingsRequest
{
    public string FirstName { get; init; } = "";
    public string LastName { get; init; } = "";
    public string Mobile { get; init; } = "";
    public string OrganizationName { get; init; } = "";
    public string OfficeAddress { get; init; } = "";
    public string OfficeContact { get; init; } = "";
    public string SupportMail { get; init; } = "";
    public string SupportContact { get; init; } = "";
    public int SessionTimeInMinute { get; init; }
    public string? ReportLogo { get; init; }
    public string? NavigationLogo { get; init; }
}
