using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class WhiteboardService
    {
        private readonly WhiteboardRepository _whiteboardRepository;

        public WhiteboardService(WhiteboardRepository whiteboardRepository)
        {
            _whiteboardRepository = whiteboardRepository;
        }

        public Task<Dictionary<string, object>> SaveBoardAsync(WhiteboardUpsertModel board)
            => _whiteboardRepository.SaveBoardAsync(board);

        public Task<List<Dictionary<string, object>>> ListBoardsAsync()
            => _whiteboardRepository.ListBoardsAsync();

        public Task<Dictionary<string, object>?> GetBoardByIdAsync(Guid recordId)
            => _whiteboardRepository.GetBoardByIdAsync(recordId);

        public Task<Dictionary<string, object>> DeleteBoardAsync(Guid recordId)
            => _whiteboardRepository.DeleteBoardAsync(recordId);

        public Task<Dictionary<string, object>> AddCommentAsync(Guid boardRecordId, WhiteboardCommentCreateModel comment)
            => _whiteboardRepository.AddCommentAsync(boardRecordId, comment);

        public Task<List<Dictionary<string, object>>> ListCommentsAsync(Guid boardRecordId)
            => _whiteboardRepository.ListCommentsAsync(boardRecordId);
    }
}
