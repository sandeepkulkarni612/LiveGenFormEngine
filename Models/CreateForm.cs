namespace LiveGenFormEngineServer.Models
{
    public class CreateForm
    {
        public string? TableName { get; set; }
        public string? FormName { get; set; }
        public string? FormDescription { get; set; }
        public string? ColumnNames { get; set; }
        public string? FormControls { get; set; }
        public string? RefrenceColumns { get; set; }
        public string? RefrenceColumnValue { get; set; }
        public string? GridColumnInJsonFormat { get; set; }
        public string? FormCode { get; set; }
        public string? UserEmail { get; set; }
        public string? FormControlsJson { get; set; }
        public string? Otp { get; set; }
    }
}
