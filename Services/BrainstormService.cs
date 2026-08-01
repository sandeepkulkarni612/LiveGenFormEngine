using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class BrainstormService
    {
        private readonly BrainstormRepository _brainstormRepository;

        public BrainstormService(BrainstormRepository brainstormRepository)
        {
            _brainstormRepository = brainstormRepository;
        }

        public Task<Dictionary<string, object>> SaveIdeaAsync(BrainstormIdeaUpsertModel idea)
            => _brainstormRepository.SaveIdeaAsync(idea);

        public Task<List<Dictionary<string, object>>> ListIdeasAsync(BrainstormSearchModel? search)
            => _brainstormRepository.ListIdeasAsync(search);

        public Task<Dictionary<string, object>> DeleteIdeaAsync(Guid ideaRecordId)
            => _brainstormRepository.DeleteIdeaAsync(ideaRecordId);

        public Task<Dictionary<string, object>> AddCommentAsync(Guid ideaRecordId, BrainstormIdeaCommentCreateModel comment)
            => _brainstormRepository.AddCommentAsync(ideaRecordId, comment);

        public Task<List<Dictionary<string, object>>> ListCommentsAsync(Guid ideaRecordId)
            => _brainstormRepository.ListCommentsAsync(ideaRecordId);

        public Task<Dictionary<string, object>> CastVoteAsync(Guid ideaRecordId, bool upvote)
            => _brainstormRepository.CastVoteAsync(ideaRecordId, upvote);

        public Task<Dictionary<string, object>> ConvertToTaskAsync(Guid ideaRecordId, string? kanbanStatus)
            => _brainstormRepository.ConvertToTaskAsync(ideaRecordId, kanbanStatus);

        public Task<List<Dictionary<string, object>>> ListNotificationsAsync()
            => _brainstormRepository.ListNotificationsAsync();

        public Task<Dictionary<string, object>> MarkNotificationAsReadAsync(Guid notificationRecordId)
            => _brainstormRepository.MarkNotificationAsReadAsync(notificationRecordId);

        public Task<List<Dictionary<string, object>>> GetIdeaHistoryAsync(Guid ideaRecordId)
            => _brainstormRepository.GetIdeaHistoryAsync(ideaRecordId);

        public Task<(byte[] Content, string FileName)> ExportBoardAsync(string? boardCode)
            => _brainstormRepository.ExportBoardAsync(boardCode);
    }
}
