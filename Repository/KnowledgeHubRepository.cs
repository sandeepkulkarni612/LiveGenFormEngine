using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Repository
{
    public class KnowledgeHubRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        private readonly IEncryptionService _encryptionService;

        public KnowledgeHubRepository(
            PgSqlQueryExecutor pgSqlQueryExecutor,
            IHeaderTokenValidationService headerTokenValidationService,
            IEncryptionService encryptionService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
            _encryptionService = encryptionService;
        }

        public async Task<Dictionary<string, object>> AddArticleAsync(KnowledgeHubArticleUpsertModel article)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string title = string.IsNullOrWhiteSpace(article.Title) ? "Untitled Article" : article.Title.Trim();
            string category = string.IsNullOrWhiteSpace(article.Category) ? "General" : article.Category.Trim();
            string contentHtmlEnc = _encryptionService.Encrypt(article.ContentHtml ?? string.Empty);
            string excerpt = string.IsNullOrWhiteSpace(article.Excerpt) ? string.Empty : article.Excerpt.Trim();
            Guid fileUploadGuid = Guid.NewGuid();

            string sql = $@"
                INSERT INTO {schemaName}.knowledge_hub_articles
                    (title, category, content_html_enc, excerpt, file_upload_guid, created_by, updated_by)
                VALUES
                    (@title, @category, @contentHtmlEnc, @excerpt, @fileUploadGuid, @createdBy, @updatedBy)
                RETURNING record_id;";

            object result = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@category", (object?)category ?? DBNull.Value),
                new NpgsqlParameter("@contentHtmlEnc", contentHtmlEnc),
                new NpgsqlParameter("@excerpt", (object?)excerpt ?? DBNull.Value),
                new NpgsqlParameter("@fileUploadGuid", fileUploadGuid),
                new NpgsqlParameter("@createdBy", userEmail),
                new NpgsqlParameter("@updatedBy", userEmail));

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, ResultStatus.Success.ToString() },
                { ApiResultKeys.ResultMessage, "Knowledge article created successfully" },
                { ApiResultKeys.ResultGuid, result?.ToString() ?? string.Empty },
                { "fileUploadGuid", fileUploadGuid.ToString() }
            };
        }

        public async Task<Dictionary<string, object>> UpdateArticleAsync(Guid recordId, KnowledgeHubArticleUpsertModel article)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";
            string title = string.IsNullOrWhiteSpace(article.Title) ? "Untitled Article" : article.Title.Trim();
            string category = string.IsNullOrWhiteSpace(article.Category) ? "General" : article.Category.Trim();
            string contentHtmlEnc = _encryptionService.Encrypt(article.ContentHtml ?? string.Empty);
            string excerpt = string.IsNullOrWhiteSpace(article.Excerpt) ? string.Empty : article.Excerpt.Trim();
            Guid fileUploadGuid = Guid.NewGuid();

            string sql = $@"
                UPDATE {schemaName}.knowledge_hub_articles
                SET title = @title,
                    category = @category,
                    content_html_enc = @contentHtmlEnc,
                    excerpt = @excerpt,
                    file_upload_guid = COALESCE(file_upload_guid, @fileUploadGuid),
                    updated_by = @updatedBy,
                    updated_date = NOW()
                WHERE record_id = @recordId
                  AND is_delete = false
                RETURNING file_upload_guid;";

            object? updatedGuid = await _pgSqlQueryExecutor.ScalarAsync(
                sql,
                new NpgsqlParameter("@title", title),
                new NpgsqlParameter("@category", (object?)category ?? DBNull.Value),
                new NpgsqlParameter("@contentHtmlEnc", contentHtmlEnc),
                new NpgsqlParameter("@excerpt", (object?)excerpt ?? DBNull.Value),
                new NpgsqlParameter("@fileUploadGuid", fileUploadGuid),
                new NpgsqlParameter("@updatedBy", userEmail),
                new NpgsqlParameter("@recordId", recordId));

            int rows = updatedGuid != null ? 1 : 0;

            return new Dictionary<string, object>
            {
                { ApiResultKeys.ResultStatus, rows > 0 ? ResultStatus.Success.ToString() : ResultStatus.Error.ToString() },
                { ApiResultKeys.ResultMessage, rows > 0 ? "Knowledge article updated successfully" : "Knowledge article not found" },
                { ApiResultKeys.RowsAffected, rows },
                { "fileUploadGuid", updatedGuid?.ToString() ?? string.Empty }
            };
        }

        public async Task<Dictionary<string, object>> DeleteArticleAsync(Guid recordId)
        {
            string schemaName = await GetCurrentUserSchemaAsync();
            string userEmail = _headerTokenValidationService.GetUserEmail() ?? "System";

            string sql = $@"
                UPDATE {schemaName}.knowledge_hub_articles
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
                { ApiResultKeys.ResultMessage, rows > 0 ? "Knowledge article deleted successfully" : "Knowledge article not found" },
                { ApiResultKeys.RowsAffected, rows }
            };
        }

        public async Task<List<Dictionary<string, object>>> ListArticlesAsync()
        {
            string schemaName = await GetCurrentUserSchemaAsync();

            string sql = $@"
                SELECT
                    record_id,
                    title,
                    category,
                    content_html_enc,
                    excerpt,
                    file_upload_guid,
                    created_date,
                    updated_date
                FROM {schemaName}.knowledge_hub_articles
                WHERE is_delete = false
                ORDER BY updated_date DESC, created_date DESC;";

            List<Dictionary<string, object>> articles = await _pgSqlQueryExecutor.QueryListAsync(sql);

            foreach (Dictionary<string, object> article in articles)
            {
                string cipherText = article.TryGetValue("ContentHtmlEnc", out object? encryptedValue)
                    ? encryptedValue?.ToString() ?? string.Empty
                    : string.Empty;

                if (!string.IsNullOrWhiteSpace(cipherText))
                {
                    try
                    {
                        article["ContentHtml"] = _encryptionService.Decrypt(cipherText);
                    }
                    catch
                    {
                        article["ContentHtml"] = string.Empty;
                    }
                }
                else
                {
                    article["ContentHtml"] = string.Empty;
                }

                article.Remove("ContentHtmlEnc");
            }

            return articles;
        }

        public async Task<Dictionary<string, object>?> GetPublicArticleByIdAsync(Guid recordId)
        {
            const string schemaSql = @"
                SELECT DISTINCT user_schema_name
                FROM livegen.user_registration
                WHERE is_delete = false
                  AND COALESCE(user_schema_name, '') <> '';";

            List<Dictionary<string, object>> schemas = await _pgSqlQueryExecutor.QueryListAsync(schemaSql);

            foreach (Dictionary<string, object> row in schemas)
            {
                string schemaName = row.TryGetValue("UserSchemaName", out object? schemaObj)
                    ? schemaObj?.ToString() ?? string.Empty
                    : string.Empty;

                if (string.IsNullOrWhiteSpace(schemaName) || !Regex.IsMatch(schemaName, "^[a-zA-Z0-9_]+$"))
                    continue;

                string articleSql = $@"
                    SELECT
                        record_id,
                        title,
                        category,
                        content_html_enc,
                        excerpt,
                        created_date,
                        updated_date
                    FROM {schemaName}.knowledge_hub_articles
                    WHERE record_id = @recordId
                      AND is_delete = false
                    LIMIT 1;";

                try
                {
                    List<Dictionary<string, object>> rows = await _pgSqlQueryExecutor.QuerySingleAsync(
                        articleSql,
                        new NpgsqlParameter("@recordId", recordId));

                    Dictionary<string, object>? article = rows.FirstOrDefault();
                    if (article == null)
                        continue;

                    string cipherText = article.TryGetValue("ContentHtmlEnc", out object? encryptedValue)
                        ? encryptedValue?.ToString() ?? string.Empty
                        : string.Empty;

                    if (!string.IsNullOrWhiteSpace(cipherText))
                    {
                        try
                        {
                            article["ContentHtml"] = _encryptionService.Decrypt(cipherText);
                        }
                        catch
                        {
                            article["ContentHtml"] = string.Empty;
                        }
                    }
                    else
                    {
                        article["ContentHtml"] = string.Empty;
                    }

                    article.Remove("ContentHtmlEnc");
                    return article;
                }
                catch
                {
                    // Ignore missing/invalid schema tables and continue searching.
                }
            }

            return null;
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

            await _pgSqlQueryExecutor.EnsureKnowledgeHubTableAsync(schemaName);
            return schemaName;
        }
    }
}
