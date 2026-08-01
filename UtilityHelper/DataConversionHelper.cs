using LiveGenFormEngineServer.UtilityHelper;
using Npgsql;
using System.Collections.Concurrent;
using System.Data;
using System.Text;

namespace LiveGenFormEngineServer.Utilities
{
    public class DataConversionHelper
    {
        private readonly KeyCaseConverter _keyCaseConverter;

        //  Thread-safe global cache
        private readonly ConcurrentDictionary<string, string> _columnCache = new ConcurrentDictionary<string, string>();

        HashSet<string> notIncludeColumns = new(StringComparer.OrdinalIgnoreCase)
            {
                //"id",
                "item_level",
                "parent_level",
                "task_level",
                "client_id",
   //             "client_code",
//                "form_name",
//                "form_code",
                "form_version",
                "user_email",
                "user_first_name",
                "user_last_name",
                "latitude",
                "longitude",
                "request_start_time",
                "process_time",
                "request_complete_time",
                "is_active",
                "is_delete",
                //"created_by",
                //"created_date",
                "updated_by",
                "updated_date"
        };

        public DataConversionHelper(KeyCaseConverter keyCaseConverter)
        {
           _keyCaseConverter = keyCaseConverter;
        }
        //public List<Dictionary<string, object>> ConvertDataSetToList(DataSet ds)
        //{
        //    var dataList = new List<Dictionary<string, object>>();

        //    if (ds != null && ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //    {
        //        DataTable table = ds.Tables[0];

        //        foreach (DataRow row in table.Rows)
        //        {
        //            var rowDict = new Dictionary<string, object>();

        //            foreach (DataColumn column in table.Columns)
        //            {
        //                object value = row[column];
        //                rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
        //            }

        //            dataList.Add(rowDict);
        //        }
        //    }

        //    return dataList;
        //}

        public List<Dictionary<string, object>> ConvertDataTableToList(DataTable table)
        {
            var dataList = new List<Dictionary<string, object>>();

            if (table != null && table.Rows.Count > 0)
            {
                foreach (DataRow row in table.Rows)
                {
                    var rowDict = new Dictionary<string, object>();

                    foreach (DataColumn column in table.Columns)
                    {
                        object value = row[column];
                        rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
                    }

                    dataList.Add(rowDict);
                }
            }

            return dataList;
        }

      

        public async Task<List<Dictionary<string, object>>> ConvertReaderToListAsync(NpgsqlDataReader reader)
        {
            var result = new List<Dictionary<string, object>>();

            int fieldCount = reader.FieldCount;

            // Column index → property name map
            var columnMap = new Dictionary<int, string>();            

            // Cache column mappings ONCE
            for (int i = 0; i < fieldCount; i++)
            {
                string dbName = reader.GetName(i);

                if (notIncludeColumns.Contains(dbName))
                    continue;

                string pascalName = _columnCache.GetOrAdd(dbName, _keyCaseConverter.StringConvertToPascalCase);
                columnMap[i] = pascalName;
            }

            // Read rows
            while (await reader.ReadAsync())
            {
                var row = new Dictionary<string, object>(columnMap.Count);

                foreach (var kvp in columnMap)
                {
                    int index = kvp.Key;
                    string key = kvp.Value;

                    row[key] = reader.IsDBNull(index) ? null : reader.GetValue(index);
                }

                result.Add(row);
            }

            return result;
        }


        // For single row
        public async Task<Dictionary<string, object>> ConvertReaderToSingleRowAsync(NpgsqlDataReader reader)
        {
            var row = new Dictionary<string, object>();

            // Read only ONE row
            if (!await reader.ReadAsync())
                return row;

            for (int i = 0; i < reader.FieldCount; i++)
            {
                string dbName = reader.GetName(i);

                if (notIncludeColumns.Contains(dbName))
                    continue;

                string pascalName = _columnCache.GetOrAdd(dbName,_keyCaseConverter.StringConvertToPascalCase);

                row[pascalName] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            }

            return row;
        }

    }
}
