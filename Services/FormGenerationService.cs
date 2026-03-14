using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;

namespace LiveGenFormEngineServer.Services
{

    public interface IFormGenerationService
    {
        //Task<List<Dictionary<string, object>>> GetFormDesignCSSAndControlLabels(string formCode);
        //Task<List<Dictionary<string, object>>> GetFormGridColumnsInformation(string formCode);
        //Task<List<Dictionary<string, object>>> FormFieldInformation(string formCode);
        Task<List<LoadDropdown>> LoadDropDownValues(LoadDropdown loadDropdown);
    }


    public class FormGenerationService : IFormGenerationService
    {

        private readonly IFormGenerationRepository _repository;

        public FormGenerationService(IFormGenerationRepository repository)
        {
            _repository = repository;
        }

        //public async Task<List<Dictionary<string, object>>> GetFormDesignCSSAndControlLabels(string formCode)
        //{
        //    return await _repository.GetFormDesignCSSAndControlLabels(formCode);
        //}

        //public async Task<List<Dictionary<string, object>>> GetFormGridColumnsInformation(string formCode)
        //{
        //    return await _repository.GetFormGridColumnsInformation(formCode);
        //}

        //public async Task<List<Dictionary<string, object>>> FormFieldInformation(string formCode)
        //{
        //    return await _repository.FormFieldInformation(formCode);
        //}

        public async Task<List<LoadDropdown>> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            return await _repository.LoadDropDownValues(loadDropdown);
        }

    }
}
