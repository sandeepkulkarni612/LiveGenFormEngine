using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using NpgsqlTypes;
using System.Globalization;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class CalendarEventsRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public CalendarEventsRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<Dictionary<string, object>> AddEventAsync(CalendarEventUpsertModel model)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            DateOnly eventDate = ParseEventDate(model.EventDate);
            TimeSpan? startTime = ParseOptionalTime(model.StartTime);
            TimeSpan? endTime = ParseOptionalTime(model.EndTime);
            string? recurrenceType = NormalizeRecurrenceType(model.RecurrenceType, model.IsRecurringYearly);
            bool isRecurringYearly = recurrenceType == "YEARLY";
            int? recurringMonth = recurrenceType == "YEARLY" ? ResolveRecurringMonth(model.RecurringMonth, eventDate.Month) : null;
            int? recurringDay = (recurrenceType == "YEARLY" || recurrenceType == "MONTHLY")
                ? ResolveRecurringDay(model.RecurringDay, eventDate.Day)
                : null;

            string eventTitle = string.IsNullOrWhiteSpace(model.EventTitle) ? "Untitled Event" : model.EventTitle.Trim();
            string eventColor = string.IsNullOrWhiteSpace(model.EventColor) ? "#3b82f6" : model.EventColor.Trim();

            string sql = $@"
                INSERT INTO {schemaName}.calendar_events
                    (event_title, event_description, event_location, event_email, event_mobile_number, event_date, start_time, end_time, event_color, is_all_day, is_recurring_yearly, recurrence_type, recurring_month, recurring_day, created_by, updated_by)
                VALUES
                    (@eventTitle, @eventDescription, @eventLocation, @eventEmail, @eventMobileNumber, @eventDate, @startTime, @endTime, @eventColor, @isAllDay, @isRecurringYearly, @recurrenceType, @recurringMonth, @recurringDay, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@eventTitle", eventTitle),
                new NpgsqlParameter("@eventDescription", (object?)model.EventDescription ?? DBNull.Value),
                new NpgsqlParameter("@eventLocation", (object?)model.EventLocation ?? DBNull.Value),
                new NpgsqlParameter("@eventEmail", (object?)model.EventEmail?.Trim() ?? DBNull.Value),
                new NpgsqlParameter("@eventMobileNumber", (object?)model.EventMobileNumber?.Trim() ?? DBNull.Value),
                new NpgsqlParameter("@eventDate", NpgsqlDbType.Date) { Value = eventDate },
                new NpgsqlParameter("@startTime", NpgsqlDbType.Time) { Value = (object?)startTime ?? DBNull.Value },
                new NpgsqlParameter("@endTime", NpgsqlDbType.Time) { Value = (object?)endTime ?? DBNull.Value },
                new NpgsqlParameter("@eventColor", eventColor),
                new NpgsqlParameter("@isAllDay", model.IsAllDay),
                new NpgsqlParameter("@isRecurringYearly", isRecurringYearly),
                new NpgsqlParameter("@recurrenceType", (object?)recurrenceType ?? DBNull.Value),
                new NpgsqlParameter("@recurringMonth", NpgsqlDbType.Smallint) { Value = (object?)recurringMonth ?? DBNull.Value },
                new NpgsqlParameter("@recurringDay", NpgsqlDbType.Smallint) { Value = (object?)recurringDay ?? DBNull.Value },
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Event created successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty }
            };
        }

        public async Task<Dictionary<string, object>> AddPublicBookingAsync(PublicBookingRequest request)
        {
            string schemaName = await ResolveCalendarSchemaAsync(request.OwnerUserEmail);

            DateOnly eventDate = ParseEventDate(request.SelectedDate);
            TimeSpan? startTime = ParseOptionalTime(request.SelectedSlotStartTime);
            TimeSpan? endTime = ParseOptionalTime(request.SelectedSlotEndTime);
            string eventTitle = $"Booking - {request.GuestName}";
            //string eventDescription = $"Guest Email: {request.GuestEmail}\nGuest Mobile: {request.GuestMobileNumber}\nNotes: {request.GuestNotes}";
            string eventDescription = $"{request.GuestNotes}";

            string sql = $@"
                INSERT INTO {schemaName}.calendar_events
                    (event_title, event_description, event_location, event_date, start_time, end_time, event_color, is_all_day, is_recurring_yearly, recurrence_type, recurring_month, recurring_day, created_by, updated_by, event_email, event_mobile_number)
                VALUES
                    (@eventTitle, @eventDescription, @eventLocation, @eventDate, @startTime, @endTime, @eventColor, @isAllDay, @isRecurringYearly, @recurrenceType, @recurringMonth, @recurringDay, @createdBy, @updatedBy, @eventEmail, @eventMobileNumber)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@eventTitle", eventTitle),
                new NpgsqlParameter("@eventDescription", (object?)eventDescription ?? DBNull.Value),
                new NpgsqlParameter("@eventLocation", (object?)string.Empty ?? DBNull.Value),
                new NpgsqlParameter("@eventDate", NpgsqlDbType.Date) { Value = eventDate },
                new NpgsqlParameter("@startTime", NpgsqlDbType.Time) { Value = (object?)startTime ?? DBNull.Value },
                new NpgsqlParameter("@endTime", NpgsqlDbType.Time) { Value = (object?)endTime ?? DBNull.Value },
                new NpgsqlParameter("@eventColor", "#10b981"),
                new NpgsqlParameter("@isAllDay", false),
                new NpgsqlParameter("@isRecurringYearly", false),
                new NpgsqlParameter("@recurrenceType", DBNull.Value),
                new NpgsqlParameter("@recurringMonth", NpgsqlDbType.Smallint) { Value = DBNull.Value },
                new NpgsqlParameter("@recurringDay", NpgsqlDbType.Smallint) { Value = DBNull.Value },
                new NpgsqlParameter("@createdBy", request.GuestEmail),
                new NpgsqlParameter("@updatedBy", request.GuestEmail),
                new NpgsqlParameter("@eventEmail", (object?)request.GuestEmail?.Trim() ?? DBNull.Value),
                new NpgsqlParameter("@eventMobileNumber", (object?)request.GuestMobileNumber?.Trim() ?? DBNull.Value)
                );

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Booking confirmed successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty }
            };
        }

        public async Task<Dictionary<string, object>> UpdateEventAsync(Guid recordId, CalendarEventUpsertModel model)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            DateOnly eventDate = ParseEventDate(model.EventDate);
            TimeSpan? startTime = ParseOptionalTime(model.StartTime);
            TimeSpan? endTime = ParseOptionalTime(model.EndTime);
            string? recurrenceType = NormalizeRecurrenceType(model.RecurrenceType, model.IsRecurringYearly);
            bool isRecurringYearly = recurrenceType == "YEARLY";
            int? recurringMonth = recurrenceType == "YEARLY" ? ResolveRecurringMonth(model.RecurringMonth, eventDate.Month) : null;
            int? recurringDay = (recurrenceType == "YEARLY" || recurrenceType == "MONTHLY")
                ? ResolveRecurringDay(model.RecurringDay, eventDate.Day)
                : null;

            string eventTitle = string.IsNullOrWhiteSpace(model.EventTitle) ? "Untitled Event" : model.EventTitle.Trim();
            string eventColor = string.IsNullOrWhiteSpace(model.EventColor) ? "#3b82f6" : model.EventColor.Trim();

            string sql = $@"
                UPDATE {schemaName}.calendar_events
                SET event_title = @eventTitle,
                    event_description = @eventDescription,
                    event_location = @eventLocation,
                    event_email = @eventEmail,
                    event_mobile_number = @eventMobileNumber,
                    event_date = @eventDate,
                    start_time = @startTime,
                    end_time = @endTime,
                    event_color = @eventColor,
                    is_all_day = @isAllDay,
                    is_recurring_yearly = @isRecurringYearly,
                    recurrence_type = @recurrenceType,
                    recurring_month = @recurringMonth,
                    recurring_day = @recurringDay,
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@eventTitle", eventTitle),
                new NpgsqlParameter("@eventDescription", (object?)model.EventDescription ?? DBNull.Value),
                new NpgsqlParameter("@eventLocation", (object?)model.EventLocation ?? DBNull.Value),
                new NpgsqlParameter("@eventEmail", (object?)model.EventEmail?.Trim() ?? DBNull.Value),
                new NpgsqlParameter("@eventMobileNumber", (object?)model.EventMobileNumber?.Trim() ?? DBNull.Value),
                new NpgsqlParameter("@eventDate", NpgsqlDbType.Date) { Value = eventDate },
                new NpgsqlParameter("@startTime", NpgsqlDbType.Time) { Value = (object?)startTime ?? DBNull.Value },
                new NpgsqlParameter("@endTime", NpgsqlDbType.Time) { Value = (object?)endTime ?? DBNull.Value },
                new NpgsqlParameter("@eventColor", eventColor),
                new NpgsqlParameter("@isAllDay", model.IsAllDay),
                new NpgsqlParameter("@isRecurringYearly", isRecurringYearly),
                new NpgsqlParameter("@recurrenceType", (object?)recurrenceType ?? DBNull.Value),
                new NpgsqlParameter("@recurringMonth", NpgsqlDbType.Smallint) { Value = (object?)recurringMonth ?? DBNull.Value },
                new NpgsqlParameter("@recurringDay", NpgsqlDbType.Smallint) { Value = (object?)recurringDay ?? DBNull.Value },
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", recordId));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Event updated successfully" : "Event not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<Dictionary<string, object>> DeleteEventAsync(Guid recordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string sql = $@"
                UPDATE {schemaName}.calendar_events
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
                { ApiResultKeys.ResultMessage, rows > 0 ? "Event deleted successfully" : "Event not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListEventsAsync(string? userEmail = null)
        {
            string schemaName = await ResolveCalendarSchemaAsync(userEmail);

            string sql = $@"
                SELECT
                    record_id,
                    event_title,
                    event_description,
                    event_location,
                    event_email,
                    event_mobile_number,
                    event_date,
                    start_time,
                    end_time,
                    event_color,
                    is_all_day,
                    recurrence_type,
                    COALESCE(is_recurring_yearly, false) AS is_recurring_yearly,
                    recurring_month,
                    recurring_day,
                    created_date,
                    updated_date
                FROM {schemaName}.calendar_events
                WHERE is_delete = false
                ORDER BY event_date ASC, start_time ASC NULLS LAST, created_date ASC;";

            return await _pgSqlQueryExecutor.QueryListAsync(sql);
        }

        public async Task<List<Dictionary<string, object>>> ListUpcomingEventsAsync(int daysAhead)
        {
            string schemaName = await ResolveCalendarSchemaAsync();
            int boundedDays = Math.Clamp(daysAhead, 1, 365);

            string sql = $@"
                WITH one_time_events AS (
                    SELECT
                        record_id,
                        event_title,
                        event_description,
                        event_location,
                        event_email,
                        event_mobile_number,
                        event_date,
                        start_time,
                        end_time,
                        event_color,
                        is_all_day,
                        COALESCE(is_recurring_yearly, false) AS is_recurring_yearly,
                        recurring_month,
                        recurring_day,
                        created_date,
                        updated_date
                    FROM {schemaName}.calendar_events
                    WHERE is_delete = false
                      AND COALESCE(is_recurring_yearly, false) = false
                      AND event_date >= CURRENT_DATE
                      AND event_date <= (CURRENT_DATE + @daysAhead::int)
                ),
                recurring_events AS (
                    SELECT
                        e.record_id,
                        e.event_title,
                        e.event_description,
                        e.event_location,
                        e.event_email,
                        e.event_mobile_number,
                        make_date(y.y, e.recurring_month, e.recurring_day) AS event_date,
                        e.start_time,
                        e.end_time,
                        e.event_color,
                        e.is_all_day,
                        true AS is_recurring_yearly,
                        e.recurring_month,
                        e.recurring_day,
                        e.created_date,
                        e.updated_date
                    FROM {schemaName}.calendar_events e
                    CROSS JOIN (
                        VALUES
                            (EXTRACT(YEAR FROM CURRENT_DATE)::int),
                            (EXTRACT(YEAR FROM CURRENT_DATE)::int + 1)
                    ) y(y)
                    WHERE e.is_delete = false
                      AND COALESCE(e.is_recurring_yearly, false) = true
                      AND e.recurring_month BETWEEN 1 AND 12
                      AND e.recurring_day BETWEEN 1 AND 31
                      AND e.recurring_day <= EXTRACT(DAY FROM (date_trunc('month', make_date(y.y, e.recurring_month, 1)) + INTERVAL '1 month - 1 day'))::int
                      AND make_date(y.y, e.recurring_month, e.recurring_day) >= CURRENT_DATE
                      AND make_date(y.y, e.recurring_month, e.recurring_day) <= (CURRENT_DATE + @daysAhead::int)
                )
                SELECT *
                FROM (
                    SELECT * FROM one_time_events
                    UNION ALL
                    SELECT * FROM recurring_events
                ) merged_events
                ORDER BY event_date ASC, start_time ASC NULLS LAST, created_date ASC;";

            return await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@daysAhead", boundedDays));
        }

        private async Task<string> GetDefaultCalendarSchemaAsync()
        {
            string sql = @"
                SELECT user_schema_name
                FROM livegen.user_registration
                WHERE is_delete = false
                  AND COALESCE(user_schema_name, '') <> ''
                ORDER BY id DESC
                LIMIT 1;";

            List<Dictionary<string, object>> userData = await _pgSqlQueryExecutor.QuerySingleAsync(sql);
            string schemaName = userData.FirstOrDefault()?.TryGetValue("UserSchemaName", out object? schemaObj) == true
                ? schemaObj?.ToString() ?? string.Empty
                : string.Empty;

            if (string.IsNullOrWhiteSpace(schemaName))
                throw new Exception("No calendar schema found for bookings.");

            if (!Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new Exception("Invalid schema name detected.");

            await _pgSqlQueryExecutor.EnsureCalendarEventsTableAsync(schemaName);
            return schemaName;
        }

        private async Task<string> ResolveCalendarSchemaAsync(string? requestedUserEmail = null)
        {
            string userEmail = !string.IsNullOrWhiteSpace(requestedUserEmail)
                ? requestedUserEmail.Trim()
                : (_headerTokenValidationService.GetUserEmail() ?? string.Empty);
            if (!string.IsNullOrWhiteSpace(userEmail))
            {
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

                if (!string.IsNullOrWhiteSpace(schemaName) && Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                {
                    await _pgSqlQueryExecutor.EnsureCalendarEventsTableAsync(schemaName);
                    return schemaName;
                }
            }

            return await GetDefaultCalendarSchemaAsync();
        }

        private async Task<string> GetCurrentUserSchemaAsync()
        {
            return await ResolveCalendarSchemaAsync();
        }

        private static DateOnly ParseEventDate(string? dateValue)
        {
            if (string.IsNullOrWhiteSpace(dateValue))
                throw new ArgumentException("EventDate is required.");

            if (DateOnly.TryParse(dateValue, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly parsedDate))
                return parsedDate;

            if (DateTime.TryParse(dateValue, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime parsedDateTime))
                return DateOnly.FromDateTime(parsedDateTime);

            throw new ArgumentException("Invalid EventDate format.");
        }

        private static TimeSpan? ParseOptionalTime(string? timeValue)
        {
            if (string.IsNullOrWhiteSpace(timeValue))
                return null;

            if (TimeSpan.TryParse(timeValue, CultureInfo.InvariantCulture, out TimeSpan parsedTime))
                return parsedTime;

            if (DateTime.TryParse(timeValue, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime parsedDateTime))
                return parsedDateTime.TimeOfDay;

            return null;
        }

        private static int ResolveRecurringMonth(int? requestedMonth, int defaultMonth)
        {
            int month = requestedMonth ?? defaultMonth;
            return Math.Clamp(month, 1, 12);
        }

        private static int ResolveRecurringDay(int? requestedDay, int defaultDay)
        {
            int day = requestedDay ?? defaultDay;
            return Math.Clamp(day, 1, 31);
        }

        private static string? NormalizeRecurrenceType(string? recurrenceType, bool isRecurringYearly)
        {
            if (string.IsNullOrWhiteSpace(recurrenceType))
                return isRecurringYearly ? "YEARLY" : null;

            string normalized = recurrenceType.Trim().ToUpperInvariant();
            return normalized switch
            {
                "DAILY" => "DAILY",
                "WEEKLY" => "WEEKLY",
                "MONTHLY" => "MONTHLY",
                "YEARLY" => "YEARLY",
                "NONE" => null,
                _ => isRecurringYearly ? "YEARLY" : null
            };
        }
    }
}
