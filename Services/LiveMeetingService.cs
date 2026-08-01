using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class LiveMeetingService
    {
        private readonly LiveMeetingRepository _liveMeetingRepository;

        public LiveMeetingService(LiveMeetingRepository liveMeetingRepository)
        {
            _liveMeetingRepository = liveMeetingRepository;
        }

        public Task<Dictionary<string, object>> GetSettingsAsync()
            => _liveMeetingRepository.GetSettingsAsync();

        public Task<Dictionary<string, object>> SaveSettingsAsync(LiveMeetingSettingsUpsertModel model)
            => _liveMeetingRepository.SaveSettingsAsync(model);
    }
}
