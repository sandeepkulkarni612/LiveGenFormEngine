namespace LiveGenFormEngineServer.Models
{
    public class BrainstormIdeaUpsertModel
    {
        public string? RecordId { get; set; }
        public string? BoardCode { get; set; }
        public string? Title { get; set; }
        public string? Description { get; set; }
        public string? NoteColor { get; set; }
        public string? Category { get; set; }
        public List<string>? Tags { get; set; }
        public string? KanbanStatus { get; set; }
        public int? SortOrder { get; set; }
        public decimal? PositionX { get; set; }
        public decimal? PositionY { get; set; }
        public bool ConvertToTask { get; set; }
    }

    public class BrainstormIdeaCommentCreateModel
    {
        public string? IdeaRecordId { get; set; }
        public string? CommentText { get; set; }
    }

    public class BrainstormVoteModel
    {
        public string? IdeaRecordId { get; set; }
        public bool Upvote { get; set; } = true;
    }

    public class BrainstormTaskConversionModel
    {
        public string? IdeaRecordId { get; set; }
        public string? KanbanStatus { get; set; }
    }

    public class BrainstormSearchModel
    {
        public string? BoardCode { get; set; }
        public string? Query { get; set; }
        public string? Category { get; set; }
        public string? Tag { get; set; }
        public string? KanbanStatus { get; set; }
    }
}
