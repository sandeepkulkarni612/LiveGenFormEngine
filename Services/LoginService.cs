using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;

namespace LiveGenFormEngineServer.Services
{
    public class LoginService
    {
        private readonly LoginRepository _loginRepository;

        public LoginService(LoginRepository loginRepository, JwtTokenGenerationService tokenGenerationService, PasswordHashService passwordHashService)
        {

            _loginRepository = loginRepository;
        }

        public Task<object> LoginAsyncService(Login login, CancellationToken cancellationToken = default) =>
            _loginRepository.LoginAsyncRepository(login, cancellationToken);

        public Task<object?> CompleteAuthenticatorLoginAsync(
            string challengeId,
            CancellationToken cancellationToken = default) =>
            _loginRepository.CompleteAuthenticatorLoginAsync(challengeId, cancellationToken);


        public async Task<object> IsPasswordSetOrNotService(Login login)
        {
            try
            {
                var result = await _loginRepository.IsPasswordSetOrNotRepository(login);
                return result;
            }
            catch (Exception ex)
            {
                return new { apiData = $"Internal server error: {ex.Message}" };
            }
        }

        public async Task<object> LoginUsingEmailOTP(SendEmail otpEmail)
        {
            try
            {
                var result = await _loginRepository.LoginUsingEmailOTP(otpEmail);
                return result;
            }
            catch (Exception ex)
            {
                return new { apiData = $"Internal server error: {ex.Message}" };
            }
        }
    }
}

