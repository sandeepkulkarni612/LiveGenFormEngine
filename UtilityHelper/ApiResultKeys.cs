namespace LiveGenFormEngineServer.UtilityHelper
{
    public static class ApiResultKeys
    {
        public const string ResultStatus = "ResultStatus";
        public const string ResultMessage = "ResultMessage";
        public const string ResultGuid = "ResultGuid";
        public const string RowsAffected = "RowsAffected";
        public const string RecordId = "RecordId";
    }

    public enum ResultStatus
    {
        Success,
        Error
    }


}
