using LiveGenFormEngineServer.Connections;
using NpgsqlTypes;
using System;
using System.Globalization;
using System.Text.Json;

namespace LiveGenFormEngineServer.UtilityHelper
{

    public class PgValueResult
    {
        public object Value { get; set; } = DBNull.Value;
        public NpgsqlDbType DbType { get; set; } = NpgsqlDbType.Text;
    }

    public class PostgreSqlDataTypeHelper
    {
        private readonly string _connectionString;

        public PostgreSqlDataTypeHelper(SqlConnectionService connectionService)
        {
            // PostgreSQL connection string only
            _connectionString = connectionService.GetConnectionString();
        }

        public PgValueResult GetPgValueDataType(string valueElement,string? fieldDataType)
        {
            var result = new PgValueResult();

            if (valueElement == null || valueElement == "")
            {
                result.Value = DBNull.Value;
                return result;
            }

            string valueText = valueElement.ToString() ?? string.Empty;

            switch (fieldDataType?.ToLowerInvariant())
            {
                case "int":
                case "integer":
                    if (int.TryParse(valueText, out int intVal))
                    {
                        result.Value = intVal;
                        result.DbType = NpgsqlDbType.Integer;
                    }
                    break;

                case "bigint":
                    if (long.TryParse(valueText, out long longVal))
                    {
                        result.Value = longVal;
                        result.DbType = NpgsqlDbType.Bigint;
                    }
                    break;

                case "numeric":
                case "decimal":
                    if (decimal.TryParse(
                        valueText,
                        NumberStyles.Any,
                        CultureInfo.InvariantCulture,
                        out decimal decVal))
                    {
                        result.Value = decVal;
                        result.DbType = NpgsqlDbType.Numeric;
                    }
                    break;

                case "real":
                case "float4":
                    if (float.TryParse(
                        valueText,
                        NumberStyles.Any,
                        CultureInfo.InvariantCulture,
                        out float floatVal))
                    {
                        result.Value = floatVal;
                        result.DbType = NpgsqlDbType.Real;
                    }
                    break;

                case "double":
                case "float8":
                    if (double.TryParse(
                        valueText,
                        NumberStyles.Any,
                        CultureInfo.InvariantCulture,
                        out double dblVal))
                    {
                        result.Value = dblVal;
                        result.DbType = NpgsqlDbType.Double;
                    }
                    break;

                case "boolean":
                case "bool":
                    if (bool.TryParse(valueText, out bool boolVal))
                    {
                        result.Value = boolVal;
                        result.DbType = NpgsqlDbType.Boolean;
                    }
                    break;

                case "uuid":
                    if (Guid.TryParse(valueText, out Guid guidVal))
                    {
                        result.Value = guidVal;
                        result.DbType = NpgsqlDbType.Uuid;
                    }
                    break;

                case "date":
                    if (DateTime.TryParse(valueText, out DateTime dateVal))
                    {
                        result.Value = dateVal.Date;
                        result.DbType = NpgsqlDbType.Date;
                    }
                    break;

                case "timestamp":
                case "timestamp without time zone":
                    if (DateTime.TryParse(valueText, out DateTime tsVal))
                    {
                        result.Value = tsVal;
                        result.DbType = NpgsqlDbType.Timestamp;
                    }
                    break;

                case "timestamptz":
                case "timestamp with time zone":
                    if (DateTimeOffset.TryParse(valueText, out DateTimeOffset tstzVal))
                    {
                        result.Value = tstzVal;
                        result.DbType = NpgsqlDbType.TimestampTz;
                    }
                    break;

                case "json":
                    result.Value = valueText;
                    result.DbType = NpgsqlDbType.Json;
                    break;

                case "jsonb":
                    result.Value = valueText;
                    result.DbType = NpgsqlDbType.Jsonb;
                    break;

                case "text":
                case "varchar":
                case "character varying":
                default:
                    result.Value = valueText;
                    result.DbType = NpgsqlDbType.Text;
                    break;
            }

            return result;
        }
    }
}
