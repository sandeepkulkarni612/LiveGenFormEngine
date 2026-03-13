using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class EmailService
    {
        private readonly EmailRepository _emailRepository;

        public EmailService(EmailRepository emailRepository)
        {
            _emailRepository = emailRepository;
        }

        public async Task<List<Dictionary<string, object>>> GetEmailsAsync()
        {
            return await _emailRepository.GetEmailsAsync();
        }

        public async Task<string> CreateEmailAsync(Dictionary<string, object> data)
        {
            return await _emailRepository.InsertEmailAsync(data);
        }

        public async Task<int> UpdateEmailAsync(Dictionary<string, object> data)
        {
            return await _emailRepository.UpdateEmailAsync(data);
        }

        public async Task<int> DeleteEmailAsync(string recordId)
        {
            return await _emailRepository.DeleteEmailAsync(recordId);
        }

        public async Task<Dictionary<string, object>?> GetEmailByIdAsync(string recordId)
        {
            return await _emailRepository.GetEmailByIdAsync(recordId);
        }
    }
}
