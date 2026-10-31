using LiveGenFormEngineServer.Connections;
using Npgsql;

namespace LiveGenFormEngineServer.Repository
{
    //                                                                           
    // Interface
    //                                                                           
    public interface INotificationRepository
    {
        Task<List<Dictionary<string, object>>> GetAllForUserAsync(string userEmail);
        Task<int> GetUnreadCountAsync(string userEmail);
        Task MarkAsReadAsync(string notificationId, string userEmail);
        Task MarkAllAsReadAsync(string userEmail);
        Task PermanentDeleteAsync(string notificationId, string userEmail);
        Task RemindMeAsync(string notificationId, DateTime remindAt, string userEmail);
        Task SyncEmailJobNotificationsAsync();
        Task SyncDocumentExpirationNotificationsAsync();
        Task<List<string>> GetUsersWithNewNotificationsAsync();
        Task InsertNewRecordNotificationAsync(string formCode, string? formName, string recordId, string userEmail, string action);
        Task CleanupStaleDocExpiryNotificationsAsync();
        Task<Dictionary<string, object>?> GetEmailJobDetailsAsync(string emailJobRecordId);
        /// <summary>
        /// Deactivates all active doc-expiry notifications for a specific document record
        /// so they can be re-created fresh after the expiry date is changed.
        /// </summary>
        Task DeactivateDocExpiryForDocumentAsync(string formDocumentRecordId);
    }

    //                                                                           
    // Implementation - raw SQL only, maps to actual livegen.notifications schema
    //                                                                           
    public class NotificationRepository : INotificationRepository
    {
        private readonly string _connectionString;

        public NotificationRepository(SqlConnectionService sqlConnectionService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
        }

        //    helper                                                             

        private static List<Dictionary<string, object>> ReadRows(NpgsqlDataReader reader)
        {
            var list = new List<Dictionary<string, object>>();
            while (reader.Read())
            {
                var row = new Dictionary<string, object>();
                for (int i = 0; i < reader.FieldCount; i++)
                    row[reader.GetName(i)] = reader.IsDBNull(i) ? (object)DBNull.Value : reader.GetValue(i);
                list.Add(row);
            }
            return list;
        }

        //    queries                                                            

        /// <summary>
        /// Returns all active, non-snoozed notifications for the given user,
        /// newest first. Only includes notifications whose form_code maps to
        /// an active, non-deleted form in livegen.form_css. Notifications with
        /// no form_code (e.g. system notifications) are always included.
        /// </summary>
        public async Task<List<Dictionary<string, object>>> GetAllForUserAsync(string userEmail)
        {
            const string sql = @"
                SELECT
                    n.record_id,
                    n.notification_type,
                    n.notification_title,
                    n.notification_message,
                    n.notification_status,
                    n.notification_is_read,
                    n.notification_read_date_time,
                    n.notification_sent_at,
                    n.reference_table_record_id,
                    n.form_document_table_record_id,
                    n.email_job_record_id,
                    n.form_code,
                    COALESCE(f.client_form_name, n.form_name) AS form_name,
                    n.remind_at,
                    n.created_date,
                    n.updated_date
                FROM livegen.notifications n
                LEFT JOIN livegen.form_css f
                       ON f.form_code = n.form_code
                      AND f.is_active = true
                      AND f.is_delete = false
                WHERE n.email_notification_user_for_filter = @userEmail
                  AND n.is_delete = false
                  AND n.is_active = true
                  AND (n.remind_at IS NULL OR n.remind_at <= NOW())
                  AND (
                        n.form_code IS NULL
                     OR n.form_code = ''
                     OR f.form_code IS NOT NULL
                  )
                ORDER BY n.created_date DESC
                LIMIT 200;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await using var reader = await cmd.ExecuteReaderAsync();
            return ReadRows(reader);
        }

