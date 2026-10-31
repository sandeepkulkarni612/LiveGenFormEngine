namespace LiveGenFormEngineServer.Models
{
    public class UpdateForm
    {
        public string? FormCode { get; set; }
        public string? FormName { get; set; }
        public string? UserEmail { get; set; }
        public string? FormControlsJson { get; set; }
        public string? Otp { get; set; }
    }
}
