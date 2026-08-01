namespace LiveGenFormEngineServer.Models
{
    public class StickyNoteUpsertModel
    {
        public string? Title { get; set; }
        public string? NoteText { get; set; }
        public string? NoteColor { get; set; }
        public bool IsPinned { get; set; }
    }

    public class StickyNotesBackupEmailRequest
    {
        public string? ToEmail { get; set; }
    }

    public class KnowledgeHubArticleUpsertModel
    {
        public string? Title { get; set; }
        public string? Category { get; set; }
        public string? ContentHtml { get; set; }
        public string? Excerpt { get; set; }
    }
}
