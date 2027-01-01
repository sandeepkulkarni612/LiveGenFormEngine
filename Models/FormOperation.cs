

namespace LiveGenFormEngineServer.Models
{
    public class FormOperation
    {
        public string? TableName { get; set; }
        public string? Action { get; set; }
        public string? RecordId { get; set; }
        public string? JsonData { get; set; }
        public string? FullJsonData { get; set; }
        public string? ExpectedFullJsonData { get; set; }
        public string? WorkflowReviewData { get; set; }
        public Dictionary<string, List<string>>? WorkflowMultiselectValues { get; set; }
        public string? ClientCode { get; set; }
        public string? FormCode { get; set; }
        public string? UserEmail { get; set; }
        public string? FromDate { get; set; }
        public string? ToDate { get; set; }
        public int? FromRowNumber { get; set; }
        public int? ToRowNumber { get; set; }
        public string? NewRecordTempRecordId { get; set; }
        public string? LicenseCode { get; set; }
        public string? QRCode { get; set; }
        public string? QrSecrateKey { get; set; }
        public string? SecretToken { get; set; }
        public string? DeviceType { get; set; }        
        public string? DeviceId { get; set; }
        public string? DeviceToken { get; set; }

    }


    //public class DataOperationResult
    //{
    //    public string? ResultMessage { get; set; }
    //    public string? jsonDataOutput { get; set; }
    //    public object? apiResult { get; set; }
    //    public List<Dictionary<string, object>>? keyValuePairsList { get; set; }
    //    public Dictionary<string, object>? keyValuePairsSingle { get; set; }

    //}

}
