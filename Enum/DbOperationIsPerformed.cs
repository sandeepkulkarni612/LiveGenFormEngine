using System.ComponentModel;

namespace LiveGenFormEngineServer.Enum
{
    public enum DbOperationIsPerformed
    {
        [Description("Operation completed successfully")]
        Success = 1,

        [Description("Operation failed due to an error")]
        Failure = 2,

        [Description("Resource already exists")]
        AlreadyExists = 3,

        [Description("Resource not found")]
        NotFound = 4,

        [Description("Invalid input parameters")]
        InvalidInput = 5,

        [Description("Partial success")]
        PartialSuccess = 6,

        [Description("Unknown error")]
        UnknownError = 99,

        [Description("Output Is Table")]
        AndRetrievedWithTable = 101,

        [Description("Insert Operation performed")]
        AndRetrievedWithInsertedOutput = 102,

        [Description("Update Operation performed")]
        AndRetrievedWithUpdateOutput = 103,

        [Description("Delete Operation performed")]
        AndRetrievedWithDeleteOutput = 104,

    }
}
