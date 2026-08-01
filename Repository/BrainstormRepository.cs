using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class BrainstormRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly IEncryptionService _encryptionService;

        public BrainstormRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService,
            IEncryptionService encryptionService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
            _encryptionService = encryptionService;
        }

        public async Task<Dictionary<string, object>> SaveIdeaAsync(BrainstormIdeaUpsertModel idea)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string boardCode = NormalizeBoardCode(idea.BoardCode);
            string title = string.IsNullOrWhiteSpace(idea.Title) ? "Untitled Idea" : idea.Title.Trim();
            string descriptionEnc = _encryptionService.Encrypt(idea.Description ?? string.Empty);
            string noteColor = string.IsNullOrWhiteSpace(idea.NoteColor) ? "#fef08a" : idea.NoteColor.Trim();
            string category = string.IsNullOrWhiteSpace(idea.Category) ? "General" : idea.Category.Trim();
            string tagsJson = JsonSerializer.Serialize((idea.Tags ?? new List<string>()).Distinct(StringComparer.OrdinalIgnoreCase).ToList());
            string kanbanStatus = NormalizeKanbanStatus(idea.KanbanStatus);
            int sortOrder = idea.SortOrder ?? 0;
            decimal? positionX = idea.PositionX;
            decimal? positionY = idea.PositionY;
            bool convertToTask = idea.ConvertToTask;

            if (Guid.TryParse(idea.RecordId, out Guid existingRecordId))
            {
                string updateSql = $@"
                    UPDATE {schemaName}.brainstorm_ideas
                    SET board_code = @boardCode,
                        title = @title,
                        description_enc = @descriptionEnc,
                        note_color = @noteColor,
                        category = @category,
                        tags_json = @tagsJson,
                        kanban_status = @kanbanStatus,
                        sort_order = @sortOrder,
                        position_x = @positionX,
                        position_y = @positionY,
                        is_task = CASE WHEN @convertToTask THEN TRUE ELSE is_task END,
                        updated_by = @updatedBy,
                        updated_date = NOW()
                    WHERE record_id = @recordId
                      AND is_delete = false;";

                int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                    updateSql,
                    new NpgsqlParameter("@boardCode", boardCode),
                    new NpgsqlParameter("@title", title),
                    new NpgsqlParameter("@descriptionEnc", descriptionEnc),
                    new NpgsqlParameter("@noteColor", noteColor),
                    new NpgsqlParameter("@category", category),
                    new NpgsqlParameter("@tagsJson", tagsJson),
                    new NpgsqlParameter("@kanbanStatus", kanbanStatus),
                    new NpgsqlParameter("@sortOrder", sortOrder),
                    new NpgsqlParameter("@positionX", (object?)positionX ?? DBNull.Value),
                    new NpgsqlParameter("@positionY", (object?)positionY ?? DBNull.Value),
                    new NpgsqlParameter("@convertToTask", convertToTask),
                    new NpgsqlParameter("@updatedBy", userEmail),
                    new NpgsqlParameter("@recordId", existingRecordId));

                if (rows > 0)
                {
                    await AppendHistoryAsync(schemaName, existingRecordId, "updated", userEmail);
                }

                return new Dictionary<string, object>
                {
                    { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                    { ApiResultKeys.ResultMessage, rows > 0 ? "Idea updated successfully" : "Idea not found" },
                    { ApiResultKeys.RowsAffected, rows },
                    { ApiResultKeys.ResultGuid, existingRecordId.ToString() }
                };
            }

            Guid fileUploadGuid = Guid.NewGuid();

            string insertSql = $@"
                INSERT INTO {schemaName}.brainstorm_ideas
                    (board_code, title, description_enc, note_color, category, tags_json, kanban_status, sort_order, position_x, position_y, is_task, file_upload_guid, created_by, updated_by)
                VALUES
                    (@boardCode, @title, @descriptionEnc, @noteColor, @category, @tagsJson, @kanbanStatus, @sortOrder, @positionX, @positionY, @isTask, @fileUploadGuid, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                insertSql,
                new NpgsqlParameter("@boardCode", boardCode),
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@descriptionEnc", descriptionEnc),
                new NpgsqlParameter("@noteColor", noteColor),
                new NpgsqlParameter("@category", category),
                new NpgsqlParameter("@tagsJson", tagsJson),
                new NpgsqlParameter("@kanbanStatus", kanbanStatus),
                new NpgsqlParameter("@sortOrder", sortOrder),
                new NpgsqlParameter("@positionX", (object?)positionX ?? DBNull.Value),
                new NpgsqlParameter("@positionY", (object?)positionY ?? DBNull.Value),
                new NpgsqlParameter("@isTask", convertToTask),
                new NpgsqlParameter("@fileUploadGuid", fileUploadGuid),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            Guid createdId = Guid.TryParse(result?.ToString(), out Guid parsedId) ? parsedId : Guid.Empty;
            if (createdId != Guid.Empty)
            {
                await AppendHistoryAsync(schemaName, createdId, "created", userEmail);
            }

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Idea created successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty },
                { "fileUploadGuid", fileUploadGuid.ToString() }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListIdeasAsync(BrainstormSearchModel? search = null)
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    board_code,
                    title,
                    description_enc,
                    note_color,
                    category,
                    tags_json,
                    kanban_status,
                    sort_order,
                    position_x,
                    position_y,
                    votes_count,
                    comments_count,
                    is_task,
                    file_upload_guid,
                    created_by,
                    created_date,
                    updated_by,
                    updated_date
                FROM {schemaName}.brainstorm_ideas
                WHERE is_delete = false
                  AND (@boardCode = '' OR board_code = @boardCode)
                  AND (@category = '' OR category ILIKE @category)
                  AND (@kanbanStatus = '' OR kanban_status = @kanbanStatus)
                  AND (
                        @searchQuery = ''
                        OR title ILIKE @searchQuery
                        OR description_enc ILIKE @searchQuery
                        OR category ILIKE @searchQuery
                        OR tags_json ILIKE @searchQuery
                  )
                  AND (
                        @tag = ''
                        OR tags_json ILIKE @tag
                  )
                ORDER BY sort_order ASC, updated_date DESC, created_date DESC;";

            string boardCode = NormalizeBoardCode(search?.BoardCode);

            string categoryFilter = string.IsNullOrWhiteSpace(search?.Category) ? string.Empty : search.Category.Trim();
            string kanbanFilter = string.IsNullOrWhiteSpace(search?.KanbanStatus) ? string.Empty : NormalizeKanbanStatus(search.KanbanStatus);
            string textQuery = string.IsNullOrWhiteSpace(search?.Query) ? string.Empty : $"%{search.Query.Trim()}%";
            string tagFilter = string.IsNullOrWhiteSpace(search?.Tag) ? string.Empty : $"%{search.Tag.Trim()}%";

            List<Dictionary<string, object>> ideas = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@boardCode", boardCode),
                new NpgsqlParameter("@category", string.IsNullOrWhiteSpace(categoryFilter) ? string.Empty : categoryFilter),
                new NpgsqlParameter("@kanbanStatus", kanbanFilter),
                new NpgsqlParameter("@searchQuery", textQuery),
                new NpgsqlParameter("@tag", tagFilter));

            foreach (Dictionary<string, object> idea in ideas)
            {
                string encrypted = idea.TryGetValue("DescriptionEnc", out object? encObj)
                    ? encObj?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(encrypted))
                {
                    try
                    {
                        idea["Description"] = _encryptionService.Decrypt(encrypted);
                    }
                    catch
                    {
                        idea["Description"] = string.Empty;
                    }
                }
                else
                {
                    idea["Description"] = string.Empty;
                }

                string tagsRaw = idea.TryGetValue("TagsJson", out object? tagsObj)
                    ? tagsObj?.ToString() ?? "[]"
                    : "[]";

                try
                {
                    idea["Tags"] = JsonSerializer.Deserialize<List<string>>(tagsRaw) ?? new List<string>();
                }
                catch
                {
                    idea["Tags"] = new List<string>();
                }

                idea.Remove("DescriptionEnc");
            }

            return ideas;
        }

        public async Task<Dictionary<string, object>> DeleteIdeaAsync(Guid ideaRecordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string sql = $@"
                UPDATE {schemaName}.brainstorm_ideas
                SET is_delete = true,
                    is_active = false,
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", ideaRecordId));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Idea deleted successfully" : "Idea not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<Dictionary<string, object>> AddCommentAsync(Guid ideaRecordId, BrainstormIdeaCommentCreateModel comment)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string commentEnc = _encryptionService.Encrypt(comment.CommentText?.Trim() ?? string.Empty);

            string sql = $@"
                INSERT INTO {schemaName}.brainstorm_comments
                    (idea_record_id, comment_text_enc, created_by, updated_by)
                VALUES
                    (@ideaRecordId, @commentTextEnc, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId),
                new NpgsqlParameter("@commentTextEnc", commentEnc),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            string updateCountSql = $@"
                UPDATE {schemaName}.brainstorm_ideas
                SET comments_count = comments_count + 1,
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @ideaRecordId
                  AND is_delete = false;";

            await _pgSqlQueryExecutor.ExecuteAsync(
                updateCountSql,
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@ideaRecordId", ideaRecordId));

            await CreateNotificationsForIdeaAsync(schemaName, ideaRecordId, $"New comment on idea by {userEmail}", userEmail);
            await AppendHistoryAsync(schemaName, ideaRecordId, "comment_added", userEmail);

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Comment added successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListCommentsAsync(Guid ideaRecordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    idea_record_id,
                    comment_text_enc,
                    created_by,
                    created_date,
                    updated_date
                FROM {schemaName}.brainstorm_comments
                WHERE idea_record_id = @ideaRecordId
                  AND is_delete = false
                ORDER BY created_date ASC;";

            List<Dictionary<string, object>> comments = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId));

            foreach (Dictionary<string, object> row in comments)
            {
                string encrypted = row.TryGetValue("CommentTextEnc", out object? encObj)
                    ? encObj?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(encrypted))
                {
                    try
                    {
                        row["CommentText"] = _encryptionService.Decrypt(encrypted);
                    }
                    catch
                    {
                        row["CommentText"] = string.Empty;
                    }
                }
                else
                {
                    row["CommentText"] = string.Empty;
                }

                row.Remove("CommentTextEnc");
            }

            return comments;
        }

        public async Task<Dictionary<string, object>> CastVoteAsync(Guid ideaRecordId, bool upvote)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            short voteValue = upvote ? (short)1 : (short)-1;

            string upsertVoteSql = $@"
                INSERT INTO {schemaName}.brainstorm_votes
                    (idea_record_id, voted_by, vote_value, created_date, updated_date)
                VALUES
                    (@ideaRecordId, @votedBy, @voteValue, NOW(), NOW())
                ON CONFLICT (idea_record_id, voted_by)
                DO UPDATE SET vote_value = @voteValue,
                              updated_date = NOW();";

            await _pgSqlQueryExecutor.ExecuteAsync(
                upsertVoteSql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId),
                new NpgsqlParameter("@votedBy", userEmail),
                new NpgsqlParameter("@voteValue", voteValue));

            string refreshVoteCountSql = $@"
                UPDATE {schemaName}.brainstorm_ideas
                SET votes_count = COALESCE((
                        SELECT SUM(v.vote_value)
                        FROM {schemaName}.brainstorm_votes v
                        WHERE v.idea_record_id = @ideaRecordId
                    ), 0),
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @ideaRecordId
                  AND is_delete = false
                RETURNING votes_count;";

            object? votesCount = await _pgSqlQueryExecutor.ScalarAsync(
                refreshVoteCountSql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId),
                new NpgsqlParameter("@updatedBy", userEmail));

            await CreateNotificationsForIdeaAsync(schemaName, ideaRecordId, $"Vote updated by {userEmail}", userEmail);
            await AppendHistoryAsync(schemaName, ideaRecordId, "vote_updated", userEmail);

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Vote updated successfully" },
                { "votesCount", votesCount == null ? 0 : Convert.ToInt32(votesCount) }
            };
        }

        public async Task<Dictionary<string, object>> ConvertToTaskAsync(Guid ideaRecordId, string? kanbanStatus)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string status = NormalizeKanbanStatus(kanbanStatus);

            string sql = $@"
                UPDATE {schemaName}.brainstorm_ideas
                SET is_task = true,
                    kanban_status = @kanbanStatus,
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@kanbanStatus", status),
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", ideaRecordId));

            if (rows > 0)
            {
                await AppendHistoryAsync(schemaName, ideaRecordId, "converted_to_task", userEmail);
            }

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Idea converted to task" : "Idea not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListNotificationsAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;

            string sql = $@"
                SELECT
                    record_id,
                    idea_record_id,
                    message_enc,
                    is_read,
                    created_date,
                    updated_date
                FROM {schemaName}.brainstorm_notifications
                WHERE user_email = @userEmail
                ORDER BY is_read ASC, created_date DESC
                LIMIT 200;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@userEmail", userEmail));

            foreach (Dictionary<string, object> row in rows)
            {
                string encrypted = row.TryGetValue("MessageEnc", out object? encObj)
                    ? encObj?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(encrypted))
                {
                    try
                    {
                        row["Message"] = _encryptionService.Decrypt(encrypted);
                    }
                    catch
                    {
                        row["Message"] = string.Empty;
                    }
                }
                else
                {
                    row["Message"] = string.Empty;
                }

                row.Remove("MessageEnc");
            }

            return rows;
        }

        public async Task<Dictionary<string, object>> MarkNotificationAsReadAsync(Guid notificationRecordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? string.Empty;

            string sql = $@"
                UPDATE {schemaName}.brainstorm_notifications
                SET is_read = true,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND user_email = @userEmail;";

            int rows = await _pgSqlQueryExecutor.ExecuteAsync(
                sql,
                new NpgsqlParameter("@recordId", notificationRecordId),
                new NpgsqlParameter("@userEmail", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Notification marked as read" : "Notification not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<List<Dictionary<string, object>>> GetIdeaHistoryAsync(Guid ideaRecordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    idea_record_id,
                    action_type,
                    snapshot_json_enc,
                    action_by,
                    created_date
                FROM {schemaName}.brainstorm_history
                WHERE idea_record_id = @ideaRecordId
                ORDER BY created_date DESC
                LIMIT 100;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QueryListAsync(
                sql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId));

            foreach (Dictionary<string, object> row in rows)
            {
                string encrypted = row.TryGetValue("SnapshotJsonEnc", out object? encObj)
                    ? encObj?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(encrypted))
                {
                    try
                    {
                        row["SnapshotJson"] = _encryptionService.Decrypt(encrypted);
                    }
                    catch
                    {
                        row["SnapshotJson"] = "{}";
                    }
                }
                else
                {
                    row["SnapshotJson"] = "{}";
                }

                row.Remove("SnapshotJsonEnc");
            }

            return rows;
        }

        public async Task<(byte[] Content, string FileName)> ExportBoardAsync(string? boardCode)
        {
            BrainstormSearchModel model = new BrainstormSearchModel
            {
                BoardCode = NormalizeBoardCode(boardCode)
            };

            List<Dictionary<string, object>> ideas = await ListIdeasAsync(model);

            var payload = new
            {
                version = "1.0",
                boardCode = NormalizeBoardCode(boardCode),
                exportedAtUtc = DateTime.UtcNow,
                ideas
            };

            string json = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
            byte[] content = Encoding.UTF8.GetBytes(json);
            string fileName = $"brainstorm-board-{DateTime.UtcNow:yyyyMMddHHmmss}.json";
            return (content, fileName);
        }

        private async Task AppendHistoryAsync(string schemaName, Guid ideaRecordId, string actionType, string userEmail)
        {
            string snapshotSql = $@"
                SELECT
                    record_id,
                    board_code,
                    title,
                    description_enc,
                    note_color,
                    category,
                    tags_json,
                    kanban_status,
                    sort_order,
                    position_x,
                    position_y,
                    votes_count,
                    comments_count,
                    is_task,
                    updated_by,
                    updated_date
                FROM {schemaName}.brainstorm_ideas
                WHERE record_id = @ideaRecordId
                LIMIT 1;";

            List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QuerySingleAsync(
                snapshotSql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId));

            Dictionary<string, object>? current = rows.FirstOrDefault();
            if (current == null)
                return;

            string descriptionEnc = current.TryGetValue("DescriptionEnc", out object? descObj)
                ? descObj?.ToString() ?? string.Empty
                : string.Empty;

            string description = string.Empty;
            if (!string.IsNullOrWhiteSpace(descriptionEnc))
            {
                try
                {
                    description = _encryptionService.Decrypt(descriptionEnc);
                }
                catch
                {
                    description = string.Empty;
                }
            }

            var snapshot = new
            {
                recordId = current.TryGetValue("RecordId", out object? rid) ? rid?.ToString() ?? string.Empty : string.Empty,
                boardCode = current.TryGetValue("BoardCode", out object? b) ? b?.ToString() ?? string.Empty : string.Empty,
                title = current.TryGetValue("Title", out object? t) ? t?.ToString() ?? string.Empty : string.Empty,
                description,
                noteColor = current.TryGetValue("NoteColor", out object? c) ? c?.ToString() ?? string.Empty : string.Empty,
                category = current.TryGetValue("Category", out object? cat) ? cat?.ToString() ?? string.Empty : string.Empty,
                tagsJson = current.TryGetValue("TagsJson", out object? tags) ? tags?.ToString() ?? "[]" : "[]",
                kanbanStatus = current.TryGetValue("KanbanStatus", out object? ks) ? ks?.ToString() ?? string.Empty : string.Empty,
                sortOrder = current.TryGetValue("SortOrder", out object? so) ? so : 0,
                positionX = current.TryGetValue("PositionX", out object? px) ? px : null,
                positionY = current.TryGetValue("PositionY", out object? py) ? py : null,
                votesCount = current.TryGetValue("VotesCount", out object? vc) ? vc : 0,
                commentsCount = current.TryGetValue("CommentsCount", out object? cc) ? cc : 0,
                isTask = current.TryGetValue("IsTask", out object? it) && it != null && Convert.ToBoolean(it),
                updatedBy = current.TryGetValue("UpdatedBy", out object? ub) ? ub?.ToString() ?? string.Empty : string.Empty,
                updatedDate = current.TryGetValue("UpdatedDate", out object? ud) ? ud : null
            };

            string snapshotEnc = _encryptionService.Encrypt(JsonSerializer.Serialize(snapshot));

            string insertSql = $@"
                INSERT INTO {schemaName}.brainstorm_history
                    (idea_record_id, action_type, snapshot_json_enc, action_by)
                VALUES
                    (@ideaRecordId, @actionType, @snapshotJsonEnc, @actionBy);";

            await _pgSqlQueryExecutor.ExecuteAsync(
                insertSql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId),
                new NpgsqlParameter("@actionType", actionType),
                new NpgsqlParameter("@snapshotJsonEnc", snapshotEnc),
                new NpgsqlParameter("@actionBy", userEmail));
        }

        private async Task CreateNotificationsForIdeaAsync(string schemaName, Guid ideaRecordId, string message, string actorEmail)
        {
            string recipientsSql = $@"
                SELECT DISTINCT created_by
                FROM {schemaName}.brainstorm_ideas
                WHERE record_id = @ideaRecordId
                  AND is_delete = false
                UNION
                SELECT DISTINCT created_by
                FROM {schemaName}.brainstorm_comments
                WHERE idea_record_id = @ideaRecordId
                  AND is_delete = false;";

            List<Dictionary<string, object>> recipients = await _pgSqlQueryExecutor.QueryListAsync(
                recipientsSql,
                new NpgsqlParameter("@ideaRecordId", ideaRecordId));

            List<string> emails = recipients
                .Select(x => x.TryGetValue("CreatedBy", out object? emailObj) ? emailObj?.ToString() ?? string.Empty : string.Empty)
                .Where(x => !string.IsNullOrWhiteSpace(x) && !string.Equals(x, actorEmail, StringComparison.OrdinalIgnoreCase))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (emails.Count == 0)
                return;

            string encryptedMessage = _encryptionService.Encrypt(message);
            foreach (string email in emails)
            {
                string insertSql = $@"
                    INSERT INTO {schemaName}.brainstorm_notifications
                        (user_email, idea_record_id, message_enc, is_read, created_date, updated_date)
                    VALUES
                        (@userEmail, @ideaRecordId, @messageEnc, false, NOW(), NOW());";

                await _pgSqlQueryExecutor.ExecuteAsync(
                    insertSql,
                    new NpgsqlParameter("@userEmail", email),
                    new NpgsqlParameter("@ideaRecordId", ideaRecordId),
                    new NpgsqlParameter("@messageEnc", encryptedMessage));
            }
        }

        private string NormalizeKanbanStatus(string? value)
        {
            string raw = (value ?? string.Empty).Trim().ToLowerInvariant();
            if (raw is "todo" or "to do")
                return "todo";
            if (raw is "in progress" or "doing")
                return "in_progress";
            if (raw is "done" or "completed")
                return "done";
            if (raw is "review")
                return "review";
            if (raw is "backlog")
                return "backlog";
            return string.IsNullOrWhiteSpace(raw) ? "backlog" : raw.Replace(' ', '_');
        }

        private string NormalizeBoardCode(string? boardCode)
        {
            string code = string.IsNullOrWhiteSpace(boardCode) ? "default_board" : boardCode.Trim().ToLowerInvariant();
            code = Regex.Replace(code, "[^a-z0-9_-]", "_");
            return string.IsNullOrWhiteSpace(code) ? "default_board" : code;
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

            await _pgSqlQueryExecutor.EnsureBrainstormTablesAsync(schemaName);
            return schemaName;
        }
    }
}
