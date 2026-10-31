namespace LiveGenFormEngineServer.Models
{
    public class CalendarEventUpsertModel
    {
        public string? EventTitle { get; set; }
        public string? EventDescription { get; set; }
        public string? EventLocation { get; set; }
        public string? EventEmail { get; set; }
        public string? EventMobileNumber { get; set; }
        public string? EventDate { get; set; }
        public string? StartTime { get; set; }
        public string? EndTime { get; set; }
        public string? EventColor { get; set; }
        public bool IsAllDay { get; set; }
        public string? RecurrenceType { get; set; }
        public bool IsRecurringYearly { get; set; }
        public int? RecurringMonth { get; set; }
        public int? RecurringDay { get; set; }
    }
}
