using Microsoft.AspNetCore.Http;
using System.IdentityModel.Tokens.Jwt;
using Microsoft.AspNetCore.Http;

namespace LiveGenFormEngineServer.Services
{
    public interface IHeaderTokenValidationService
    {
        string? GetUserEmail();
        string? GetUserSchemaName();
        string? GetTenantCode();
        string? GetRoleName();
        bool IsTokenExpired();
        Dictionary<string, string> GetAllClaims();
    }


    public class HeaderTokenValidationService : IHeaderTokenValidationService
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public HeaderTokenValidationService(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        private HttpContext? HttpContext => _httpContextAccessor.HttpContext;

        // --------------------------------------------
        // GET USER EMAIL FROM TOKEN
        // --------------------------------------------
        public string? GetUserEmail()
        {
            var user = HttpContext?.User;
            if (user == null)
                return null;

            // Print all claims (for debugging)
            foreach (var claim in user.Claims)
            {
                Console.WriteLine($"{claim.Type} = {claim.Value}");
            }

            // Check common claim types
            return
                user.FindFirst("email")?.Value ??
                user.FindFirst(JwtRegisteredClaimNames.Email)?.Value ??
                user.FindFirst("UserEmail")?.Value ??
                user.Identity?.Name;
        }

        public string? GetUserSchemaName()
        {
            var user = HttpContext?.User;
            if (user == null)
                return null;

            return user.FindFirst("UserSchemaName")?.Value;
        }

        public string? GetTenantCode()
        {
            var user = HttpContext?.User;
            if (user == null)
                return null;

            return user.FindFirst("TenantCode")?.Value;
        }

        public string? GetRoleName()
        {
            var user = HttpContext?.User;
            if (user == null)
                return null;

            return user.FindFirst("RoleName")?.Value;
        }

        // --------------------------------------------
        // CHECK TOKEN EXPIRY
        // --------------------------------------------
        public bool IsTokenExpired()
        {
            var user = HttpContext?.User;
            if (user == null)
                return true;

            var expClaim = user.FindFirst("exp")?.Value;
            if (expClaim == null)
                return true; // If no expiry, treat as expired

            long expSeconds = long.Parse(expClaim);
            var expiryDate = DateTimeOffset.FromUnixTimeSeconds(expSeconds).UtcDateTime;

            return expiryDate < DateTime.UtcNow;
        }

        // --------------------------------------------
        // GET ALL CLAIMS IN DICTIONARY
        // --------------------------------------------
        public Dictionary<string, string> GetAllClaims()
        {
            var user = HttpContext?.User;
            if (user == null)
                return new Dictionary<string, string>();

            return user.Claims.ToDictionary(c => c.Type, c => c.Value);
        }
    }
}
