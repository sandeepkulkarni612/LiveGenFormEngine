namespace LiveGenFormEngineServer.UtilityHelper
{
    public class FormCodeGenerator
    {
        static Random rnd = new Random();

        public static string GenerateCode(string tableName)
        {
            string[] parts = tableName.Split(' ', StringSplitOptions.RemoveEmptyEntries);

            string part1 = FormatPart(parts.ElementAtOrDefault(0), 5);
            string part2 = FormatPart(parts.ElementAtOrDefault(1), 5);
            string part3 = FormatPart(parts.ElementAtOrDefault(2), 5);

            string prefix = $"{part1}-{part2}-{part3}".Trim('-');

            // Random 6-digit number
            //string randomNumber = rnd.Next(0, 1000000).ToString("D6");
            int randomNumber = rnd.Next(100000, 1000000);

            return $"{prefix}-{randomNumber}";
        }

        static string FormatPart(string value, int length)
        {
            if (string.IsNullOrEmpty(value))
                return "";

            value = value.ToUpper();

            if (value.Length >= length)
                return value.Substring(0, length);

            return value + RandomString(length - value.Length);
        }

        static string RandomString(int size)
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

            return new string(
                Enumerable.Range(0, size)
                .Select(x => chars[rnd.Next(chars.Length)])
                .ToArray()
            );
        }
    }
}
