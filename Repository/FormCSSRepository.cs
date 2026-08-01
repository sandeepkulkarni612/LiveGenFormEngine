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
            string sql = @" SELECT  *  FROM livegen.form_css WHERE form_code = @formCode AND is_delete = false order by id asc;";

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

