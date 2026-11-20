using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using NpgsqlTypes;

namespace LiveGenFormEngineServer.Services;

public interface ILeaveManagementService
{
    Task<LeaveDirectoryResponse> GetDirectoryAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveTypeResponse>> GetLeaveTypesAsync(CancellationToken cancellationToken);
    Task<LeaveTypeResponse> GetLeaveTypeAsync(Guid leaveTypeId, CancellationToken cancellationToken);
    Task<LeaveTypeResponse> SaveLeaveTypeAsync(Guid? leaveTypeId, SaveLeaveTypeRequest request, CancellationToken cancellationToken);
    Task DeleteLeaveTypeAsync(Guid leaveTypeId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveBalanceResponse>> GetBalancesAsync(int year, CancellationToken cancellationToken);
    Task SetBalanceAsync(SetLeaveBalanceRequest request, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveRequestResponse>> GetRequestsAsync(
        string? status, DateOnly? fromDate, DateOnly? toDate, CancellationToken cancellationToken);
    Task<LeaveRequestResponse> GetRequestAsync(Guid requestId, CancellationToken cancellationToken);
    Task<LeaveRequestResponse> CreateRequestAsync(CreateLeaveRequest request, CancellationToken cancellationToken);
    Task<LeaveRequestResponse> ReviewRequestAsync(Guid requestId, ReviewLeaveRequest request, CancellationToken cancellationToken);
    Task CancelRequestAsync(Guid requestId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveReportRowResponse>> GetReportAsync(
        DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken);
}

public sealed class LeaveManagementService : ILeaveManagementService
{
    private static readonly SemaphoreSlim InitializationLock = new(1, 1);
    private static bool _tablesInitialized;

    private readonly string _connectionString;
    private readonly IHeaderTokenValidationService _tokenService;

    public LeaveManagementService(
        SqlConnectionService connectionService,
        IHeaderTokenValidationService tokenService)
    {
        _connectionString = connectionService.GetConnectionString();
        _tokenService = tokenService;
    }

    public async Task<LeaveDirectoryResponse> GetDirectoryAsync(CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            SELECT email, COALESCE(first_name, ''), COALESCE(last_name, '')
            FROM livegen.user_registration
            WHERE user_schema_name = @schema
              AND is_active = TRUE
              AND is_delete = FALSE
              AND (@canManage OR LOWER(TRIM(email)) = LOWER(TRIM(@email)))
            ORDER BY LOWER(first_name), LOWER(last_name), LOWER(email);
            """;
        var employees = new List<LeaveEmployeeResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@email", caller.Email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            employees.Add(new LeaveEmployeeResponse(reader.GetString(0), reader.GetString(1), reader.GetString(2)));

        return new LeaveDirectoryResponse(caller.CanManage, employees);
    }

    public async Task<IReadOnlyList<LeaveTypeResponse>> GetLeaveTypesAsync(CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        const string sql = """
            SELECT record_id, name, is_active
            FROM livegen.leave_types
            WHERE user_schema_name = @schema AND (@canManage OR is_active = TRUE)
            ORDER BY LOWER(name);
            """;
        var types = new List<LeaveTypeResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            types.Add(new LeaveTypeResponse(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2)));
        return types;
    }

    public async Task<LeaveTypeResponse> GetLeaveTypeAsync(Guid leaveTypeId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        const string sql = """
            SELECT record_id, name, is_active
            FROM livegen.leave_types
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND (@canManage OR is_active = TRUE);
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@id", leaveTypeId);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new KeyNotFoundException("Leave type was not found.");
        return new LeaveTypeResponse(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2));
    }

    public async Task<LeaveTypeResponse> SaveLeaveTypeAsync(
        Guid? leaveTypeId,
        SaveLeaveTypeRequest request,
        CancellationToken cancellationToken)
    {
        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
            throw new ArgumentException("Leave type name is required and must be 100 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);

        try
        {
            var sql = leaveTypeId.HasValue
                ? """
                  UPDATE livegen.leave_types
                  SET name = @name, is_active = @active, updated_at = CURRENT_TIMESTAMP
                  WHERE record_id = @id AND user_schema_name = @schema
                  RETURNING record_id, name, is_active;
                  """
                : """
                  INSERT INTO livegen.leave_types
                      (record_id, user_schema_name, name, is_active, created_by)
                  VALUES (@id, @schema, @name, @active, @actor)
                  RETURNING record_id, name, is_active;
                  """;
            await using var command = new NpgsqlCommand(sql, connection);
            command.Parameters.AddWithValue("@id", leaveTypeId ?? Guid.NewGuid());
            command.Parameters.AddWithValue("@schema", caller.Schema);
            command.Parameters.AddWithValue("@name", name);
            command.Parameters.AddWithValue("@active", request.IsActive);
            if (!leaveTypeId.HasValue)
                command.Parameters.AddWithValue("@actor", caller.Email);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new KeyNotFoundException("Leave type was not found.");
            return new LeaveTypeResponse(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2));
        }
        catch (PostgresException exception) when (exception.SqlState == "23505")
        {
            throw new InvalidOperationException("A leave type with this name already exists.");
        }
    }

    public async Task DeleteLeaveTypeAsync(Guid leaveTypeId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);

        try
        {
            await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
            const string lockSql = """
                SELECT record_id
                FROM livegen.leave_types
                WHERE record_id = @id AND user_schema_name = @schema
                FOR UPDATE;
                """;
            await using (var lockCommand = new NpgsqlCommand(lockSql, connection, transaction))
            {
                lockCommand.Parameters.AddWithValue("@id", leaveTypeId);
                lockCommand.Parameters.AddWithValue("@schema", caller.Schema);
                if (await lockCommand.ExecuteScalarAsync(cancellationToken) is null)
                    throw new KeyNotFoundException("Leave type was not found.");
            }

            const string referencesSql = """
                SELECT EXISTS (
                    SELECT 1 FROM livegen.leave_balances
                    WHERE user_schema_name = @schema AND leave_type_id = @id
                ) OR EXISTS (
                    SELECT 1 FROM livegen.leave_requests
                    WHERE user_schema_name = @schema AND leave_type_id = @id
                );
                """;
            await using (var referencesCommand = new NpgsqlCommand(referencesSql, connection, transaction))
            {
                referencesCommand.Parameters.AddWithValue("@schema", caller.Schema);
                referencesCommand.Parameters.AddWithValue("@id", leaveTypeId);
                if (Convert.ToBoolean(await referencesCommand.ExecuteScalarAsync(cancellationToken)))
                    throw new InvalidOperationException("This leave type is used by balances or requests. Deactivate it instead.");
            }

            const string deleteSql = """
                DELETE FROM livegen.leave_types
                WHERE record_id = @id AND user_schema_name = @schema;
                """;
            await using (var deleteCommand = new NpgsqlCommand(deleteSql, connection, transaction))
            {
                deleteCommand.Parameters.AddWithValue("@id", leaveTypeId);
                deleteCommand.Parameters.AddWithValue("@schema", caller.Schema);
                if (await deleteCommand.ExecuteNonQueryAsync(cancellationToken) != 1)
                    throw new KeyNotFoundException("Leave type was not found.");
            }
            await transaction.CommitAsync(cancellationToken);
        }
        catch (PostgresException exception) when (exception.SqlState == "23503")
        {
            throw new InvalidOperationException("This leave type is used by balances or requests. Deactivate it instead.");
        }
    }

    public async Task<IReadOnlyList<LeaveBalanceResponse>> GetBalancesAsync(int year, CancellationToken cancellationToken)
    {
        ValidateYear(year);
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            SELECT b.employee_email,
                   CONCAT_WS(' ', NULLIF(ur.first_name, ''), NULLIF(ur.last_name, '')),
                   b.leave_type_id,
                   lt.name,
                   b.leave_year,
                   b.granted_days,
                   COALESCE(usage.used_days, 0)::integer,
                   b.granted_days - COALESCE(usage.used_days, 0)::integer
            FROM livegen.leave_balances b
            JOIN livegen.leave_types lt
              ON lt.record_id = b.leave_type_id
             AND lt.user_schema_name = b.user_schema_name
            JOIN livegen.user_registration ur
              ON ur.user_schema_name = b.user_schema_name
             AND LOWER(TRIM(ur.email)) = LOWER(TRIM(b.employee_email))
             AND ur.is_delete = FALSE
            LEFT JOIN LATERAL
            (
                SELECT SUM(
                    LEAST(r.end_date, make_date(b.leave_year + 1, 1, 1) - 1)
                    - GREATEST(r.start_date, make_date(b.leave_year, 1, 1)) + 1
                ) AS used_days
                FROM livegen.leave_requests r
                WHERE r.user_schema_name = b.user_schema_name
                  AND LOWER(TRIM(r.employee_email)) = LOWER(TRIM(b.employee_email))
                  AND r.leave_type_id = b.leave_type_id
                  AND r.status = 'approved'
                  AND r.start_date <= make_date(b.leave_year + 1, 1, 1) - 1
                  AND r.end_date >= make_date(b.leave_year, 1, 1)
            ) usage ON TRUE
            WHERE b.user_schema_name = @schema
              AND b.leave_year = @year
              AND (@canManage OR LOWER(TRIM(b.employee_email)) = LOWER(TRIM(@email)))
            ORDER BY LOWER(ur.first_name), LOWER(ur.last_name), LOWER(lt.name);
            """;
        var balances = new List<LeaveBalanceResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@year", year);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@email", caller.Email);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var usedDays = reader.GetInt32(6);
            balances.Add(new LeaveBalanceResponse(
                reader.GetString(0), reader.GetString(1), reader.GetGuid(2), reader.GetString(3),
                reader.GetInt32(4), reader.GetInt32(5), usedDays, reader.GetInt32(7)));
        }
        return balances;
    }

    public async Task SetBalanceAsync(SetLeaveBalanceRequest request, CancellationToken cancellationToken)
    {
        if (request.GrantedDays < 0 || request.GrantedDays > 3660)
            throw new ArgumentException("Granted days must be between 0 and 3660.");
        ValidateYear(request.Year);

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);
        var employeeEmail = await ResolveEmployeeAsync(connection, caller, request.EmployeeEmail, cancellationToken);
        await EnsureLeaveTypeAsync(connection, caller, request.LeaveTypeId, cancellationToken, activeOnly: true);

        const string sql = """
            INSERT INTO livegen.leave_balances
                (record_id, user_schema_name, employee_email, leave_type_id, leave_year, granted_days, updated_by)
            VALUES (@id, @schema, @email, @typeId, @year, @days, @actor)
            ON CONFLICT (user_schema_name, employee_email, leave_type_id, leave_year)
            DO UPDATE SET granted_days = EXCLUDED.granted_days,
                          updated_by = EXCLUDED.updated_by,
                          updated_at = CURRENT_TIMESTAMP;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@id", Guid.NewGuid());
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@email", employeeEmail);
        command.Parameters.AddWithValue("@typeId", request.LeaveTypeId);
        command.Parameters.AddWithValue("@year", request.Year);
        command.Parameters.AddWithValue("@days", request.GrantedDays);
        command.Parameters.AddWithValue("@actor", caller.Email);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<LeaveRequestResponse>> GetRequestsAsync(
        string? status,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken cancellationToken)
    {
        if (fromDate.HasValue && toDate.HasValue && toDate.Value < fromDate.Value)
            throw new ArgumentException("The end date must be on or after the start date.");
        var normalizedStatus = string.IsNullOrWhiteSpace(status) ? null : status.Trim().ToLowerInvariant();
        if (normalizedStatus is not null && normalizedStatus is not ("pending" or "approved" or "rejected" or "cancelled"))
            throw new ArgumentException("Choose a valid leave request status.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        const string sql = """
            SELECT r.record_id, r.employee_email,
                   CONCAT_WS(' ', NULLIF(ur.first_name, ''), NULLIF(ur.last_name, '')),
                   r.leave_type_id, lt.name, r.start_date, r.end_date, r.requested_days,
                   r.reason, r.status, r.review_comment, r.reviewed_by, r.reviewed_at, r.created_at
            FROM livegen.leave_requests r
            JOIN livegen.leave_types lt
              ON lt.record_id = r.leave_type_id AND lt.user_schema_name = r.user_schema_name
            LEFT JOIN livegen.user_registration ur
              ON ur.user_schema_name = r.user_schema_name
             AND LOWER(TRIM(ur.email)) = LOWER(TRIM(r.employee_email))
            WHERE r.user_schema_name = @schema
              AND (@canManage OR LOWER(TRIM(r.employee_email)) = LOWER(TRIM(@email)))
              AND (@status::text IS NULL OR r.status = @status)
              AND (@fromDate::date IS NULL OR r.end_date >= @fromDate)
              AND (@toDate::date IS NULL OR r.start_date <= @toDate)
            ORDER BY r.start_date DESC, r.created_at DESC;
            """;
        var requests = new List<LeaveRequestResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@email", caller.Email);
        command.Parameters.AddWithValue("@status", (object?)normalizedStatus ?? DBNull.Value);
        command.Parameters.Add(new NpgsqlParameter("@fromDate", NpgsqlDbType.Date)
        {
            Value = (object?)fromDate ?? DBNull.Value
        });
        command.Parameters.Add(new NpgsqlParameter("@toDate", NpgsqlDbType.Date)
        {
            Value = (object?)toDate ?? DBNull.Value
        });
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            requests.Add(ReadRequest(reader));
        return requests;
    }

    public async Task<LeaveRequestResponse> GetRequestAsync(Guid requestId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        var request = await GetRequestByIdAsync(connection, caller.Schema, requestId, cancellationToken);
        if (!caller.CanManage && !request.EmployeeEmail.Equals(caller.Email, StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("You do not have access to this leave request.");
        return request;
    }

    public async Task<LeaveRequestResponse> CreateRequestAsync(
        CreateLeaveRequest request,
        CancellationToken cancellationToken)
    {
        if (request.EndDate < request.StartDate)
            throw new ArgumentException("The end date must be on or after the start date.");
        if (request.StartDate.Year < 1900 || request.EndDate.Year > 9998)
            throw new ArgumentException("Leave dates must be between years 1900 and 9998.");
        var requestedDays = request.EndDate.DayNumber - request.StartDate.DayNumber + 1;
        if (requestedDays <= 0)
            throw new ArgumentException("The requested leave period is invalid.");
        var reason = request.Reason?.Trim();
        if (reason?.Length > 1000)
            throw new ArgumentException("The reason must be 1000 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        await EnsureLeaveTypeAsync(connection, caller, request.LeaveTypeId, cancellationToken, activeOnly: true);

        const string insertSql = """
            INSERT INTO livegen.leave_requests
                (record_id, user_schema_name, employee_email, leave_type_id, start_date, end_date,
                 requested_days, reason)
            VALUES (@id, @schema, @email, @typeId, @startDate, @endDate, @days, @reason);
            """;
        var requestId = Guid.NewGuid();
        await using (var command = new NpgsqlCommand(insertSql, connection))
        {
            command.Parameters.AddWithValue("@id", requestId);
            command.Parameters.AddWithValue("@schema", caller.Schema);
            command.Parameters.AddWithValue("@email", caller.Email);
            command.Parameters.AddWithValue("@typeId", request.LeaveTypeId);
            command.Parameters.Add(new NpgsqlParameter("@startDate", NpgsqlDbType.Date) { Value = request.StartDate });
            command.Parameters.Add(new NpgsqlParameter("@endDate", NpgsqlDbType.Date) { Value = request.EndDate });
            command.Parameters.AddWithValue("@days", requestedDays);
            command.Parameters.AddWithValue("@reason", (object?)reason ?? DBNull.Value);
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
        return await GetRequestByIdAsync(connection, caller.Schema, requestId, cancellationToken);
    }

    public async Task<LeaveRequestResponse> ReviewRequestAsync(
        Guid requestId,
        ReviewLeaveRequest request,
        CancellationToken cancellationToken)
    {
        var status = request.Status?.Trim().ToLowerInvariant();
        if (status is not ("approved" or "rejected"))
            throw new ArgumentException("Review status must be approved or rejected.");
        var comment = request.Comment?.Trim();
        if (status == "rejected" && string.IsNullOrWhiteSpace(comment))
            throw new ArgumentException("Provide a reason when rejecting a leave request.");
        if (comment?.Length > 1000)
            throw new ArgumentException("Review comments must be 1000 characters or fewer.");

        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string findSql = """
            SELECT employee_email, leave_type_id, start_date, end_date
            FROM livegen.leave_requests
            WHERE record_id = @id AND user_schema_name = @schema AND status = 'pending'
            FOR UPDATE;
            """;
        string employeeEmail;
        Guid leaveTypeId;
        DateOnly startDate;
        DateOnly endDate;
        await using (var findCommand = new NpgsqlCommand(findSql, connection, transaction))
        {
            findCommand.Parameters.AddWithValue("@id", requestId);
            findCommand.Parameters.AddWithValue("@schema", caller.Schema);
            await using var reader = await findCommand.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new KeyNotFoundException("Pending leave request was not found.");
            employeeEmail = reader.GetString(0);
            leaveTypeId = reader.GetGuid(1);
            startDate = reader.GetFieldValue<DateOnly>(2);
            endDate = reader.GetFieldValue<DateOnly>(3);
        }

        if (status == "approved")
            await EnsureSufficientBalanceAsync(
                connection, transaction, caller.Schema, employeeEmail, leaveTypeId,
                startDate, endDate, cancellationToken);

        const string updateSql = """
            UPDATE livegen.leave_requests
            SET status = @status,
                review_comment = @comment,
                reviewed_by = @actor,
                reviewed_at = CURRENT_TIMESTAMP
            WHERE record_id = @id AND user_schema_name = @schema AND status = 'pending';
            """;
        await using (var updateCommand = new NpgsqlCommand(updateSql, connection, transaction))
        {
            updateCommand.Parameters.AddWithValue("@status", status);
            updateCommand.Parameters.AddWithValue("@comment", (object?)comment ?? DBNull.Value);
            updateCommand.Parameters.AddWithValue("@actor", caller.Email);
            updateCommand.Parameters.AddWithValue("@id", requestId);
            updateCommand.Parameters.AddWithValue("@schema", caller.Schema);
            if (await updateCommand.ExecuteNonQueryAsync(cancellationToken) != 1)
                throw new InvalidOperationException("The leave request changed while it was being reviewed.");
        }

        var result = await GetRequestByIdAsync(connection, caller.Schema, requestId, cancellationToken, transaction);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task CancelRequestAsync(Guid requestId, CancellationToken cancellationToken)
    {
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);

        const string sql = """
            UPDATE livegen.leave_requests
            SET status = 'cancelled'
            WHERE record_id = @id
              AND user_schema_name = @schema
              AND status = 'pending'
              AND (@canManage OR LOWER(TRIM(employee_email)) = LOWER(TRIM(@email)));
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@id", requestId);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@canManage", caller.CanManage);
        command.Parameters.AddWithValue("@email", caller.Email);
        if (await command.ExecuteNonQueryAsync(cancellationToken) != 1)
            throw new KeyNotFoundException("Pending leave request was not found or cannot be cancelled.");
    }

    public async Task<IReadOnlyList<LeaveReportRowResponse>> GetReportAsync(
        DateOnly fromDate,
        DateOnly toDate,
        CancellationToken cancellationToken)
    {
        if (toDate < fromDate)
            throw new ArgumentException("The report end date must be on or after its start date.");
        if (fromDate.Year < 1900 || toDate.Year > 9998)
            throw new ArgumentException("Report dates must be between years 1900 and 9998.");
        await EnsureTablesAsync(cancellationToken);
        await using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        var caller = await GetCallerAsync(connection, cancellationToken);
        EnsureCanManage(caller);

        const string sql = """
            SELECT r.employee_email,
                   CONCAT_WS(' ', NULLIF(ur.first_name, ''), NULLIF(ur.last_name, '')),
                   lt.name,
                   r.status,
                   COUNT(*)::integer,
                   SUM(LEAST(r.end_date, @toDate) - GREATEST(r.start_date, @fromDate) + 1)::integer
            FROM livegen.leave_requests r
            JOIN livegen.leave_types lt
              ON lt.record_id = r.leave_type_id AND lt.user_schema_name = r.user_schema_name
            LEFT JOIN livegen.user_registration ur
              ON ur.user_schema_name = r.user_schema_name
             AND LOWER(TRIM(ur.email)) = LOWER(TRIM(r.employee_email))
            WHERE r.user_schema_name = @schema
              AND r.start_date <= @toDate
              AND r.end_date >= @fromDate
            GROUP BY r.employee_email, ur.first_name, ur.last_name, lt.name, r.status
            ORDER BY LOWER(r.employee_email), LOWER(lt.name), r.status;
            """;
        var rows = new List<LeaveReportRowResponse>();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.Add(new NpgsqlParameter("@fromDate", NpgsqlDbType.Date) { Value = fromDate });
        command.Parameters.Add(new NpgsqlParameter("@toDate", NpgsqlDbType.Date) { Value = toDate });
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            rows.Add(new LeaveReportRowResponse(
                reader.GetString(0), reader.GetString(1), reader.GetString(2),
                reader.GetString(3), reader.GetInt32(4), reader.GetInt32(5)));
        return rows;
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
                CREATE SCHEMA IF NOT EXISTS livegen;
                CREATE TABLE IF NOT EXISTS livegen.leave_types
                (
                    record_id UUID PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    name TEXT NOT NULL,
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    created_by TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ux_leave_types_scope_name
                    ON livegen.leave_types (user_schema_name, LOWER(name));
                CREATE TABLE IF NOT EXISTS livegen.leave_balances
                (
                    record_id UUID PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    employee_email TEXT NOT NULL,
                    leave_type_id UUID NOT NULL,
                    leave_year INTEGER NOT NULL,
                    granted_days INTEGER NOT NULL CHECK (granted_days >= 0),
                    updated_by TEXT NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT fk_leave_balances_leave_type
                        FOREIGN KEY (leave_type_id)
                        REFERENCES livegen.leave_types(record_id)
                        ON DELETE RESTRICT,
                    CONSTRAINT uq_leave_balance_employee_type_year
                        UNIQUE (user_schema_name, employee_email, leave_type_id, leave_year)
                );
                CREATE INDEX IF NOT EXISTS ix_leave_balances_scope_employee
                    ON livegen.leave_balances (user_schema_name, LOWER(employee_email), leave_year);
                CREATE TABLE IF NOT EXISTS livegen.leave_requests
                (
                    record_id UUID PRIMARY KEY,
                    user_schema_name TEXT NOT NULL,
                    employee_email TEXT NOT NULL,
                    leave_type_id UUID NOT NULL,
                    start_date DATE NOT NULL,
                    end_date DATE NOT NULL,
                    requested_days INTEGER NOT NULL CHECK (requested_days > 0),
                    reason TEXT,
                    status TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
                    review_comment TEXT,
                    reviewed_by TEXT,
                    reviewed_at TIMESTAMPTZ,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT fk_leave_requests_leave_type
                        FOREIGN KEY (leave_type_id)
                        REFERENCES livegen.leave_types(record_id)
                        ON DELETE RESTRICT,
                    CHECK (end_date >= start_date)
                );
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_constraint
                        WHERE conrelid = 'livegen.leave_balances'::regclass
                          AND conname = 'fk_leave_balances_leave_type'
                    ) THEN
                        ALTER TABLE livegen.leave_balances
                            ADD CONSTRAINT fk_leave_balances_leave_type
                            FOREIGN KEY (leave_type_id)
                            REFERENCES livegen.leave_types(record_id)
                            ON DELETE RESTRICT;
                    END IF;
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_constraint
                        WHERE conrelid = 'livegen.leave_requests'::regclass
                          AND conname = 'fk_leave_requests_leave_type'
                    ) THEN
                        ALTER TABLE livegen.leave_requests
                            ADD CONSTRAINT fk_leave_requests_leave_type
                            FOREIGN KEY (leave_type_id)
                            REFERENCES livegen.leave_types(record_id)
                            ON DELETE RESTRICT;
                    END IF;
                END $$;
                CREATE INDEX IF NOT EXISTS ix_leave_requests_scope_employee_dates
                    ON livegen.leave_requests (user_schema_name, LOWER(employee_email), start_date, end_date);
                CREATE INDEX IF NOT EXISTS ix_leave_requests_scope_status_dates
                    ON livegen.leave_requests (user_schema_name, status, start_date, end_date);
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

    private static async Task<string> ResolveEmployeeAsync(
        NpgsqlConnection connection,
        CallerContext caller,
        string employeeEmail,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(employeeEmail))
            throw new ArgumentException("Employee email is required.");
        const string sql = """
            SELECT email
            FROM livegen.user_registration
            WHERE user_schema_name = @schema
              AND LOWER(TRIM(email)) = LOWER(TRIM(@email))
              AND is_active = TRUE
              AND is_delete = FALSE
            ORDER BY id DESC
            LIMIT 1;
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@email", employeeEmail.Trim());
        var result = await command.ExecuteScalarAsync(cancellationToken);
        return result?.ToString() ?? throw new KeyNotFoundException("Active employee was not found.");
    }

    private static async Task EnsureLeaveTypeAsync(
        NpgsqlConnection connection,
        CallerContext caller,
        Guid leaveTypeId,
        CancellationToken cancellationToken,
        bool activeOnly)
    {
        const string sql = """
            SELECT EXISTS (
                SELECT 1 FROM livegen.leave_types
                WHERE record_id = @id
                  AND user_schema_name = @schema
                  AND (@activeOnly = FALSE OR is_active = TRUE)
            );
            """;
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("@id", leaveTypeId);
        command.Parameters.AddWithValue("@schema", caller.Schema);
        command.Parameters.AddWithValue("@activeOnly", activeOnly);
        if (!Convert.ToBoolean(await command.ExecuteScalarAsync(cancellationToken)))
            throw new KeyNotFoundException("Active leave type was not found.");
    }

    private static async Task EnsureSufficientBalanceAsync(
        NpgsqlConnection connection,
        NpgsqlTransaction transaction,
        string schema,
        string employeeEmail,
        Guid leaveTypeId,
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken)
    {
        foreach (var segment in GetYearSegments(startDate, endDate))
        {
            const string lockBalanceSql = """
                SELECT granted_days
                FROM livegen.leave_balances
                WHERE user_schema_name = @schema
                  AND LOWER(TRIM(employee_email)) = LOWER(TRIM(@email))
                  AND leave_type_id = @typeId
                  AND leave_year = @year
                FOR UPDATE;
                """;
            int grantedDays;
            await using (var balanceCommand = new NpgsqlCommand(lockBalanceSql, connection, transaction))
            {
                balanceCommand.Parameters.AddWithValue("@schema", schema);
                balanceCommand.Parameters.AddWithValue("@email", employeeEmail);
                balanceCommand.Parameters.AddWithValue("@typeId", leaveTypeId);
                balanceCommand.Parameters.AddWithValue("@year", segment.Year);
                var result = await balanceCommand.ExecuteScalarAsync(cancellationToken);
                if (result is null)
                    throw new InvalidOperationException($"No {segment.Year} leave balance is configured for this employee and leave type.");
                grantedDays = Convert.ToInt32(result);
            }

            var yearStart = new DateOnly(segment.Year, 1, 1);
            var yearEnd = new DateOnly(segment.Year, 12, 31);
            const string usedSql = """
                SELECT COALESCE(SUM(
                    LEAST(end_date, @yearEnd) - GREATEST(start_date, @yearStart) + 1
                ), 0)::integer
                FROM livegen.leave_requests
                WHERE user_schema_name = @schema
                  AND LOWER(TRIM(employee_email)) = LOWER(TRIM(@email))
                  AND leave_type_id = @typeId
                  AND status = 'approved'
                  AND start_date <= @yearEnd
                  AND end_date >= @yearStart;
                """;
            int usedDays;
            await using (var usedCommand = new NpgsqlCommand(usedSql, connection, transaction))
            {
                usedCommand.Parameters.AddWithValue("@schema", schema);
                usedCommand.Parameters.AddWithValue("@email", employeeEmail);
                usedCommand.Parameters.AddWithValue("@typeId", leaveTypeId);
                usedCommand.Parameters.Add(new NpgsqlParameter("@yearStart", NpgsqlDbType.Date) { Value = yearStart });
                usedCommand.Parameters.Add(new NpgsqlParameter("@yearEnd", NpgsqlDbType.Date) { Value = yearEnd });
                usedDays = Convert.ToInt32(await usedCommand.ExecuteScalarAsync(cancellationToken));
            }

            if (grantedDays - usedDays < segment.Days)
                throw new InvalidOperationException($"Insufficient leave balance for {segment.Year}.");
        }
    }

    private static IEnumerable<YearSegment> GetYearSegments(DateOnly startDate, DateOnly endDate)
    {
        var cursor = startDate;
        while (cursor <= endDate)
        {
            var yearEnd = new DateOnly(cursor.Year, 12, 31);
            var segmentEnd = endDate < yearEnd ? endDate : yearEnd;
            yield return new YearSegment(cursor.Year, segmentEnd.DayNumber - cursor.DayNumber + 1);
            if (segmentEnd == endDate)
                yield break;
            cursor = new DateOnly(cursor.Year + 1, 1, 1);
        }
    }

    private static async Task<LeaveRequestResponse> GetRequestByIdAsync(
        NpgsqlConnection connection,
        string schema,
        Guid requestId,
        CancellationToken cancellationToken,
        NpgsqlTransaction? transaction = null)
    {
        const string sql = """
            SELECT r.record_id, r.employee_email,
                   CONCAT_WS(' ', NULLIF(ur.first_name, ''), NULLIF(ur.last_name, '')),
                   r.leave_type_id, lt.name, r.start_date, r.end_date, r.requested_days,
                   r.reason, r.status, r.review_comment, r.reviewed_by, r.reviewed_at, r.created_at
            FROM livegen.leave_requests r
            JOIN livegen.leave_types lt
              ON lt.record_id = r.leave_type_id AND lt.user_schema_name = r.user_schema_name
            LEFT JOIN livegen.user_registration ur
              ON ur.user_schema_name = r.user_schema_name
             AND LOWER(TRIM(ur.email)) = LOWER(TRIM(r.employee_email))
            WHERE r.user_schema_name = @schema AND r.record_id = @id;
            """;
        await using var command = new NpgsqlCommand(sql, connection, transaction);
        command.Parameters.AddWithValue("@schema", schema);
        command.Parameters.AddWithValue("@id", requestId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new KeyNotFoundException("Leave request was not found.");
        return ReadRequest(reader);
    }

    private static LeaveRequestResponse ReadRequest(NpgsqlDataReader reader) =>
        new(
            reader.GetGuid(0),
            reader.GetString(1),
            reader.GetString(2),
            reader.GetGuid(3),
            reader.GetString(4),
            reader.GetFieldValue<DateOnly>(5),
            reader.GetFieldValue<DateOnly>(6),
            reader.GetInt32(7),
            reader.IsDBNull(8) ? null : reader.GetString(8),
            reader.GetString(9),
            reader.IsDBNull(10) ? null : reader.GetString(10),
            reader.IsDBNull(11) ? null : reader.GetString(11),
            reader.IsDBNull(12) ? null : reader.GetFieldValue<DateTimeOffset>(12),
            reader.GetFieldValue<DateTimeOffset>(13));

    private static void EnsureCanManage(CallerContext caller)
    {
        if (!caller.CanManage)
            throw new UnauthorizedAccessException("Only tenant administrators or HR users can manage leave settings and approvals.");
    }

    private static void ValidateYear(int year)
    {
        if (year < 1900 || year > 9998)
            throw new ArgumentException("Year must be between 1900 and 9998.");
    }

    private sealed record CallerContext(string Email, string Schema, bool CanManage);
    private sealed record YearSegment(int Year, int Days);
}
