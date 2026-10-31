//using LiveGenFormEngineServer.Enum;
//using System.ComponentModel;

//namespace LiveGenFormEngineServer.UtilityHelper
//{
//    public class DbOutputConversion
//    {
//        public static List<Dictionary<string, object>> ConvertToWebApiResult<T>(
//            DbOperationIsPerformed resultAction = DbOperationIsPerformed.AndRetrievedWithTable,
//            List<T>? dataList = null,
//            int? totalRowCount = null,
//            string? resultMessage = "")
//        {
//            var result = new Dictionary<string, object>();

//            if (dataList != null && dataList.Count > 0)
//            {
//                if (resultAction == DbOperationIsPerformed.AndRetrievedWithTable)
//                {
//                    result.Add("apiData", dataList);
//                }
//                else
//                {
//                    result.Add("apiData", dataList[0]);
//                }
//            }

//            if (totalRowCount.HasValue)
//                result.Add("totalRowCount", totalRowCount.Value);


//            if (!string.IsNullOrEmpty(resultMessage))
//                result.Add("resultMessage", resultMessage);

//            return new List<Dictionary<string, object>> { result };
//        }
//    }

//}

