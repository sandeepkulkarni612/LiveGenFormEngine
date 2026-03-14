using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public interface IClientService
    {
        Task<List<Dictionary<string, object>>> GetClientsAsync();
        Task<Dictionary<string, object>?> GetClientByIdAsync(string recordId);
        Task<Dictionary<string, object>?> CreateClientAsync(Dictionary<string, object> data);
        Task<Dictionary<string, object>?> UpdateClientAsync(Dictionary<string, object> data);
        Task<Dictionary<string, object>?> DeleteClientAsync(string recordId);
    }

    public class ClientService : IClientService
    {
        private readonly ClientRepository _clientRepository;

        public ClientService(ClientRepository clientRepository)
        {
            _clientRepository = clientRepository;
        }

        public async Task<List<Dictionary<string, object>>> GetClientsAsync()
        {
            return await _clientRepository.GetClientsAsync();
        }

        public async Task<Dictionary<string, object>?> GetClientByIdAsync(string recordId)
        {
            return await _clientRepository.GetClientByIdAsync(recordId);
        }

        public async Task<Dictionary<string, object>?> CreateClientAsync(Dictionary<string, object> data)
        {
            return await _clientRepository.InsertClientAsync(data);
        }

        public async Task<Dictionary<string, object>?> UpdateClientAsync(Dictionary<string, object> data)
        {
            return await _clientRepository.UpdateClientAsync(data);
        }

        public async Task<Dictionary<string, object>?> DeleteClientAsync(string recordId)
        {
            return await _clientRepository.DeleteClientAsync(recordId);
        }

       
    }

}
