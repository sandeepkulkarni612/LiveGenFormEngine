namespace LiveGenFormEngineServer.Models
{
    public class Notifications
    {
        public long? Id { get; set; }
        public string? RecordGuid { get; set; }
        public string? ClientName { get; set; }
        public string? ClientCode { get; set; }
        public string? FormName { get; set; }
        public string? FormCode { get; set; }
        public string? CreatedBy { get; set; }
        public string? ModifiedBy { get; set; }
        public string? NotificationId { get; set; }
        public string? NotificationType { get; set; }
        public string? NotificationTitle { get; set; }
        public string? NotificationMessage { get; set; }
        public string? NotificationStatus { get; set; }
        public string? NotificationSentTo { get; set; }
        public string? NotificationSentAt { get; set; }
        public bool? NotificationIsRead { get; set; }
    }
}
