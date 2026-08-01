namespace LiveGenFormEngineServer.Models
{
    public class WhiteboardUpsertModel
    {
        public string? RecordId { get; set; }
        public string? Title { get; set; }
        public string? BoardDataJson { get; set; }
        public string? BackgroundColor { get; set; }
    }

    public class WhiteboardCommentCreateModel
    {
        public string? CommentText { get; set; }
        public double? X { get; set; }
        public double? Y { get; set; }
    }
}
