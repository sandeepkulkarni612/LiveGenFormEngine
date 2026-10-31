using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using Npgsql;
using System.Data;
using System.Diagnostics;

namespace LiveGenFormEngineServer.Repositories
{
    public interface IFormCSSRepository
    {
        Task<List<Dictionary<string, object>>> GetListOfAllFormNamesRepository();
        Task<List<Dictionary<string, object>>> GetFormDesignCssRepository(string formCode);
        Task<List<Dictionary<string, object>>> GetFormCssGridSettingViewRepository(string formCode);
        Task<List<Dictionary<string, object>>> GetFormCssByRecordIdRepository(string recordId);
    }

}

public class FormCSSRepository : IFormCSSRepository
{
    private readonly string _connectionString;
    private readonly IHeaderTokenValidationService _headerTokenValidationService;
    private readonly DataConversionHelper _dataConversionHelper;
    private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
    //private readonly IHttpContextAccessor _httpContextAccessor; // Add this field to hold the HttpContext
    string errorMessage = "";

    public FormCSSRepository(SqlConnectionService sqlConnectionService, IHeaderTokenValidationService headerTokenValidationService,
                             DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor)
    {
        _connectionString = sqlConnectionService.GetConnectionString();
        _headerTokenValidationService = headerTokenValidationService;
        _dataConversionHelper = dataConversionHelper;
        _pgSqlQueryExecutor = pgSqlQueryExecutor;
        // _httpContextAccessor = httpContextAccessor; // Assign the injected HttpContext
    }

    public async Task<List<Dictionary<string, object>>> GetListOfAllFormNamesRepository()
    {
        try
        {
            string? userEmail = _headerTokenValidationService.GetUserEmail();
            string? userSchemaName = _headerTokenValidationService.GetUserSchemaName();

            if (string.IsNullOrWhiteSpace(userEmail))
            {
                return new List<Dictionary<string, object>>();
            }

            if (userEmail.Contains("livegenformengine"))
            {
                userEmail = await _pgSqlQueryExecutor.GetTableColumnSingleValue("UserRegistration", "CreatedBy", "Email", userEmail);
            }

            await _pgSqlQueryExecutor.ExecuteAsync(@"
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS ""group"" VARCHAR(120) NULL;
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS sortorder INTEGER NULL;
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS ai_suggest_button_css TEXT NULL;
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS add_new_record_using_qr_button_css TEXT NULL;
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_page_orientation VARCHAR(20) NOT NULL DEFAULT 'Portrait';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_header_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_organization_name_color VARCHAR(7) NOT NULL DEFAULT '#E53935';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_header_text_color VARCHAR(7) NOT NULL DEFAULT '#1976D2';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_header_contact_color VARCHAR(7) NOT NULL DEFAULT '#212121';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_title_color VARCHAR(7) NOT NULL DEFAULT '#2196F3';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_title_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_content_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_table_header_background VARCHAR(7) NOT NULL DEFAULT '#EEEEEE';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_table_header_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_border_color VARCHAR(7) NOT NULL DEFAULT '#E0E0E0';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_body_text_color VARCHAR(7) NOT NULL DEFAULT '#000000';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_footer_background VARCHAR(7) NOT NULL DEFAULT '#BDBDBD';
                ALTER TABLE livegen.form_css
                ADD COLUMN IF NOT EXISTS report_footer_text_color VARCHAR(7) NOT NULL DEFAULT '#B71C1C';

                UPDATE livegen.form_css
                SET report_header_background = '#BDBDBD'
                WHERE report_header_background = '#E2E8F0';
                UPDATE livegen.form_css
                SET report_organization_name_color = '#E53935'
                WHERE report_organization_name_color IS NULL;
                UPDATE livegen.form_css
                SET report_header_text_color = '#1976D2'
                WHERE report_header_text_color = '#0F172A';
                UPDATE livegen.form_css
                SET report_header_contact_color = '#212121'
                WHERE report_header_contact_color IS NULL;
                UPDATE livegen.form_css
                SET report_title_color = '#2196F3'
                WHERE report_title_color = '#2563EB';
                UPDATE livegen.form_css
                SET report_title_background = '#BDBDBD'
                WHERE report_title_background IS NULL;
                UPDATE livegen.form_css
                SET report_content_background = '#EEEEEE'
                WHERE report_content_background = '#F1F5F9';
                UPDATE livegen.form_css
                SET report_table_header_background = '#EEEEEE'
                WHERE report_table_header_background IN ('#DBEAFE', '#FFFFFF');
                UPDATE livegen.form_css
                SET report_table_header_text_color = '#000000'
                WHERE report_table_header_text_color = '#1E3A8A';
                UPDATE livegen.form_css
                SET report_border_color = '#E0E0E0'
                WHERE report_border_color = '#CBD5E1';
                UPDATE livegen.form_css
                SET report_body_text_color = '#000000'
                WHERE report_body_text_color = '#334155';
                UPDATE livegen.form_css
                SET report_footer_background = '#BDBDBD'
                WHERE report_footer_background = '#E2E8F0';
                UPDATE livegen.form_css
                SET report_footer_text_color = '#B71C1C'
                WHERE report_footer_text_color = '#B91C1C';

                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM information_schema.columns
                        WHERE table_schema = 'livegen'
                          AND table_name = 'form_css'
                          AND column_name = 'group_key'
                    ) THEN
                        EXECUTE $copy$
                            UPDATE livegen.form_css
                            SET ""group"" = NULLIF(BTRIM(group_key), '')
                            WHERE NULLIF(BTRIM(""group""), '') IS NULL
                              AND NULLIF(BTRIM(group_key), '') IS NOT NULL
                        $copy$;
                    END IF;
                END $$;
            ");

                        if (string.IsNullOrWhiteSpace(userSchemaName))
                        {
                                userSchemaName = await _pgSqlQueryExecutor.GetTableColumnSingleValue("UserRegistration", "UserSchemaName", "Email", userEmail);
                        }

                        if (!string.IsNullOrWhiteSpace(userSchemaName))
                        {
                                string schemaScopedSql = @"SELECT f.*, c.session_time_in_minute, 'section' AS type, 'vertical' AS layout
                                                                                    FROM livegen.form_css f
                                                                                    LEFT JOIN livegen.client c ON f.client_code = c.client_code
                                                                                    WHERE f.is_active = true
                                                                                        AND COALESCE(f.is_delete, false) = false
                                                                                        AND EXISTS (
                                                                                                SELECT 1
                                                                                                FROM livegen.user_registration ur
                                                                                                WHERE LOWER(TRIM(COALESCE(ur.email, ''))) = LOWER(TRIM(COALESCE(f.created_by, '')))
                                                                                                    AND LOWER(TRIM(COALESCE(ur.user_schema_name, ''))) = LOWER(TRIM(@userSchemaName))
                                                                                                    AND COALESCE(ur.is_delete, false) = false
                                                                                        )
                                                                                    ORDER BY f.id ASC;";

                                return await _pgSqlQueryExecutor.QueryListAsync(
                                        schemaScopedSql,
                                        new NpgsqlParameter("@userSchemaName", userSchemaName)
                                );
                        }

                        string fallbackSql = @"SELECT f.*, c.session_time_in_minute, 'section' AS type, 'vertical' AS layout
                                                                     FROM livegen.form_css f
                                                                     LEFT JOIN livegen.client c ON f.client_code = c.client_code
                                                                     WHERE f.is_active = true
                                                                         AND COALESCE(f.is_delete, false) = false
                                                                         AND LOWER(TRIM(COALESCE(f.created_by, ''))) = LOWER(TRIM(@userEmail))
                                                                     ORDER BY f.id ASC;";

                        return await _pgSqlQueryExecutor.QueryListAsync(fallbackSql, new NpgsqlParameter("@userEmail", userEmail));
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error in GetListOfAllFormNamesRepository: {ex.Message}");
            throw;
        }
    }

