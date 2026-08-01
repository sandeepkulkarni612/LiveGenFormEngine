namespace LiveGenFormEngineServer.Models
{
    public class MobileGetByRecordRequest
    {
        public string? TableName { get; set; }
        public string? FormCode { get; set; }
        public string? RecordId { get; set; }
        public string? UserEmail { get; set; }
    }

    public class MobileUpdateRequest
    {
        public string? TableName { get; set; }
        public string? FormCode { get; set; }
        public string? RecordId { get; set; }
        public string? JsonData { get; set; }
        public string? UserEmail { get; set; }
    }
}
