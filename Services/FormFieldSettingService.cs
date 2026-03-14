using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace LiveGenFormEngineServer.Services
{
    public interface IFormFieldSettingService
    {
        Task<List<Dictionary<string, object>>> GetFormFieldInformationService(string formCode);

        Task<List<Dictionary<string, object>>> GetFormFieldInformationForGridSettingViewService(string formCode);

        Task<List<Dictionary<string, object>>> GetFormFieldInformationByRecordIdService(string recordId);
    }

    public class FormFieldSettingService : IFormFieldSettingService
    {
        private readonly IFormFieldSettingRepository _repository;

        public FormFieldSettingService(IFormFieldSettingRepository repository)
        {
            _repository = repository;
        }

        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationService(string formCode)
        {
            return await _repository.GetFormFieldInformationRepository(formCode);
        }

        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationForGridSettingViewService(string formCode)
        {
            return await _repository.GetFormFieldInformationForGridSettingViewRepository(formCode);
        }

        public async Task<List<Dictionary<string, object>>> GetFormFieldInformationByRecordIdService( string recordId)
        {
            return await _repository.GetFormFieldInformationByRecordIdRepository(recordId);
        }
        
    }
}