    // GET BY ID
    public async Task<List<Dictionary<string, object>>> GetFormDesignCssRepository(string formCode)
    {
        try
        {
            string sql = @"SELECT * FROM livegen.form_css WHERE form_code = @formCode AND is_delete = false LIMIT 1;";

            var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

            return list;
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error in GetFormDesignCssRepository: {ex.Message}");
            throw;
        }

    }

    // GET BY Form Code
    public async Task<List<Dictionary<string, object>>> GetFormCssGridSettingViewRepository(string formCode)
    {
        try
        {
            string sql = @" SELECT * FROM livegen.form_css WHERE form_code = @formCode AND is_delete = false order by id asc;";

            var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

            return list;
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
            throw;
        }

    }

    // GET BY RecordId
    public async Task<List<Dictionary<string, object>>> GetFormCssByRecordIdRepository(string recordId)
    {
        try
        {
            string[] selectedKeys = { };

            string sql = @" SELECT * FROM livegen.form_css WHERE record_id = @recordId AND is_delete = false;";

            var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

            //if (list == null || list.Count == 0)
            //    return new List<Dictionary<string, object>>();

            //string fieldDataType = list[0]["FieldDataType"]?.ToString()?.ToLower();

            //if (fieldDataType == "text")
            //{
            //    selectedKeys = new[]
            //    {
            //            "FieldNumber","FieldName","Label","PlaceHolder","RegxPattern","IsRequired", "IsEnable", "IsVisible", "InGridView",
            //        };
            //}
            //else
            //{
            //    selectedKeys = new[]
            //    {
            //            "RecordId",  "FieldNumber", "FieldName", "FieldDataType", "Label", "IsEnable", "IsVisible", "PlaceHolder", "RegxPattern", "ErrorMessage",
            //            "ControlType", "IsRequired", "PositionInForm", "DataFormat", "FieldLock"
            //        };

            //}

            //var updatedList = StringUtilityService.FilterJsonFields(list, selectedKeys);

            return list;
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
            throw;
        }

    }


}
