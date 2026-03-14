namespace LiveGenFormEngineServer.Models
{
    public class SendEmail
    {
        public string? ToEmail { get; set; }

        public string? Subject { get; set; }

        public string? Body { get; set; }

        public int? RetryCount { get; set; }

        public Guid? RecordId { get; set; }

        public string? Status { get; set; }

        public string? FileAttachmentLink { get; set; }

        public string? EmailCC { get; set; }

        public string? EmailBCC { get; set; }

        public string? EmailType { get; set; }

        public string? FormName { get; set; }

        public string? FormCode { get; set; }



    }
}
