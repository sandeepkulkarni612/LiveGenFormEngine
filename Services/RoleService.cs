using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Controllers;

namespace LiveGenFormEngineServer.Services
{
    public class RoleService
    {
        private readonly RoleRepository _repository;

        public RoleService(RoleRepository repository)
        {
            _repository = repository;
        }

        public Task<List<Dictionary<string, object>>> GetAllRolesAsync()
            => _repository.GetAllRolesAsync();

        public Task<Dictionary<string, object>?> GetRoleByIdAsync(string recordId)
            => _repository.GetRoleByIdAsync(recordId);

        public Task<Dictionary<string, object>> CreateRoleAsync(Dictionary<string, object> data)
            => _repository.InsertRoleAsync(data);

        public Task<Dictionary<string, object>> UpdateRoleAsync(Dictionary<string, object> data)
            => _repository.UpdateRoleAsync(data);

        public Task<Dictionary<string, object>> DeleteRoleAsync(string recordId)
            => _repository.DeleteRoleAsync(recordId);

        public Task<List<Dictionary<string, object>>> GetFormAccessByRoleAsync(string roleId)
            => _repository.GetFormAccessByRoleAsync(roleId);

        public Task<Dictionary<string, object>> GetMyFormPermissionsAsync(string formCode)
            => _repository.GetMyFormPermissionsAsync(formCode);

        public async Task<bool> CanCurrentUserPerformAsync(string? formCode, string? action)
        {
            if (string.IsNullOrWhiteSpace(formCode))
                return false;

            var permissions = await _repository.GetMyFormPermissionsAsync(formCode);
            string permissionKey = (action ?? string.Empty).Trim().ToUpperInvariant() switch
            {
                "INSERT" => "CanInsert",
                "UPDATE" => "CanUpdate",
                "DELETE" => "CanDelete",
                _ => string.Empty
            };

            if (string.IsNullOrEmpty(permissionKey))
                return true;

            return permissions.TryGetValue(permissionKey, out var value)
                && value is not null
                && Convert.ToBoolean(value);
        }

        public Task<Dictionary<string, object>> SaveRoleFormAccessAsync(string roleId, List<string> formCodes, List<RoleFormAccessEntryRequest> accessEntries)
            => _repository.SaveRoleFormAccessAsync(roleId, formCodes, accessEntries);

        public Task<List<string>> GetAllowedFormCodesAsync(string roleId)
            => _repository.GetAllowedFormCodesAsync(roleId);

        public Task<List<Dictionary<string, object>>> GetAllUsersWithRolesAsync()
            => _repository.GetAllUsersWithRolesAsync();

        public Task<List<string>> GetMyStaticFormCodesAsync()
            => _repository.GetMyStaticFormCodesAsync();

        public Task<Dictionary<string, object>> AssignRoleToUserAsync(string userRecordId, string? roleId)
            => _repository.AssignRoleToUserAsync(userRecordId, roleId);
    }
}
