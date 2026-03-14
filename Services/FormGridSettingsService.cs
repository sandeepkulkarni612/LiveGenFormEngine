using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;

namespace LiveGenFormEngineServer.Services
{

    public interface IFormGridSettingsService    {

        Task<List<Dictionary<string, object>>> GetFormGridInformationListService(string formCode);
        Task<List<Dictionary<string, object>>> GetFormGridInformationForGridSettingViewService(string formCode);
        Task<List<Dictionary<string, object>>> GetFormGridInformationByRecordIdService(string recordId);


    }

    public class FormGridSettingsService : IFormGridSettingsService
    {
        private readonly IFormGridSettingsRepository _repository;

        public FormGridSettingsService(IFormGridSettingsRepository repository)
        {
            _repository = repository;
        }

        public async Task<List<Dictionary<string, object>>> GetFormGridInformationListService(string formCode)
        {
            return await _repository.GetFormGridInformationListRepository(formCode);
        }

        public async Task<List<Dictionary<string, object>>> GetFormGridInformationForGridSettingViewService(string formCode)
        {
            return await _repository.GetFormGridInformationForGridSettingViewRepository(formCode);
        }

        public async Task<List<Dictionary<string, object>>> GetFormGridInformationByRecordIdService(string recordId)
        {
            return await _repository.GetFormGridInformationByRecordIdRepository(recordId);
        }
    }
}
