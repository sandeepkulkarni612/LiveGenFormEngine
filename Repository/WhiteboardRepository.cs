using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class WhiteboardRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly IEncryptionService _encryptionService;

        public WhiteboardRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService,
            IEncryptionService encryptionService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
            _encryptionService = encryptionService;
        }

        public async Task<Dictionary<string, object>> SaveBoardAsync(WhiteboardUpsertModel board)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string title = string.IsNullOrWhiteSpace(board.Title) ? "Untitled Whiteboard" : board.Title.Trim();
            string backgroundColor = string.IsNullOrWhiteSpace(board.BackgroundColor) ? "#ffffff" : board.BackgroundColor.Trim();
            string boardDataJson = board.BoardDataJson ?? "{}";
            string encryptedBoardJson = _encryptionService.Encrypt(boardDataJson);

            if (Guid.TryParse(board.RecordId, out Guid recordId))
            {
                string updateSql = $@"
                    UPDATE {schemaName}.whiteboards
                    SET title = @title,
                        board_data_enc = @boardDataEnc,
                        background_color = @backgroundColor,
                        updated_by = @updatedBy,
                        updated_date = NOW()
                    WHERE record_id = @recordId
                      AND is_delete = false;";

                int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                    updateSql,
                    new NpgsqlParameter("@title", title),
                    new NpgsqlParameter("@boardDataEnc", encryptedBoardJson),
                    new NpgsqlParameter("@backgroundColor", backgroundColor),
                    new NpgsqlParameter("@updatedBy", userEmail),
                    new NpgsqlParameter("@recordId", recordId));

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, rows > 0 ? "Whiteboard updated successfully" : "Whiteboard not found" },
                    { ApiResultKeys.RowsAffected, rows },
                    { ApiResultKeys.ResultGuid, recordId.ToString() }
                };
            }

            string insertSql = $@"
                INSERT INTO {schemaName}.whiteboards
                    (title, board_data_enc, background_color, created_by, updated_by)
                VALUES
                    (@title, @boardDataEnc, @backgroundColor, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                insertSql,
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@boardDataEnc", encryptedBoardJson),
                new NpgsqlParameter("@backgroundColor", backgroundColor),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Whiteboard created successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListBoardsAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    title,
                    background_color,
                    created_date,
                    updated_date
                FROM {schemaName}.whiteboards
                WHERE is_delete = false
                ORDER BY updated_date DESC, created_date DESC;";

            return await _pgSqlQueryExecutor.QueryListAsync(sql);
        }

        public async Task<Dictionary<string, object>?> GetBoardByIdAsync(Guid recordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    title,
                    board_data_enc,
                    background_color,
                    created_date,
                    updated_date
                FROM {schemaName}.whiteboards
                WHERE record_id = @recordId
                  AND is_delete = false
                LIMIT 1;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QuerySingleAsync(
                sql,
                new NpgsqlParameter("@recordId", recordId));

            Dictionary<string, object>? board = rows.FirstOrDefault();
            if (board == null)
                return null;

            string cipherText = board.TryGetValue("BoardDataEnc", out object? encryptedValue)
                ? encryptedValue?.ToString() ?? string.Empty
                : string.Empty;

            if (!string.IsNullOrWhiteSpace(cipherText))
            {
                try
                {
                    board["BoardDataJson"] = _encryptionService.Decrypt(cipherText);
                }
                catch
                {
                    board["BoardDataJson"] = "{}";
                }
            }
            else
            {
                board["BoardDataJson"] = "{}";
            }

            board.Remove("BoardDataEnc");
            return board;
        }

        public async Task<Dictionary<string, object>> DeleteBoardAsync(Guid recordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string sql = $@"
                UPDATE {schemaName}.whiteboards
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
                { ApiResultKeys.ResultMessage, rows > 0 ? "Whiteboard deleted successfully" : "Whiteboard not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<Dictionary<string, object>> AddCommentAsync(Guid boardRecordId, WhiteboardCommentCreateModel comment)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string commentText = comment.CommentText?.Trim() ?? string.Empty;
            string encryptedComment = _encryptionService.Encrypt(commentText);

            string sql = $@"
                INSERT INTO {schemaName}.whiteboard_comments
                    (board_record_id, comment_text_enc, x_axis, y_axis, created_by, updated_by)
                VALUES
                    (@boardRecordId, @commentTextEnc, @xAxis, @yAxis, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@boardRecordId", boardRecordId),
                new NpgsqlParameter("@commentTextEnc", encryptedComment),
                new NpgsqlParameter("@xAxis", (object?)comment.X ?? DBNull.Value),
                new NpgsqlParameter("@yAxis", (object?)comment.Y ?? DBNull.Value),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Comment added successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListCommentsAsync(Guid boardRecordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    board_record_id,
                    comment_text_enc,
                    x_axis,
                    y_axis,
                    created_by,
                    created_date,
                    updated_date
                FROM {schemaName}.whiteboard_comments
                WHERE board_record_id = @boardRecordId
                  AND is_delete = false
                ORDER BY created_date ASC;";

            List<Dictionary<string, object>> comments = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@boardRecordId", boardRecordId));

            foreach (Dictionary<string, object> comment in comments)
            {
                string cipherText = comment.TryGetValue("CommentTextEnc", out object? encryptedValue)
                    ? encryptedValue?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(cipherText))
                {
                    try
                    {
                        comment["CommentText"] = _encryptionService.Decrypt(cipherText);
                    }
                    catch
                    {
                        comment["CommentText"] = string.Empty;
                    }
                }
                else
                {
                    comment["CommentText"] = string.Empty;
                }

                comment.Remove("CommentTextEnc");
            }

            return comments;
        }

        private async Task<string> GetCurrentUserSchemaAsync()
        {
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(userEmail))
                throw new UnauthorizedAccessException("User email not found in token.");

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

            if (string.IsNullOrWhiteSpace(schemaName))
                throw new Exception("User schema not found.");

            if (!Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                throw new Exception("Invalid schema name detected.");

            await _pgSqlQueryExecutor.EnsureWhiteboardTablesAsync(schemaName);
            return schemaName;
        }
    }
}
