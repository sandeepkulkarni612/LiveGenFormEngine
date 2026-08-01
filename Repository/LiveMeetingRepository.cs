using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class LiveMeetingRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        private static readonly string[] FeatureKeys =
        {
            "meetingManagementInstantMeeting",
            "meetingManagementScheduleMeeting",
            "meetingManagementRecurringMeetings",
            "meetingManagementMeetingInvitations",
            "meetingManagementWaitingRoom",
            "audioVideoHdVideo",
            "audioVideoHdAudio",
            "audioVideoMuteUnmute",
            "audioVideoCameraOnOff",
            "audioVideoNoiseCancellation",
            "collaborationScreenSharing",
            "collaborationMultipleScreenShare",
            "collaborationWhiteboard",
            "collaborationLiveChat",
            "collaborationFileSharing",
            "participantsRaiseHand",
            "participantsHostControls",
            "participantsCoHost",
            "participantsParticipantList",
            "participantsRemoveParticipants",
            "productivityMeetingRecording",
            "productivityLiveCaptions",
            "productivityMeetingNotes",
            "productivityAttendanceReport",
            "productivityMeetingSummaryAI"
        };

        public LiveMeetingRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<Dictionary<string, object>> GetSettingsAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT record_id, features_json, updated_date
                FROM {schemaName}.live_meeting_settings
                WHERE is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QueryListAsync(sql);
            if (rows.Count == 0)
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                    { ApiResultKeys.ResultMessage, "Default live meeting settings loaded" },
                    { "Features", GetDefaultFeatures() },
                    { "IsDefault", true }
                };
            }

            Dictionary<string, bool> normalized = NormalizeFeatures(
                ParseFeatures(rows[0].TryGetValue("FeaturesJson", out object? rawJson) ? rawJson?.ToString() : string.Empty));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Live meeting settings loaded" },
                { "RecordId", rows[0].TryGetValue("RecordId", out object? recordObj) ? recordObj?.ToString() ?? string.Empty : string.Empty },
                { "Features", normalized },
                { "UpdatedDate", rows[0].TryGetValue("UpdatedDate", out object? updatedObj) ? updatedObj : DBNull.Value },
                { "IsDefault", false }
            };
        }

        public async Task<Dictionary<string, object>> SaveSettingsAsync(LiveMeetingSettingsUpsertModel model)
        {
            if (model == null)
            {
                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, "Settings payload is required" }
                };
            }

            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            Dictionary<string, bool> normalized = NormalizeFeatures(model.Features);
            string featuresJson = JsonSerializer.Serialize(normalized);

            string latestSql = $@"
                SELECT record_id
                FROM {schemaName}.live_meeting_settings
                WHERE is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            object latestId = await _pgSqlQueryExecutor.ScalarAsync(latestSql);

            if (latestId != null && Guid.TryParse(latestId.ToString(), out Guid recordId))
            {
                string updateSql = $@"
                    UPDATE {schemaName}.live_meeting_settings
                    SET features_json = @featuresJson,
                        updated_by = @updatedBy,
                        updated_date = NOW()
                    WHERE record_id = @recordId
                      AND is_delete = false;";

                int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                    updateSql,
                    new NpgsqlParameter("@featuresJson", featuresJson),
                    new NpgsqlParameter("@updatedBy", userEmail),
                    new NpgsqlParameter("@recordId", recordId));

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, rows > 0 ? "Live meeting settings updated" : "No live meeting settings row found" },
                    { ApiResultKeys.RowsAffected, rows },
                    { "RecordId", recordId.ToString() },
                    { "Features", normalized }
                };
            }

            string insertSql = $@"
                INSERT INTO {schemaName}.live_meeting_settings
                    (features_json, created_by, updated_by)
                VALUES
                    (@featuresJson, @createdBy, @updatedBy)
                RETURNING record_id;";

            object inserted = await _pgSqlQueryExecutor.ScalarAsync(
                insertSql,
                new NpgsqlParameter("@featuresJson", featuresJson),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Live meeting settings saved" },
                { ApiResultKeys.ResultGuid, inserted?.ToString() ?? string.Empty },
                { "Features", normalized }
            };
        }

        private async Task<string> GetCurrentUserSchemaAsync()
        {
            string schemaFromToken = _headerTokenValidationService.GetUserSchemaName() ?? string.Empty;
            if (!string.IsNullOrWhiteSpace(schemaFromToken))
            {
                if (!Regex.IsMatch(schemaFromToken, "^[a-zA-Z0-9_]+$"))
                    throw new Exception("Invalid user schema in token.");

                await _pgSqlQueryExecutor.EnsureLiveMeetingSettingsTableAsync(schemaFromToken);
                return schemaFromToken;
            }

            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(userEmail))
                throw new Exception("Unable to resolve current user.");

            string sql = @"
                SELECT user_schema_name
                FROM livegen.user_registration
                WHERE email = @userEmail
                  AND is_delete = false
                ORDER BY id DESC
                LIMIT 1;";

            object schemaObj = await _pgSqlQueryExecutor.ScalarAsync(sql, new NpgsqlParameter("@userEmail", userEmail));
            string schemaName = schemaObj?.ToString() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(schemaName))
                throw new Exception("User schema not found.");

            if (!Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new Exception("Invalid user schema format.");

            await _pgSqlQueryExecutor.EnsureLiveMeetingSettingsTableAsync(schemaName);
            return schemaName;
        }

        private static Dictionary<string, bool> ParseFeatures(string? rawJson)
        {
            if (string.IsNullOrWhiteSpace(rawJson))
                return GetDefaultFeatures();

            try
            {
                var parsed = JsonSerializer.Deserialize<Dictionary<string, bool>>(rawJson);
                return parsed ?? GetDefaultFeatures();
            }
            catch
            {
                return GetDefaultFeatures();
            }
        }

        private static Dictionary<string, bool> NormalizeFeatures(Dictionary<string, bool>? incoming)
        {
            Dictionary<string, bool> defaults = GetDefaultFeatures();
            if (incoming == null)
                return defaults;

            foreach (string key in FeatureKeys)
            {
                if (incoming.TryGetValue(key, out bool value))
                {
                    defaults[key] = value;
                }
            }

            return defaults;
        }

        private static Dictionary<string, bool> GetDefaultFeatures()
        {
            return FeatureKeys.ToDictionary(key => key, _ => true);
        }
    }
}
