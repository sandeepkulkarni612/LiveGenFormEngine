namespace LiveGenFormEngineServer.Models
{
    public sealed record FormUpdateOtpRequest(string FormCode, string Operation = "update");
}
