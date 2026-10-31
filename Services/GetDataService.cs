using LiveGenFormEngineServer.Models;
using Npgsql;
using System.Data;
using System.Text;

namespace LiveGenFormEngineServer.Services
{
    public class GetDataService
    {
        public async Task<object> GetDataServiceMethod(FormOperation formOperation ,string _connectionString) {

            using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
            {
                await connection.OpenAsync();
                using (NpgsqlCommand command = new NpgsqlCommand("PerformActionOnTable3", connection))
                {
                    command.CommandType = CommandType.StoredProcedure;

                    command.Parameters.Add(new NpgsqlParameter("@TableName", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = formOperation.TableName });
                    command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = formOperation.Action });
                    command.Parameters.Add(new NpgsqlParameter("@RecordId", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = formOperation.RecordId });
                    command.Parameters.Add(new NpgsqlParameter("@JsonData", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = formOperation.JsonData });

                    // Add output parameter for JSON data
                    command.Parameters.Add(new NpgsqlParameter("@JsonOutput", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Direction = ParameterDirection.Output });

                    if ((formOperation.Action == "SELECT") || (formOperation.Action == "GETBYRECORDID"))
                    {
                        NpgsqlDataAdapter da = new NpgsqlDataAdapter();
                        da.SelectCommand = command;

                        DataSet ds = new DataSet();
                        da.Fill(ds);

                        List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

                        if (ds.Tables[0].Rows.Count > 0)
                        {
                            foreach (DataRow row in ds.Tables[0].Rows)
                            {
                                Dictionary<string, object> rowDict = new Dictionary<string, object>();

                                foreach (DataColumn column in ds.Tables[0].Columns)
                                {
                                    object value = row[column];// == DBNull.Value ? "" : row[column];
                                    if (value != null)
                                    {
                                        Console.WriteLine(value.GetType().ToString() + " -: " + value);
                                        if (value.GetType() == typeof(long)) // BIGINT
                                        {
                                            long bigIntValue = (long)value;
                                            rowDict[column.ColumnName] = bigIntValue;
                                            //Console.WriteLine($"BIGINT: {bigIntValue}");
                                        }
                                        else if (value.GetType() == typeof(int)) // INT
                                        {
                                            int intValue = (int)value;
                                            rowDict[column.ColumnName] = intValue;
                                            //Console.WriteLine($"INT: {intValue}");
                                        }
                                        else if (value.GetType() == typeof(bool))// BIT
                                        {
                                            bool boolValue = (bool)(value);
                                            rowDict[column.ColumnName] = boolValue;
                                            //Console.WriteLine($"BIT: {(boolValue ? "Yes" : "No")}");
                                        }
                                        else if (value.GetType() == typeof(decimal)) // DECIMAL, MONEY, SMALLMONEY
                                        {
                                            decimal decimalValue = (decimal)value;
                                            rowDict[column.ColumnName] = decimalValue;
                                            //Console.WriteLine($"DECIMAL: {decimalValue}");
                                        }
                                        else if (value.GetType() == typeof(DateTime)) // Check if value is of type DateTime is DateTime dateTimeValue
                                        {
                                            // Get the DateOnly and TimeOnly parts
                                            DateTime dateTimeValue = DateTime.Parse(value.ToString());
                                            DateOnly dateOnlyValue = DateOnly.FromDateTime(dateTimeValue);
                                            TimeOnly timeOnlyValue = TimeOnly.FromDateTime(dateTimeValue);

                                            if (timeOnlyValue == TimeOnly.MinValue) // DATE only
                                            {
                                                rowDict[column.ColumnName] = dateOnlyValue;
                                                Console.WriteLine($"DATE Only: {dateOnlyValue}");
                                            }
                                            else if (dateOnlyValue == DateOnly.MinValue && timeOnlyValue != TimeOnly.MinValue) // TIME only
                                            {
                                                string formattedTime = timeOnlyValue.ToString("HH:mm");
                                                rowDict[column.ColumnName] = formattedTime;
                                                Console.WriteLine($"TIME Only: {formattedTime}");
                                            }
                                            else // DATETIME
                                            {
                                                rowDict[column.ColumnName] = dateTimeValue;
                                                Console.WriteLine($"DATETIME: {dateTimeValue}");
                                            }
                                        }
                                        //else if (value.GetType() == typeof(TimeOnly)) // TIME,
                                        //{
                                        //    TimeOnly timeValue = (TimeOnly)value;
                                        //    string formattedTime = timeValue.ToString("HH-mm");
                                        //    rowDict[column.ColumnName] = formattedTime;
                                        //    //Console.WriteLine($"DATETIME2: {dateTimeValue}");
                                        //}
                                        else if (value.GetType() == typeof(char)) // CHAR
                                        {
                                            char charValue = (char)value;
                                            rowDict[column.ColumnName] = charValue;
                                            //Console.WriteLine($"CHAR: {charValue}");
                                        }
                                        else if (value.GetType() == typeof(string))  // VARCHAR(MAX), TEXT
                                        {
                                            string stringValue = (string)value;
                                            rowDict[column.ColumnName] = stringValue == "{}" ? "" : stringValue;
                                            //Console.WriteLine($"VARCHAR(MAX): {stringValue}");
                                        }
                                        else if (value.GetType() == typeof(byte[])) // IMAGE
                                        {
                                            byte[] binaryValue = Encoding.UTF8.GetBytes(value.ToString());// (byte[])value;
                                            rowDict[column.ColumnName] = binaryValue;
                                            //Console.WriteLine($"IMAGE: {BitConverter.ToString(binaryValue)}");
                                        }
                                        else if (value.GetType() == typeof(Guid))  // UNIQUEIDENTIFIER
                                        {
                                            Guid guidValue = (Guid)value;
                                            rowDict[column.ColumnName] = guidValue;
                                            //Console.WriteLine($"UNIQUEIDENTIFIER: {guidValue}");
                                        }
                                        else if (value.GetType() == typeof(object))
                                        {
                                            rowDict[column.ColumnName] = "";
                                        }
                                        else
                                        {

                                            rowDict[column.ColumnName] = value == "{}" ? "" : value;
                                            //Console.WriteLine($"Unknown type: {value.GetType()} with value: {value}");
                                        }
                                    }
                                    else
                                    {
                                        Console.WriteLine("Value is null");
                                    }
                                }
                                dataList.Add(rowDict);
                            }
                        }


                        await connection.CloseAsync();

                        var apiResult = new { apiData = dataList };

                        return apiResult;

                    }
                    else
                    {
                        await command.ExecuteNonQueryAsync();

                        string jsonDataOutput = command.Parameters["@JsonOutput"].Value.ToString();

                        await connection.CloseAsync();

                        var apiResult = new { apiData = jsonDataOutput };

                        return apiResult;

                        // return Ok("Table operation performed successfully" + jsonDataOutput);

                    }
                }
            }
        }

    }

}

