namespace LiveGenFormEngineServer.Models
{
    public sealed record FormWorkflowConfiguration
    {
        public string FormCode { get; init; } = string.Empty;
        public bool IsEnabled { get; init; }
        public bool StartOnInsert { get; init; }
        public bool StartOnUpdate { get; init; }
        public bool StartOnDelete { get; init; }
        public string? EscalationEmail { get; init; }
        public List<FormWorkflowStage> Stages { get; init; } = new();
        public List<FormWorkflowFieldTrigger> FieldTriggers { get; init; } = new();
    }

    public sealed record FormWorkflowStage
    {
        public string Name { get; init; } = string.Empty;
        public List<string> AssigneeEmails { get; init; } = new();
        public int DueAfterHours { get; init; }
    }

    public sealed record FormWorkflowFieldTrigger
    {
        public string FieldName { get; init; } = string.Empty;
        public string WhenValue { get; init; } = string.Empty;
        public string Action { get; init; } = "start_approval";
        public List<string> NotifyEmails { get; init; } = new();
    }

    public sealed record FormWorkflowDecision
    {
        public Guid WorkflowRecordId { get; init; }
        public string Decision { get; init; } = string.Empty;
        public string? Comments { get; init; }
    }
}
