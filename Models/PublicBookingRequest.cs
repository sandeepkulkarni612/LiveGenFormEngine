namespace LiveGenFormEngineServer.Models
{
    public class PublicBookingRequest
    {
        public string OwnerUserEmail { get; set; } = string.Empty;
        public string GuestName { get; set; } = string.Empty;
        public string GuestEmail { get; set; } = string.Empty;
        public string GuestMobileNumber { get; set; } = string.Empty;
        public string GuestNotes { get; set; } = string.Empty;
        public string SelectedDate { get; set; } = string.Empty;
        public string SelectedSlotLabel { get; set; } = string.Empty;
        public string SelectedSlotStartTime { get; set; } = string.Empty;
        public string SelectedSlotEndTime { get; set; } = string.Empty;
        public int DurationMinutes { get; set; }
    }
}
