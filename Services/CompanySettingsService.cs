using System.Buffers.Binary;
using System.ComponentModel.DataAnnotations;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;

namespace LiveGenFormEngineServer.Services;

public interface ICompanySettingsService
{
    Task<CompanySettingsResponse> GetAsync(CancellationToken cancellationToken);
    Task<CompanySettingsResponse> UpdateAsync(UpdateCompanySettingsRequest request, CancellationToken cancellationToken);
    Task<CompanyBrandingResponse> GetBrandingAsync(CancellationToken cancellationToken);
    Task<CompanyBrandingResponse?> GetPublicBrandingAsync(string host, CancellationToken cancellationToken);
}

/// <summary>Public organization name, optional logo and support contact details.</summary>
public sealed record CompanyBrandingResponse(
    string OrganizationName, string? LogoDataUrl, string SupportMail = "", string SupportContact = "",
    string OfficeAddress = "");

public sealed class CompanySettingsService(
    SqlConnectionService connectionService,
    IHeaderTokenValidationService tokenService,
    AppSettingUtilityService settings,
    ILogger<CompanySettingsService> logger) : ICompanySettingsService
{
    private const int MaxLogoBytes = 2 * 1024 * 1024;
    private static readonly byte[] PngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    private const string Fields = """
        c.first_name, c.last_name, c.email, c.mobile, c.organization_name,
        c.office_address, c.office_contact, c.support_mail, c.support_contact,
        c.session_time_in_minute, c.logo
        """;
    private const string IdentityCondition = """
        lower(trim(c.client_code)) = lower(trim(@tenant))
        AND c.is_active = TRUE AND c.is_delete = FALSE
        AND EXISTS (
            SELECT 1 FROM livegen.user_registration u
            WHERE lower(trim(u.email)) = lower(trim(@email))
              AND lower(trim(u.client_code)) = lower(trim(c.client_code))
              AND u.is_active = TRUE AND u.is_delete = FALSE
        )
        """;

    public async Task<CompanySettingsResponse> GetAsync(CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        var (row, _) = await ReadAsync(connection, null, ownerOnly: true, lockRow: false, cancellationToken);
        return row;
    }

    public async Task<CompanyBrandingResponse> GetBrandingAsync(CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        var (row, logo) = await ReadAsync(connection, null, ownerOnly: false, lockRow: false, cancellationToken);
        if (string.IsNullOrEmpty(logo))
            return new CompanyBrandingResponse(row.OrganizationName, null, row.SupportMail, row.SupportContact, row.OfficeAddress);

        var logoDataUrl = await ReadLogoDataUrlAsync(GetLogoRoot(), logo, cancellationToken);
        return new CompanyBrandingResponse(row.OrganizationName, logoDataUrl, row.SupportMail, row.SupportContact, row.OfficeAddress);
    }

    public async Task<CompanyBrandingResponse?> GetPublicBrandingAsync(string host, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(host))
            return null;

        await using var connection = await OpenAsync(cancellationToken);
        const string sql = """
            SELECT c.organization_name, c.logo,             c.support_mail, c.support_contact, c.office_address
            FROM livegen.client c
            WHERE c.is_active = TRUE AND c.is_delete = FALSE
              AND lower(trim(c.client_code)) = lower(trim((
                SELECT m.tenant_code FROM livegen.tenant_domain_mapping m
                WHERE lower(m.domain_name) = lower(@host)
                  AND m.is_active = TRUE AND m.is_delete = FALSE
                ORDER BY m.id DESC LIMIT 1
              )))
            LIMIT 2
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("host", host);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return null;
        var name = reader.IsDBNull(0) ? "" : reader.GetString(0);
        var logo = reader.IsDBNull(1) ? null : reader.GetString(1);
        var supportMail = reader.IsDBNull(2) ? "" : reader.GetString(2);
        var supportContact = reader.IsDBNull(3) ? "" : reader.GetString(3);
        var officeAddress = reader.IsDBNull(4) ? "" : reader.GetString(4);
        if (await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("The tenant has multiple active company records.");
        var logoDataUrl = string.IsNullOrEmpty(logo) ? null :
            await ReadLogoDataUrlAsync(GetLogoRoot(), logo, cancellationToken);
        return new CompanyBrandingResponse(name, logoDataUrl, supportMail, supportContact, officeAddress);
    }

    private async Task<string?> ReadLogoDataUrlAsync(string root, string logo, CancellationToken cancellationToken)
    {
        if (Path.GetFileName(logo) != logo)
            throw new InvalidOperationException("The stored company logo filename is invalid.");

        var navigationLogo = logo.EndsWith("-512.png", StringComparison.Ordinal)
            ? logo[..^"-512.png".Length] + "-64.png"
            : logo;
        var path = Path.Combine(root, navigationLogo);
        if (!File.Exists(path) && navigationLogo != logo)
            path = Path.Combine(root, logo);
        if (!File.Exists(path))
        {
            logger.LogWarning("Company logo {Logo} was not found in {LogoDirectory}. Upload a new logo or restore the file.", logo, root);
            return null;
        }
        if (new FileInfo(path).Length > MaxLogoBytes)
            throw new InvalidOperationException("The configured company logo exceeds the supported size.");
        var bytes = await File.ReadAllBytesAsync(path, cancellationToken);
        var mediaType = bytes.AsSpan().StartsWith(PngSignature) ? "image/png"
            : bytes.Length >= 3 && bytes[0] == 0xff && bytes[1] == 0xd8 && bytes[2] == 0xff ? "image/jpeg"
            : throw new InvalidOperationException("The configured company logo format is unsupported.");
        return $"data:{mediaType};base64,{Convert.ToBase64String(bytes)}";
    }

    public async Task<CompanySettingsResponse> UpdateAsync(UpdateCompanySettingsRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.OrganizationName) || request.SessionTimeInMinute <= 0)
            throw new ValidationException("Organization name and a positive session time are required.");
        if (!string.IsNullOrWhiteSpace(request.SupportMail) && !new EmailAddressAttribute().IsValid(request.SupportMail))
            throw new ValidationException("Enter a valid support email.");
        if ((request.ReportLogo is null) != (request.NavigationLogo is null))
            throw new ValidationException("Both report and navigation logos are required.");

        byte[]? report = null;
        byte[]? navigation = null;
        if (request.ReportLogo is not null && request.NavigationLogo is not null)
        {
            report = DecodeLogo(request.ReportLogo, 512);
            navigation = DecodeLogo(request.NavigationLogo, 64);
        }

        await using var connection = await OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        var (_, existingLogo) = await ReadAsync(connection, transaction, ownerOnly: true, lockRow: true, cancellationToken);
        var createdFiles = new List<string>();
        var committed = false;
        var commitStarted = false;
        try
        {
            var logo = existingLogo;
            if (report is not null && navigation is not null)
            {
                var root = GetLogoRoot();
                Directory.CreateDirectory(root);
                var prefix = $"company-{Guid.NewGuid():N}";
                logo = $"{prefix}-512.png";
                foreach (var (name, data) in new[] { (logo, report), ($"{prefix}-64.png", navigation) })
                {
                    var path = Path.Combine(root, name);
                    await using var file = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                    createdFiles.Add(path);
                    await file.WriteAsync(data, cancellationToken);
                }
            }

            var sql = $"""
                UPDATE livegen.client c SET
                    first_name = @first, last_name = @last, mobile = @mobile,
                    organization_name = @organization, office_address = @address,
                    office_contact = @office, support_mail = @supportMail,
                    support_contact = @supportContact, session_time_in_minute = @session,
                    logo = @logo, updated_date = CURRENT_TIMESTAMP, updated_by = @email
                WHERE {IdentityCondition} AND lower(trim(c.email)) = lower(trim(@email))
                """;
            await using var command = new NpgsqlCommand(sql, connection, transaction);
            AddIdentity(command);
            command.Parameters.AddWithValue("first", request.FirstName.Trim());
            command.Parameters.AddWithValue("last", request.LastName.Trim());
            command.Parameters.AddWithValue("mobile", request.Mobile.Trim());
            command.Parameters.AddWithValue("organization", request.OrganizationName.Trim());
            command.Parameters.AddWithValue("address", request.OfficeAddress.Trim());
            command.Parameters.AddWithValue("office", request.OfficeContact.Trim());
            command.Parameters.AddWithValue("supportMail", request.SupportMail.Trim());
            command.Parameters.AddWithValue("supportContact", request.SupportContact.Trim());
            command.Parameters.AddWithValue("session", request.SessionTimeInMinute);
            command.Parameters.AddWithValue("logo", NpgsqlTypes.NpgsqlDbType.Text, (object?)logo ?? DBNull.Value);
            if (await command.ExecuteNonQueryAsync(cancellationToken) != 1)
                throw new InvalidOperationException("The company record could not be updated uniquely.");
            var (updated, _) = await ReadAsync(connection, transaction, ownerOnly: true, lockRow: false, cancellationToken);
            commitStarted = true;
            await transaction.CommitAsync(cancellationToken);
            committed = true;
            return updated;
        }
        finally
        {
            if (!committed && !commitStarted)
            {
                foreach (var path in createdFiles)
                {
                    try { File.Delete(path); }
                    catch (IOException ex) { logger.LogWarning(ex, "Could not remove incomplete logo file {Path}", path); }
                    catch (UnauthorizedAccessException ex) { logger.LogWarning(ex, "Could not remove incomplete logo file {Path}", path); }
                }
            }
            else if (!committed && createdFiles.Count > 0)
            {
                logger.LogWarning("Company logo files were retained because the database commit outcome is unknown.");
            }
        }
    }

    private async Task<NpgsqlConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connection = new NpgsqlConnection(connectionService.GetConnectionString());
        try { await connection.OpenAsync(cancellationToken); return connection; }
        catch { await connection.DisposeAsync(); throw; }
    }

    private async Task<(CompanySettingsResponse Settings, string? Logo)> ReadAsync(
        NpgsqlConnection connection, NpgsqlTransaction? transaction, bool ownerOnly, bool lockRow,
        CancellationToken cancellationToken)
    {
        var owner = ownerOnly ? " AND lower(trim(c.email)) = lower(trim(@email))" : "";
        var rowLock = lockRow ? " FOR UPDATE OF c" : "";
        var sql = $"SELECT {Fields} FROM livegen.client c WHERE {IdentityCondition}{owner} LIMIT 2{rowLock}";
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        AddIdentity(command);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new UnauthorizedAccessException("No authorized company record was found.");
        string Value(int index) => reader.IsDBNull(index) ? "" : reader.GetValue(index).ToString() ?? "";
        var logo = Value(10);
        var result = new CompanySettingsResponse(Value(0), Value(1), Value(2), Value(3), Value(4),
            Value(5), Value(6), Value(7), Value(8),
            reader.IsDBNull(9) ? 0 : Convert.ToInt32(reader.GetValue(9)), !string.IsNullOrEmpty(logo));
        if (await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("The tenant has multiple active company records.");
        return (result, string.IsNullOrEmpty(logo) ? null : logo);
    }

    private void AddIdentity(NpgsqlCommand command)
    {
        var tenant = tokenService.GetTenantCode()?.Trim();
        var email = tokenService.GetUserEmail()?.Trim();
        if (string.IsNullOrEmpty(tenant) || string.IsNullOrEmpty(email))
            throw new UnauthorizedAccessException("Authenticated tenant and email are required.");
        command.Parameters.AddWithValue("tenant", tenant);
        command.Parameters.AddWithValue("email", email);
    }

    private string GetLogoRoot()
    {
        var root = settings.GetClientIconsPath();
        if (string.IsNullOrWhiteSpace(root))
            throw new InvalidOperationException("Client logo storage is not configured.");
        return Path.GetFullPath(root);
    }

    private static byte[] DecodeLogo(string encoded, int size)
    {
        const string prefix = "data:image/png;base64,";
        if (!encoded.StartsWith(prefix, StringComparison.Ordinal) || encoded.Length > MaxLogoBytes * 2)
            throw new ValidationException("Logo must be a PNG image under 2 MB.");
        byte[] bytes;
        try { bytes = Convert.FromBase64String(encoded[prefix.Length..]); }
        catch (FormatException) { throw new ValidationException("The logo is not valid base64."); }
        if (bytes.Length < 24 || bytes.Length > MaxLogoBytes || !bytes.AsSpan().StartsWith(PngSignature) ||
            !bytes.AsSpan(12, 4).SequenceEqual("IHDR"u8) ||
            BinaryPrimitives.ReadUInt32BigEndian(bytes.AsSpan(16, 4)) != size ||
            BinaryPrimitives.ReadUInt32BigEndian(bytes.AsSpan(20, 4)) != size)
            throw new ValidationException($"Logo must be a valid {size}x{size} PNG.");
        try { QuestPDF.Infrastructure.Image.FromBinaryData(bytes); }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException or QuestPDF.Drawing.Exceptions.DocumentComposeException)
        { throw new ValidationException("The logo image could not be decoded.", ex); }
        return bytes;
    }
}
