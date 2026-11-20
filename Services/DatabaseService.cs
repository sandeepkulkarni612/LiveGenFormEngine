using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;
using System.Threading.Tasks;

namespace LiveGenFormEngineServer.Services
{
    public interface IDatabaseService
    {
        Task<string> CreateForm(CreateForm model);
        Task<string> UpdateForm(UpdateForm model);
        Task<string> SendFormUpdateOtp(string formCode, string operation);
        Task<List<Dictionary<string, object>>> GetFormUpdateHistory(string formCode);
        Task<string> AddColumns(CreateForm model);
        Task<string> RemoveColumns(CreateForm model);
        Task<string> DeleteForm(CreateForm model);
        Task<List<Dictionary<string, object>>> GetTableColumnsInfo(string formCode);
        Task<List<Dictionary<string, object>>> GetAllDataTypes();
        Task<List<Dictionary<string, object>>> GetAllFormControls();
        Task<List<Dictionary<string, object>>> GetAllValidationPatterns();
        Task<List<Dictionary<string, object>>> LoadAllTableColumnListForDropDown(string formCode);
    }

    public class DatabaseService : IDatabaseService
    {
        private readonly IDatabaseRepository _repo;

        public DatabaseService(IDatabaseRepository repo)
        {
            _repo = repo;
        }

        public Task<string> CreateForm(CreateForm model) => _repo.CreateFormAsync(model);
        public Task<string> UpdateForm(UpdateForm model) => _repo.UpdateFormAsync(model);
        public Task<string> SendFormUpdateOtp(string formCode, string operation) => _repo.SendFormUpdateOtpAsync(formCode, operation);
        public Task<List<Dictionary<string, object>>> GetFormUpdateHistory(string formCode) => _repo.GetFormUpdateHistoryAsync(formCode);
        public Task<string> AddColumns(CreateForm model) => _repo.AddColumnsAsync(model);
        public Task<string> RemoveColumns(CreateForm model) => _repo.RemoveColumnsAsync(model);
        public Task<string> DeleteForm(CreateForm model) => _repo.DeleteFormAsync(model);
        public Task<List<Dictionary<string, object>>> GetTableColumnsInfo(string formCode) => _repo.GetTableColumnsInfoAsync(formCode);
        public Task<List<Dictionary<string, object>>> GetAllDataTypes() => _repo.GetAllDataTypesAsync();
        public Task<List<Dictionary<string, object>>> GetAllFormControls() => _repo.GetAllFormControlsAsync();
        public Task<List<Dictionary<string, object>>> GetAllValidationPatterns() => _repo.GetAllValidationPatternsAsync();
        public Task<List<Dictionary<string, object>>> LoadAllTableColumnListForDropDown(string formCode) => _repo.LoadAllTableColumnListForDropDownAsync(formCode);
    }

}
