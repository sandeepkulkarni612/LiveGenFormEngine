namespace LiveGenFormEngineServer.Models
{
    public class LoadDropdown
    {
        public string? FormCode { get; set; }
        public string? OptionFieldName { get; set; }
        public string FieldName { get; set; }
        public string TableName { get; set; }
        public string? RefrenceColumnName { get; set; }
        public int? DataValue { get; set; }
        public string? DataText { get; set; }
        public string? RecordId { get; set; }
        public bool Checked { get; internal set; }
        public string? UserEmail { get; set; }

    }
}
