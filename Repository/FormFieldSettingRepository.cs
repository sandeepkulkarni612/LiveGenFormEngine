using DocumentFormat.OpenXml.Drawing;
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
    public interface IFormFieldSettingRepository
    {
        Task<List<Dictionary<string, object>>> GetFormFieldInformationRepository(string formCode);
        Task<List<Dictionary<string, object>>> GetFormFieldInformationByRecordIdRepository(string recordId);
        Task<List<Dictionary<string, object>>> GetFormFieldInformationForGridSettingViewRepository(string formCode);
    }

    public class FormFieldSettingRepository : IFormFieldSettingRepository
    {
        private readonly string _connectionString;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;
        private readonly IHeaderTokenValidationService _headerTokenValidationService;
        string errorMessage = "";

        public FormFieldSettingRepository(SqlConnectionService sqlConnectionService, DataConversionHelper dataConversionHelper, PgSqlQueryExecutor pgSqlQueryExecutor, IHeaderTokenValidationService headerTokenValidationService)
        {
            _connectionString = sqlConnectionService.GetConnectionString();
            _dataConversionHelper = dataConversionHelper;
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _headerTokenValidationService = headerTokenValidationService;
        }

        // GET BY Form Code
        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationRepository(string formCode)
        {
            try
            {
                string sql = @" SELECT * FROM livegen.form_grid_table_info WHERE form_code = @formCode AND is_delete = false order by field_number asc;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode));

                return list;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetFormFieldInformationRepository: {ex.Message}");
                throw;
            }

        }
        // GET BY Form Code
        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationForGridSettingViewRepository(string formCode)
        {
            try
            {
                string sql = @" SELECT  record_id , position_in_form,   field_name ,   field_data_type,    label ,   is_enable ,   is_visible,  
                                        place_holder ,   regx_pattern ,   error_message ,   control_type ,   is_required,
                                         position_in_form ,   data_format ,   field_lock 
                                FROM livegen.form_fields_information WHERE form_code = @formCode AND is_delete = false order by position_in_form asc;";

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
        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationByRecordIdRepository(string recordId)
        {
            try
            {
                string[] selectedKeys = { };

                string sql = @" SELECT * FROM livegen.form_fields_information WHERE record_id = @recordId AND is_delete = false;";

                var list = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@recordId", new Guid(recordId)));

                if (list == null || list.Count == 0)
                    return new List<Dictionary<string, object>>();

                string fieldDataType = list[0]["FieldDataType"]?.ToString()?.ToLower();

                if (fieldDataType == "text")
                {
                    selectedKeys = new[]
                    {
                        "FieldNumber","FieldName","Label","PlaceHolder","RegxPattern","IsRequired", "IsEnable", "IsVisible", "InGridView", "PositionInForm"
                    };
                }
                else
                {
                    selectedKeys = new[]
                    {
                        "FieldNumber","FieldName","Label","PlaceHolder","RegxPattern","IsRequired", "IsEnable", "IsVisible", "InGridView", "PositionInForm"
                    };

                }

                var updatedList = StringUtilityService.FilterJsonFields(list, selectedKeys);

                return updatedList;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

        }



    }
}



