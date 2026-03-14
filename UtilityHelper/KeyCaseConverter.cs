using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace LiveGenFormEngineServer.UtilityHelper
{
    public  class KeyCaseConverter
    {
        /* ================= PUBLIC METHODS ================= */

        // for postgre sql, use snake_case
        public string StringConvertToSnakeCase(string data)
        {
            return ToSnake(data);
        }

        // for C# sql, use PascalCase
        public string StringConvertToPascalCase(string data)
        {
            return  ToPascal(data);
        }

        // for Anguler , use camelCase
        public string StringConvertToCamelCase(string data)
        {
            return ToCamel(data);
        }

        /* ================= PUBLIC METHODS ================= */

        // for postgre sql, use snake_case
        public List<Dictionary<string, object>> ListConvertToSnakeCase(List<Dictionary<string, object>> data)
        {
            return ConvertList(data, ToSnake);
        }

        // for C# sql, use PascalCase
        public List<Dictionary<string, object>> ListConvertToPascalCase(List<Dictionary<string, object>> data)
        {
            return ConvertList(data, ToPascal);
        }

        // for Anguler , use camelCase
        public List<Dictionary<string, object>> ListConvertToCamelCase(List<Dictionary<string, object>> data)
        {
            return ConvertList(data, ToCamel);
        }

        /* ================= CORE LOGIC ================= */

        private static List<Dictionary<string, object>> ConvertList(List<Dictionary<string, object>> data, Func<string, string> keyConverter)
        {
            return data.Select(d => ConvertDictionary(d, keyConverter)).ToList();
        }

        private static Dictionary<string, object> ConvertDictionary(Dictionary<string, object> dict,Func<string, string> keyConverter)
        {
            var result = new Dictionary<string, object>();

            foreach (var kv in dict)
            {
                var newKey = keyConverter(kv.Key);
                var newValue = ConvertValue(kv.Value, keyConverter);
                result[newKey] = newValue;
            }

            return result;
        }

        private static object ConvertValue(object value, Func<string, string> keyConverter)
        {
            if (value is Dictionary<string, object> nestedDict)
                return ConvertDictionary(nestedDict, keyConverter);

            if (value is List<Dictionary<string, object>> nestedList)
                return ConvertList(nestedList, keyConverter);

            return value; // primitive, leave untouched
        }

        /* ================= STRING CONVERTERS ================= */

        private static string ToSnake(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return input;

            var words = SplitWords(input);
            return string.Join("_", words).ToLowerInvariant();
        }

        private static string ToPascal(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return input;

            var words = SplitWords(input);
            return string.Concat(words.Select(Capitalize));
        }

        private static string ToCamel(string input)
        {
            var pascal = ToPascal(input);
            if (string.IsNullOrEmpty(pascal)) return pascal;

            return char.ToLowerInvariant(pascal[0]) + pascal[1..];
        }

        /* ================= HELPERS ================= */

        private static List<string> SplitWords(string input)
        {
            // Replace separators with space
            input = Regex.Replace(input, @"[_\-\s]+", " ");

            // Split camelCase / PascalCase
            input = Regex.Replace(input, @"([a-z0-9])([A-Z])", "$1 $2");

            return input
                .Split(' ', StringSplitOptions.RemoveEmptyEntries)
                .Select(w => w.ToLowerInvariant())
                .ToList();
        }

        private static string Capitalize(string word)
        {
            return char.ToUpperInvariant(word[0]) + word[1..];
        }
    }

}


//Input → Output Example
//Input
//[
//  {
//    "total_amount": 500,
//    "CustomerName": "ABC",
//    "created_date": "2025-02-01"
//  }
//]

//ToCamelCase
//{
//  "totalAmount": 500,
//  "customerName": "ABC",
//  "createdDate": "2025-02-01"
//}

//ToPascalCase
//{
//  "TotalAmount": 500,
//  "CustomerName": "ABC",
//  "CreatedDate": "2025-02-01"
//}

//ToSnakeCase
//{
//  "total_amount": 500,
//  "customer_name": "ABC",
//  "created_date": "2025-02-01"
//}