        /// <summary>
        /// Returns the count of unread notifications for the given user.
        /// </summary>
        public async Task<int> GetUnreadCountAsync(string userEmail)
        {
            const string sql = @"
                SELECT COUNT(*)::int
                FROM livegen.notifications
                WHERE email_notification_user_for_filter = @userEmail
                  AND notification_is_read = false
                  AND is_delete = false
                  AND is_active = true
                  AND (remind_at IS NULL OR remind_at <= NOW());";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            var result = await cmd.ExecuteScalarAsync();
            return result is int i ? i : Convert.ToInt32(result ?? 0);
        }

        /// <summary>
        /// Marks a single notification as read.
        /// </summary>
        public async Task MarkAsReadAsync(string notificationId, string userEmail)
        {
            const string sql = @"
                UPDATE livegen.notifications
                SET notification_is_read        = true,
                    notification_read_date_time = NOW(),
                    updated_date                = NOW()
                WHERE record_id                          = @notificationId::uuid
                  AND email_notification_user_for_filter = @userEmail;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@notificationId", notificationId);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Marks all notifications as read for a user.
        /// </summary>
        public async Task MarkAllAsReadAsync(string userEmail)
        {
            const string sql = @"
                UPDATE livegen.notifications
                SET notification_is_read        = true,
                    notification_read_date_time = NOW(),
                    updated_date                = NOW()
                WHERE email_notification_user_for_filter = @userEmail
                  AND is_delete = false;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Permanently removes a notification from the user's view by setting is_active = false.
        /// The row is kept for dedup purposes so the same notification is never re-inserted.
        /// </summary>
        public async Task PermanentDeleteAsync(string notificationId, string userEmail)
        {
            const string sql = @"
                UPDATE livegen.notifications
                SET is_active    = false,
                    updated_date = NOW()
                WHERE record_id                          = @notificationId::uuid
                  AND email_notification_user_for_filter = @userEmail;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@notificationId", notificationId);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Snoozes a notification - it re-surfaces after <paramref name="remindAt"/>.
        /// </summary>
        public async Task RemindMeAsync(string notificationId, DateTime remindAt, string userEmail)
        {
            const string sql = @"
                UPDATE livegen.notifications
                SET remind_at                   = @remindAt,
                    notification_is_read        = false,
                    notification_status         = 'snoozed',
                    updated_date                = NOW()
                WHERE record_id                          = @notificationId::uuid
                  AND email_notification_user_for_filter = @userEmail;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@notificationId", notificationId);
            cmd.Parameters.Add(new NpgsqlParameter("@remindAt", NpgsqlTypes.NpgsqlDbType.Timestamp)
            {
                Value = remindAt.ToUniversalTime()
            });
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        //    sync jobs                                                          

        /// <summary>
        /// Inserts notification rows for email_jobs that are 'Failed' or 'Delivered'
        /// and not yet represented in livegen.notifications (idempotent).
        /// </summary>
        public async Task SyncEmailJobNotificationsAsync()
        {
            const string sql = @"
                INSERT INTO livegen.notifications
                (
                    notification_type,
                    notification_title,
                    notification_message,
                    notification_status,
                    notification_sent_at,
                    email_job_record_id,
                    form_code,
                    form_name,
                    email_notification_user_for_filter,
                    created_by,
                    notification_is_read,
                    is_active,
                    is_delete,
                    created_date
                )
                SELECT
                    CASE ej.email_to_status
                        WHEN 'Failed'    THEN 'email_failed'
                        WHEN 'Delivered' THEN 'email_delivered'
                    END,
                    CASE ej.email_to_status
                        WHEN 'Failed'    THEN 'Email Delivery Failed'
                        WHEN 'Delivered' THEN 'Email Delivered'
                    END,
                    jsonb_build_object(
                        'emailType', COALESCE(ej.email_type, 'General'),
                        'toEmail',   COALESCE(ej.to_email, ''),
                        'fromEmail', COALESCE(ej.from_email, ''),
                        'ccEmail',   COALESCE(ej.email_cc, ''),
                        'bccEmail',  COALESCE(ej.email_bcc, ''),
                        'subject',   COALESCE(ej.email_subject, ''),
                        'status',    ej.email_to_status
                    )::text,
                    ej.email_to_status,
                    NOW(),
                    ej.record_id::text,
                    ej.form_code,
                    ej.form_name,
                    ej.created_by,
                    ej.created_by,
                    false,
                    true,
                    false,
                    NOW()
                FROM livegen.email_jobs ej
                WHERE ej.email_to_status IN ('Failed', 'Delivered')
                  AND ej.is_delete = false
                  AND NOT EXISTS (
                      SELECT 1
                      FROM   livegen.notifications n
                      WHERE  n.email_job_record_id = ej.record_id::text
                        AND  n.notification_type   IN ('email_failed', 'email_delivered')
                  );";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Inserts notification rows for documents expiring within 30 / 15 / 8 days.
        /// Creates one notification per threshold per document - each threshold type
        /// is tracked separately so urgency escalates as the date approaches.
        /// Uses jsonb_build_object for structured Angular-parseable messages.
        /// </summary>
        public async Task SyncDocumentExpirationNotificationsAsync()
        {
            // Step 1 - Deactivate lower-urgency (higher-days) notifications that have been
            // superseded by a more urgent threshold becoming applicable.
            // e.g. if the doc is now within 8 days, deactivate its 15d and 30d notifications.
            const string deactivateSupersededSql = @"
                UPDATE livegen.notifications n
                SET    is_active    = false,
                       updated_date = NOW()
                WHERE  n.notification_type IN
                           ('document_expiry_30d', 'document_expiry_15d', 'document_expiry_8d')
                  AND  n.is_active = true
                  AND  n.form_document_table_record_id IS NOT NULL
                  AND  EXISTS (
                           SELECT 1
                           FROM   livegen.form_document_details fdd
                           WHERE  fdd.record_id::text = n.form_document_table_record_id
                             AND  fdd.is_delete       = false
                             AND  fdd.to_date         IS NOT NULL
                             AND  fdd.to_date         > NOW()
                             AND  EXISTS (
                                      SELECT 1 FROM livegen.form_grid_table_info fgti
                                      WHERE  fgti.form_code             = fdd.form_code
                                        AND  fgti.form_field_unique_name = fdd.file_upload_column_name
                                        AND  fgti.control_type IN ('documentwithexpiration', 'documentwithexpirationandremarknote')
                                        AND  fgti.is_delete = false
                                  )
                             AND  CASE
                                      -- 30d notif superseded when doc is now within 15d
                                      WHEN n.notification_type = 'document_expiry_30d'
                                      THEN fdd.to_date <= NOW() + INTERVAL '15 days'
                                      -- 15d notif superseded when doc is now within 8d
                                      WHEN n.notification_type = 'document_expiry_15d'
                                      THEN fdd.to_date <= NOW() + INTERVAL '8 days'
                                      ELSE false
                                  END
                       );";

            // Step 2 - Insert ONLY the most urgent (smallest days) applicable notification
            // per document using DISTINCT ON to pick one row per fdd.record_id.
            const string insertSql = @"
                INSERT INTO livegen.notifications
                (
                    notification_type,
                    notification_title,
                    notification_message,
                    notification_status,
                    notification_sent_at,
                    reference_table_record_id,
                    form_document_table_record_id,
                    form_code,
                    form_name,
                    email_notification_user_for_filter,
                    created_by,
                    notification_is_read,
                    is_active,
                    is_delete,
                    created_date
                )
                SELECT
                    ranked.type_name,
                    'Document Expiring in ' || ranked.days || ' Days',
                    jsonb_build_object(
                        'docName',       COALESCE(ranked.original_file_name, 'Unnamed'),
                        'formName',      COALESCE(ranked.form_name, ranked.form_code, ''),
                        'expiryDate',    TO_CHAR(ranked.to_date, 'DD-Mon-YYYY'),
                        'daysThreshold', ranked.days
                    )::text,
                    'active',
                    NOW(),
                    ranked.record_id_for_table_join::text,
                    ranked.record_id::text,
                    ranked.form_code,
                    ranked.form_name,
                    ranked.created_by,
                    ranked.created_by,
                    false,
                    true,
                    false,
                    NOW()
                FROM (
                    -- Pick the single most urgent threshold per document (smallest days value)
                    SELECT DISTINCT ON (fdd.record_id)
                        fdd.record_id,
                        fdd.record_id_for_table_join,
                        fdd.original_file_name,
                        fdd.form_name,
                        fdd.form_code,
                        fdd.to_date,
                        fdd.created_by,
                        thresholds.days,
                        thresholds.type_name
                    FROM livegen.form_document_details fdd
                    CROSS JOIN (VALUES
                        (8,  'document_expiry_8d'),
                        (15, 'document_expiry_15d'),
                        (30, 'document_expiry_30d')
                    ) AS thresholds(days, type_name)
                    WHERE fdd.to_date IS NOT NULL
                      AND fdd.to_date > NOW()
                      AND fdd.to_date <= (NOW() + (thresholds.days || ' days')::interval)
                      AND fdd.is_delete = false
                      AND EXISTS (
                              SELECT 1 FROM livegen.form_grid_table_info fgti
                              WHERE  fgti.form_code              = fdd.form_code
                                AND  fgti.form_field_unique_name = fdd.file_upload_column_name
                                AND  fgti.control_type IN ('documentwithexpiration', 'documentwithexpirationandremarknote')
                                AND  fgti.is_delete = false
                          )
                    ORDER BY fdd.record_id, thresholds.days ASC  -- smallest days = most urgent
                ) AS ranked
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM   livegen.notifications n
                    WHERE  n.form_document_table_record_id = ranked.record_id::text
                      AND  n.notification_type             = ranked.type_name
                      AND  n.is_active                     = true
                );";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var deactivateCmd = new NpgsqlCommand(deactivateSupersededSql, conn);
            await deactivateCmd.ExecuteNonQueryAsync();

            // Step 2 - Deactivate upcoming-expiry notifications (8d/15d/30d) for
            // documents whose to_date has now passed (they are fully expired).
            const string deactivateNowExpiredSql = @"
                UPDATE livegen.notifications n
                SET    is_active    = false,
                       updated_date = NOW()
                WHERE  n.notification_type IN
                           ('document_expiry_30d', 'document_expiry_15d', 'document_expiry_8d')
                  AND  n.is_active = true
                  AND  n.form_document_table_record_id IS NOT NULL
                  AND  EXISTS (
                           SELECT 1
                           FROM   livegen.form_document_details fdd
                           WHERE  fdd.record_id::text = n.form_document_table_record_id
                             AND  fdd.is_delete       = false
                             AND  fdd.to_date         IS NOT NULL
                             AND  fdd.to_date         < NOW()
                             AND  EXISTS (
                                      SELECT 1 FROM livegen.form_grid_table_info fgti
                                      WHERE  fgti.form_code              = fdd.form_code
                                        AND  fgti.form_field_unique_name = fdd.file_upload_column_name
                                        AND  fgti.control_type IN ('documentwithexpiration', 'documentwithexpirationandremarknote')
                                        AND  fgti.is_delete = false
                                  )
                       );";

            await using var deactivateExpiredCmd = new NpgsqlCommand(deactivateNowExpiredSql, conn);
            await deactivateExpiredCmd.ExecuteNonQueryAsync();

            // Step 3 - Insert expired notification for documents where to_date < NOW()
            const string insertExpiredSql = @"
                INSERT INTO livegen.notifications
                (
                    notification_type,
                    notification_title,
                    notification_message,
                    notification_status,
                    notification_sent_at,
                    reference_table_record_id,
                    form_document_table_record_id,
                    form_code,
                    form_name,
                    email_notification_user_for_filter,
                    created_by,
                    notification_is_read,
                    is_active,
                    is_delete,
                    created_date
                )
                SELECT
                    'document_expiry_expired',
                    'Document Expired',
                    jsonb_build_object(
                        'docName',       COALESCE(fdd.original_file_name, 'Unnamed'),
                        'formName',      COALESCE(fdd.form_name, fdd.form_code, ''),
                        'expiryDate',    TO_CHAR(fdd.to_date, 'DD-Mon-YYYY'),
                        'daysThreshold', 0
                    )::text,
                    'active',
                    NOW(),
                    fdd.record_id_for_table_join::text,
                    fdd.record_id::text,
                    fdd.form_code,
                    fdd.form_name,
                    fdd.created_by,
                    fdd.created_by,
                    false,
                    true,
                    false,
                    NOW()
                FROM livegen.form_document_details fdd
                WHERE fdd.to_date IS NOT NULL
                  AND fdd.to_date < NOW()
                  AND fdd.is_delete = false
                  AND EXISTS (
                          SELECT 1 FROM livegen.form_grid_table_info fgti
                          WHERE  fgti.form_code              = fdd.form_code
                            AND  fgti.form_field_unique_name = fdd.file_upload_column_name
                            AND  fgti.control_type IN ('documentwithexpiration', 'documentwithexpirationandremarknote')
                            AND  fgti.is_delete = false
                      )
                  AND NOT EXISTS (
                          SELECT 1
                          FROM   livegen.notifications n
                          WHERE  n.form_document_table_record_id = fdd.record_id::text
                            AND  n.notification_type             = 'document_expiry_expired'
                            AND  n.is_active                     = true
                      );";

            await using var insertExpiredCmd = new NpgsqlCommand(insertExpiredSql, conn);
            await insertExpiredCmd.ExecuteNonQueryAsync();

            await using var insertCmd = new NpgsqlCommand(insertSql, conn);
            await insertCmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Deactivates document-expiry notifications when the document's expiry date
        /// has been extended beyond 30 days or the document was deleted.
        /// Call after any UPDATE that might change to_date.
        /// </summary>
        public async Task CleanupStaleDocExpiryNotificationsAsync()
        {
            // Deactivate upcoming-expiry notifications when to_date has been pushed out
            // beyond 30 days or the document was deleted.
            const string sql = @"
                UPDATE livegen.notifications n
                SET    is_active    = false,
                       updated_date = NOW()
                WHERE  n.notification_type IN
                           ('document_expiry', 'document_expiry_30d',
                            'document_expiry_15d', 'document_expiry_8d')
                  AND  n.is_active = true
                  AND  n.form_document_table_record_id IS NOT NULL
                  AND  EXISTS (
                           SELECT 1
                           FROM   livegen.form_document_details fdd
                           WHERE  fdd.record_id::text = n.form_document_table_record_id
                             AND  (
                                      fdd.to_date IS NULL
                                   OR fdd.to_date > NOW() + INTERVAL '30 days'
                                   OR fdd.is_delete = true
                              )
                       );";

            // Also deactivate 'expired' notifications when to_date has been extended to the future.
            const string sqlExpired = @"
                UPDATE livegen.notifications n
                SET    is_active    = false,
                       updated_date = NOW()
                WHERE  n.notification_type = 'document_expiry_expired'
                  AND  n.is_active = true
                  AND  n.form_document_table_record_id IS NOT NULL
                  AND  EXISTS (
                           SELECT 1
                           FROM   livegen.form_document_details fdd
                           WHERE  fdd.record_id::text = n.form_document_table_record_id
                             AND  (
                                      fdd.to_date IS NULL
                                   OR fdd.to_date >= NOW()
                                   OR fdd.is_delete = true
                              )
                       );";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
            await using var cmdExpired = new NpgsqlCommand(sqlExpired, conn);
            await cmdExpired.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Deactivates all active doc-expiry notifications for a specific document
        /// (by its form_document_details.record_id) so they are re-evaluated after
        /// the expiry date is updated inline.
        /// </summary>
        public async Task DeactivateDocExpiryForDocumentAsync(string formDocumentRecordId)
        {
            const string sql = @"
                UPDATE livegen.notifications
                SET    is_active    = false,
                       updated_date = NOW()
                WHERE  notification_type IN
                           ('document_expiry', 'document_expiry_30d',
                            'document_expiry_15d', 'document_expiry_8d',
                            'document_expiry_expired')
                  AND  is_active                     = true
                  AND  form_document_table_record_id = @docRecordId;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@docRecordId", formDocumentRecordId);
            await cmd.ExecuteNonQueryAsync();
        }

        /// <summary>
        /// Returns the full email_jobs row for the given record_id UUID.
        /// Used by the notification detail popup.
        /// </summary>
        public async Task<Dictionary<string, object>?> GetEmailJobDetailsAsync(string emailJobRecordId)
        {
            const string sql = @"
                SELECT id, record_id, form_name, form_code,
                       from_email, to_email, email_cc, email_bcc,
                       email_subject, email_body, email_to_status,
                       email_type, retry_count, created_date, created_by
                FROM   livegen.email_jobs
                WHERE  record_id = @recordId::uuid
                  AND  is_delete = false
                LIMIT  1;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@recordId", emailJobRecordId);
            await using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var row = new Dictionary<string, object>();
                for (int i = 0; i < reader.FieldCount; i++)
                    row[reader.GetName(i)] = reader.IsDBNull(i) ? (object)DBNull.Value : reader.GetValue(i);
                return row;
            }
            return null;
        }

        /// <summary>
        /// Returns distinct user e-mails that have unread, active notifications -
        /// used by the background service to push WebSocket messages.
        /// </summary>
        public async Task<List<string>> GetUsersWithNewNotificationsAsync()
        {
            const string sql = @"
                SELECT DISTINCT email_notification_user_for_filter
                FROM livegen.notifications
                WHERE notification_is_read = false
                  AND is_delete = false
                  AND is_active = true
                  AND (remind_at IS NULL OR remind_at <= NOW())
                  AND email_notification_user_for_filter IS NOT NULL;";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            await using var reader = await cmd.ExecuteReaderAsync();
            var users = new List<string>();
            while (await reader.ReadAsync())
                if (!reader.IsDBNull(0))
                    users.Add(reader.GetString(0));
            return users;
        }

        /// <summary>
        /// Inserts a new_record notification when a form record is inserted.
        /// Skips if a notification for the same record already exists (read, snoozed, or dismissed).
        /// </summary>
        public async Task InsertNewRecordNotificationAsync(string formCode, string? formName, string recordId, string userEmail, string action)
        {
            if (string.IsNullOrWhiteSpace(userEmail)) return;
            // Only handle new inserts - updates do not generate a notification
            if (!string.Equals(action, "INSERT", StringComparison.OrdinalIgnoreCase)) return;

            string message = $"A new record was submitted in form '{formName ?? formCode}' (Record ID: {recordId}).";

            const string sql = @"
                INSERT INTO livegen.notifications
                (
                    notification_type,
                    notification_title,
                    notification_message,
                    notification_status,
                    notification_sent_at,
                    reference_table_record_id,
                    form_code,
                    form_name,
                    email_notification_user_for_filter,
                    created_by,
                    notification_is_read,
                    is_active,
                    is_delete,
                    created_date
                )
                SELECT
                    'new_record', 'New Record Submitted', @message, 'active', NOW(),
                    @recordId, @formCode, @formName,
                    @userEmail, @userEmail,
                    false, true, false, NOW()
                WHERE NOT EXISTS (
                    SELECT 1 FROM livegen.notifications n
                    WHERE n.reference_table_record_id          = @recordId
                      AND n.notification_type                  = 'new_record'
                      AND n.email_notification_user_for_filter = @userEmail
                );";

            await using var conn = new NpgsqlConnection(_connectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@message",   message);
            cmd.Parameters.AddWithValue("@recordId",  recordId ?? string.Empty);
            cmd.Parameters.AddWithValue("@formCode",  formCode ?? string.Empty);
            cmd.Parameters.AddWithValue("@formName",  (object?)formName ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@userEmail", userEmail);
            await cmd.ExecuteNonQueryAsync();
        }
    }
}

