using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using Npgsql;
using System.Data;
using System.Diagnostics;


namespace LiveGenFormEngineServer.Repositories
{
    public interface IFormGridSettingsRepository
    {
        Task<List<Dictionary<string, object>>> GetFormGridInformationListRepository(string formCode);
        Task<List<Dictionary<string, object>>> GetFormGridInformationForGridSettingViewRepository(string formCode);
        Task<List<Dictionary<string, object>>> GetFormGridInformationByRecordIdRepository(string recordId);
    }

    public class FormGridSettingsRepository : IFormGridSettingsRepository
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;

        public FormGridSettingsRepository(SqlConnectionService sqlConnectionService, PgSqlQueryExecutor pgSqlQueryExecutor, IHeaderTokenValidationService headerTokenValidationService)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        public async Task<List<Dictionary<string, object>>> GetFormGridInformationListRepository(string formCode)
        {
            try
            {
                string sql = @" SELECT * FROM livegen.form_grid_table_info WHERE form_code = @formCode AND is_delete = false order by grid_position asc;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

                return list;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }
        }

        // GET BY Form Code
        public async Task<List<Dictionary<string, object>>> GetFormGridInformationForGridSettingViewRepository(string formCode)
        {
            //  before_text, after_text, link_replace, letter_replace, , in_grid_view, pipe_name,  true_false_icon_replace
            try
            {
                string sql = @" SELECT  record_id, grid_position,field_name, grid_label
                               
                               
                                FROM livegen.form_grid_table_info WHERE form_code = @formCode AND is_delete = false order by grid_position asc;";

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
        public async Task<List<Dictionary<string, object>>> GetFormGridInformationByRecordIdRepository(string recordId)
        {
            try
            {
                string[] selectedKeys = { }; // field_name, ,  before_text, after_text, link_replace, letter_replace, true_false_icon_replace

                string sql = @" SELECT grid_position, grid_label, in_grid_view, data_type, control_type, pipe_name  
                                FROM livegen.form_grid_table_info WHERE record_id = @recordId AND is_delete = false;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                //if (list == null || list.Count == 0)
                //    return new List<Dictionary<string, object>>();

                //string fieldDataType = list[0]["FieldDataType"]?.ToString()?.ToLower();

                //if (fieldDataType == "text")
                //{
                //    selectedKeys = new[]
                //    {
                //        "FieldNumber","FieldName","Label","PlaceHolder","RegxPattern","IsRequired", "IsEnable", "IsVisible", "InGridView",
                //    };
                //}
                //else
                //{
                //    selectedKeys = new[]
                //    {
                //        "RecordId",  "FieldNumber", "FieldName", "FieldDataType", "Label", "IsEnable", "IsVisible", "PlaceHolder", "RegxPattern", "ErrorMessage",
                //        "ControlType", "IsRequired", "PositionInForm", "DataFormat", "FieldLock"
                //    };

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
}