using LiveGenFormEngineServer.Models;
using Newtonsoft.Json;
using System.Data;
using System.Diagnostics;
using System.Globalization;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.Utilities
{
    public class StringUtilityService
    {
        /// <summary>
        /// Converts a string to camelCase (only first letter becomes lowercase).
        /// </summary>
        public static string ConvertToCamelCase(string input)
        {
            if (string.IsNullOrWhiteSpace(input))
                return input;

            // Split on capital letters, numbers, or underscores
            var words = Regex.Matches(input, @"[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+")
                             .Select(m => m.Value.ToLowerInvariant())
                             .ToList();

            if (words.Count == 0)
                return input;

            // First word lowercase, rest capitalize
            var result = words[0];
            for (int i = 1; i < words.Count; i++)
            {
                result += CultureInfo.InvariantCulture.TextInfo.ToTitleCase(words[i]);
            }

            return result;
        }

        public static string ToSnakeCase(string input)
        {
            if (string.IsNullOrWhiteSpace(input))
                return input;

            var result = Regex.Replace(
                input,
                @"([a-z0-9])([A-Z])",
                "$1_$2",
                RegexOptions.Compiled
            );

            result = Regex.Replace(result, @"[\s\-]+", "_");

            return result.ToLowerInvariant();
        }

        public static DBProcessResult DataListMapDbProcessResult(List<Dictionary<string, object>> dataList)
        {
            var dbProcessResult = new DBProcessResult();

            if (dataList != null && dataList.Count > 0)
            {
                var rowDict = dataList[0];

                if (rowDict["ResultId"]?.ToString() != null && rowDict["ResultId"]?.ToString() != "")
                {
                    dbProcessResult.ResultId = int.Parse(rowDict["ResultId"]?.ToString());
                }
                dbProcessResult.ResultGuid = rowDict["ResultGuid"]?.ToString();
                dbProcessResult.ResultStatus = rowDict["ResultStatus"]?.ToString();
                dbProcessResult.ResultMessage = rowDict["ResultMessage"]?.ToString();

                if (!string.IsNullOrWhiteSpace(rowDict["ResultJson"]?.ToString()))
                {
                    try
                    {
                        dbProcessResult.ResultJson = JsonConvert.DeserializeObject<dynamic>(rowDict["ResultJson"].ToString());
                    }
                    catch (JsonException ex)
                    {
                        Console.WriteLine("Invalid JSON: " + ex.Message);
                    }
                }

            }

            return dbProcessResult;
        }

        public static List<Dictionary<string, object>> FilterJsonFields(List<Dictionary<string, object>> inputData, IEnumerable<string> keysToKeep)
        {

            List<Dictionary<string, object>> filteredData = inputData
                      .Select(dict => dict
                          .Where(kvp => keysToKeep.Contains(kvp.Key))
                          .ToDictionary(kvp => kvp.Key, kvp => kvp.Value))
                      .ToList();

            return filteredData;
        }

        public static string ExtractFieldName(string UniqueFieldName, string fieldExtractType)
        {
            if (string.IsNullOrEmpty(UniqueFieldName) || string.IsNullOrEmpty(fieldExtractType))
                return string.Empty;

            switch (fieldExtractType)
            {
                case "FormCode":
                    return UniqueFieldName.Length >= 8 ? UniqueFieldName.Substring(0, 8) : UniqueFieldName;

                case "Guid":
                    return UniqueFieldName.Length >= 32 ? UniqueFieldName.Substring(UniqueFieldName.Length - 32, 32) : UniqueFieldName;

                case "FieldName":
                    return UniqueFieldName.Substring(8, UniqueFieldName.Length - 8 - 32);

                default:
                    return UniqueFieldName;
            }
        }

        public static bool ShouldProcessFieldName(string fieldName)
        {

            string[] notProcess = {  "RecordID", "Id", "IsActive", "IsDeleted",

                                    "CreatedBy", "CreatedAt", "UpdatedBy", "UpdatedAt"
                                  };

            if (notProcess.Contains(fieldName.ToLower().Trim(), StringComparer.OrdinalIgnoreCase))
            {
                return true;
            }
            else
            {
                return false; // Process if string is too short to extract a FieldName
            }


        }

        public static string GetUptime(DateTime startTime)
        {
            // Convert startTime to local time if it is in UTC
            DateTime localStartTime = startTime.ToLocalTime();

            TimeSpan uptime = DateTime.Now - localStartTime;

            return string.Format("{0}d {1}h {2}m {3}s",
                uptime.Days,
                uptime.Hours,
                uptime.Minutes,
                uptime.Seconds
            );
        }

        public static double GetCpuUsage(Process process, int intervalMs = 1000)
        {
            if (process == null)
                return 0;

            var startTime = DateTime.UtcNow;
            var startCpu = process.TotalProcessorTime;

            System.Threading.Thread.Sleep(intervalMs);

            var endTime = DateTime.UtcNow;
            var endCpu = process.TotalProcessorTime;

            double cpuUsedMs = (endCpu - startCpu).TotalMilliseconds;
            double totalMsPassed = (endTime - startTime).TotalMilliseconds * Environment.ProcessorCount;

            double cpuUsageTotal = cpuUsedMs / totalMsPassed * 100;
            return Math.Round(cpuUsageTotal, 2);
        }


    }
}





