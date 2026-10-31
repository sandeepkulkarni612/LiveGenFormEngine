using System.Data;

namespace LiveGenFormEngineServer.Models
{
    public class CommonPayload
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

        public string? OTP { get; set; }

        public string? CheckBoxListColumnName { get; set; }

        public string? CheckBoxListSelectedValues { get; set; }

        public string? OperationMode { get; set; }

        public string? LoginType { get; set; }

        public string? LoginEmail { get; set; }

        public string? Password { get; set; }

        public string? PasswordHash { get; set; }

        public string? PasswordSalt { get; set; }

        public string? selectedItemList { get; set; }

        public string? PhotoCommentControlName { get; set; }

        public string? PhotoComment { get; set; }

        public string? CreatedBy { get; set; }

        public string? JobInformation { get; set; }

        public string? JobNote { get; set; }

        public string? JobAssignedUser { get; set; }

        public string? ProjectName { get; set; }

        public string? JobLink { get; set; }

        public string? FromDate { get; set; }

        public string? ToDate { get; set; }

        public string? JobSubmissionStartDate { get; set; }
        public string? JobSubmissionEndDate { get; set; }

    }


    //public class WebApiResult
    //{
    //    public Guid? ResultGuid { get; set; }

    //    public string? ResultMessage { get; set; }

    //    public string? ResultError { get; set; }

    //}
}
