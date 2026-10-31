using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Repository;
using System.Management.Automation;

namespace LiveGenFormEngineServer.Services
{
    public interface IUserRegistrationService
    {
        Task<List<Dictionary<string, object>>> GetUsersAsync();
        Task<Dictionary<string, object>> CreateUserAsync(Dictionary<string, object> data);
        Task<Dictionary<string, object>> UpdateUserAsync(Dictionary<string, object> data);
        Task<Dictionary<string, object>> DeleteUserAsync(string recordId);
    }

    public class UserRegistrationService
    {

        private readonly UserRegistrationRepository _userRegistrationRepository;

        public UserRegistrationService(UserRegistrationRepository userRegistrationRepository)
        {

            _userRegistrationRepository = userRegistrationRepository;
        }

        //public async Task<object> ProfileUpdateService(UserRegistration userRegistration)
        //{
        //    try
        //    {
        //        var result = await _userRegistrationRepository.ProfileUpdateRepository(userRegistration);
        //        return result;
        //    }
        //    catch (Exception ex)
        //    {
        //        return new { apiData = $"Internal server error: {ex.Message}" };
        //    }

        //}

        //public async Task<object> GetUserDetailsByIdService(string userRegistration)
        //{
        //    try
        //    {
        //        var result = await _userRegistrationRepository.GetUserByIdAsync(recordId);
        //        return result;
        //    }
        //    catch (Exception ex)
        //    {
        //        return new { apiData = $"Internal server error: {ex.Message}" };
        //    }
        //}

        public async Task<List<Dictionary<string, object>>> GetUsersAsync()
        {
            return await _userRegistrationRepository.GetUsersAsync();
        }

        public async Task<Dictionary<string, object>> CreateUserAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.InsertUserAsync(data);
        }

        public async Task<Dictionary<string, object>> CreatePortalUserAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.InsertPortalUserAsync(data);
        }

        public async Task<List<Dictionary<string, object>>> GetPortalUsersAsync()
        {
            return await _userRegistrationRepository.GetPortalUsersAsync();
        }

        public async Task<Dictionary<string, object>> UpdatePortalUserAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.UpdatePortalUserAsync(data);
        }

        public async Task<Dictionary<string, object>> DeletePortalUserAsync(string recordId)
        {
            return await _userRegistrationRepository.DeletePortalUserAsync(recordId);
        }

        public async Task<Dictionary<string, object>> UpdateUserAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.UpdateUserAsync(data);
        }

        public async Task<Dictionary<string, object>> DeleteUserAsync(string recordId)
        {
            return await _userRegistrationRepository.DeleteUserAsync(recordId);
        }

        public async Task<Dictionary<string, object>?> GetUserByIdAsync(string recordId)
        {
            return await _userRegistrationRepository.GetUserByIdAsync(recordId);
        }

        public async Task<Dictionary<string, object>?> GetUserByEmailAsync(string email)
        {
            return await _userRegistrationRepository.GetUserByEmailAsync(email);
        }

        public async Task<Dictionary<string, object>> ProfileUpdateAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.ProfileUpdateAsync(data);
        }

        public async Task<Dictionary<string, object>> ChangePasswordAsync(string email, string currentPassword, string newPassword)
        {
            return await _userRegistrationRepository.ChangePasswordAsync(email, currentPassword, newPassword);
        }

        public async Task<Dictionary<string, object>> RegisterWithOTPAsync(Dictionary<string, object> data)
        {
            return await _userRegistrationRepository.RegisterWithOTPAsync(data);
        }

    }
}

