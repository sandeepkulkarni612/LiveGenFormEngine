namespace LiveGenFormEngineServer.Models
{
    public class DBProcessResult
    {
        //public Guid ResultGuid { get; set; } = Guid.NewGuid();       

        public int? ResultId { get; set; }

        public string? ResultGuid { get; set; }

        public string? ResultStatus { get; set; }

        public string? ResultMessage { get; set; }

        public string? ResultDescription{ get; set; }

        public dynamic? ResultJson { get; set; }

        //public DBProcessStatus Status { get; set; } = DBProcessStatus.Failure;

        //// Optional: message override or custom message
        //public string Message { get; set; }

        //public string ResultCode { get; set; }

        //public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        //public string RecordId { get; set; }

        //public string DebugInfo { get; set; }

        //// Read-only property to expose status message from enum
        //public string StatusMessage => Status.GetDescription();
    }

    public class WebApiResult
    {
        public string? ResultGuid { get; set; }

        public string? ResultStatus { get; set; }

        public string? ResultMessage { get; set; }

        public string? ResultError { get; set; }

        public List<Dictionary<string,object>>? DataList { get; set; }

    }


    public class RepeterFormData
    {
        public string? FormCode { get; set; }
        public string? UserEmail { get; set; }
        public string? ParentFormRecordId { get; set; }
        public string? FileUploadColumnName { get; set; }
        public string? FileUploadControlName { get; set; }
        public string? TextCommentControlName { get; set; }
        public string? TextCommentData { get; set; }
        public string? RecordId { get; set; }
    }





    }
