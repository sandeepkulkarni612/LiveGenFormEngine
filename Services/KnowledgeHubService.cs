using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class KnowledgeHubService
    {
        private readonly KnowledgeHubRepository _knowledgeHubRepository;

        public KnowledgeHubService(KnowledgeHubRepository knowledgeHubRepository)
        {
            _knowledgeHubRepository = knowledgeHubRepository;
        }

        public Task<Dictionary<string, object>> AddArticleAsync(KnowledgeHubArticleUpsertModel article)
            => _knowledgeHubRepository.AddArticleAsync(article);

        public Task<Dictionary<string, object>> UpdateArticleAsync(Guid recordId, KnowledgeHubArticleUpsertModel article)
            => _knowledgeHubRepository.UpdateArticleAsync(recordId, article);

        public Task<Dictionary<string, object>> DeleteArticleAsync(Guid recordId)
            => _knowledgeHubRepository.DeleteArticleAsync(recordId);

        public Task<List<Dictionary<string, object>>> ListArticlesAsync()
            => _knowledgeHubRepository.ListArticlesAsync();

        public Task<Dictionary<string, object>?> GetPublicArticleByIdAsync(Guid recordId)
            => _knowledgeHubRepository.GetPublicArticleByIdAsync(recordId);
    }
}
