using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Services;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace LiveGenFormEngineServer.Services
{
    public interface IFormCSSService
    {
        Task<List<Dictionary<string, object>>> GetListOfAllFormNamesService();

        Task<List<Dictionary<string, object>>> GetFormDesignCssService(string formCode);

        Task<List<Dictionary<string, object>>> GetFormCssGridSettingViewService(string formCode);

        Task<List<Dictionary<string, object>>> GetFormCssByRecordIdService(string recordId);

    }
}

public class FormCSSService : IFormCSSService
{
    private readonly IFormCSSRepository _repository;

    public FormCSSService(IFormCSSRepository repository)
    {
        _repository = repository;
    }
    public async Task<List<Dictionary<string, object>>> GetListOfAllFormNamesService()
    {
        var result = await _repository.GetListOfAllFormNamesRepository();
        return result;
    }

    public async Task<List<Dictionary<string, object>>> GetFormDesignCssService(string formCode)
    {
        var result = await _repository.GetFormDesignCssRepository(formCode);
        return result;
    }

    public async Task<List<Dictionary<string, object>>> GetFormCssGridSettingViewService(string formCode)
    {
        var result = await _repository.GetFormCssGridSettingViewRepository(formCode);
        return result;
    }

    public async Task<List<Dictionary<string, object>>> GetFormCssByRecordIdService(string recordId)
    {
        var result = await _repository.GetFormCssByRecordIdRepository(recordId);
        return result;
    }


}
