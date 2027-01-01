using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.Configuration;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;


namespace LiveGenFormEngineServer.Services
{
    public class JwtTokenGenerationService
    {

        // private readonly string _connectionString;
        private readonly IConfiguration _configuration;
        private readonly SqlConnectionService _sqlConnectionService;
        private readonly DataConversionHelper _dataConversionHelper;
        private readonly AppSettingUtilityService _appSettingUtilityService;

        public JwtTokenGenerationService(SqlConnectionService sqlConnectionService, DataConversionHelper dataConversionHelper, IConfiguration configuration,
                    AppSettingUtilityService appSettingUtilityService)
        {
            _dataConversionHelper = dataConversionHelper;
            _sqlConnectionService = sqlConnectionService;
            _appSettingUtilityService = appSettingUtilityService;
            _configuration = configuration;
        }

        public string GenerateToken(
            string email,
            string userId,
            string? userSchemaName = null,
            string? tenantCode = null,
            string? roleName = null,
            int? clientId = null)
        {
            try
            {
                RefreshAppSettings();

                // Create AppSettingUtilityService class instance to read JWT settings from DB or config
                //var appSettingUtilityService = new AppSettingUtilityService(_sqlConnectionService, _dataConversionHelper);

                // Read secret key used for signing the JWT
                string secretKey = _appSettingUtilityService.GetJwtSecretKey();

                // Read JWT issuer (the "who issued the token")
                string issuer = _appSettingUtilityService.GetJwtIssuer();

                // Read JWT audience (the "who should accept the token")
                string audience = _appSettingUtilityService.GetJwtAudience();

                // Read token validity time in minutes
                int sessionTime = _appSettingUtilityService.GetSessionTimeInMinute();


                // -------------------------------------------------------
                // 1) CREATE JWT CLAIMS
                // -------------------------------------------------------

                var claims = new List<Claim>
                {
                    new Claim("UserId", userId),
                    new Claim("UserEmail", email)
                };

                if (!string.IsNullOrWhiteSpace(userSchemaName))
                    claims.Add(new Claim("UserSchemaName", userSchemaName));

                if (!string.IsNullOrWhiteSpace(tenantCode))
                    claims.Add(new Claim("TenantCode", tenantCode));

                if (!string.IsNullOrWhiteSpace(roleName))
                    claims.Add(new Claim("RoleName", roleName));

                if (clientId.HasValue)
                    claims.Add(new Claim("ClientId", clientId.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)));


                //JwtSecurityTokenHandler.DefaultInboundClaimTypeMap.Clear();
                //JwtSecurityTokenHandler.DefaultOutboundClaimTypeMap.Clear();

                //// The claims represent user identity inside the token
                //var claims = new[]
                //{
                //    // "sub" (Subject)  unique GUID for the user
                //    new Claim(JwtRegisteredClaimNames.Sub, userId),

                //    // Standard JWT claim for user email
                //    new Claim(JwtRegisteredClaimNames.Email, email),

                //    // .NET Identity compatible email claim
                //    new Claim("email", email)
                //};


                // -------------------------------------------------------
                // 2) CREATE SIGNING CREDENTIALS
                // -------------------------------------------------------

                // Convert secret key into bytes for hashing
                var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));

                // Choose hashing algorithm used to sign the token
                var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);


                // -------------------------------------------------------
                // 3) BUILD THE JWT TOKEN OBJECT
                // -------------------------------------------------------

                var token = new JwtSecurityToken(
                    issuer: issuer,                       // The issuer of the token
                    audience: audience,                   // The accepted audience
                    claims: claims,                       // The user identity and data
                    expires: DateTime.UtcNow.AddMinutes(sessionTime),  // Expiration time
                    signingCredentials: creds             // HMAC-SHA256 signature
                );


                // -------------------------------------------------------
                // 4) CONVERT JWT OBJECT INTO STRING
                // -------------------------------------------------------

                // JwtSecurityTokenHandler converts the token object into a compact string
                var tokenHandler = new JwtSecurityTokenHandler();

                // The actual JWT string (Header.Payload.Signature)
                var jwtToken = tokenHandler.WriteToken(token);


                // Token is ready and returned to the user
                return jwtToken;
            }
            catch (ArgumentException ex)
            {
                // Return message for specific input issues
                return ex.Message;
            }
            catch (Exception ex)
            {
                // Catch all unexpected errors
                return $"Internal server error: {ex.Message}";
            }
        }



        public string GenerateTokenForMobileRegister(string licenseCode, string userName, DateTime registerDate, DateTime expiryDate)
        {
            try
            {
                RefreshAppSettings();
                //var appSettingUtilityService = appSettingUtilityService.GetAppSettingValues("1001");

                string secretKey = _appSettingUtilityService.GetJwtSecretKey();
                string issuer = _appSettingUtilityService.GetJwtIssuer();
                string audience = _appSettingUtilityService.GetJwtAudience();
                int sessionTime = _appSettingUtilityService.GetSessionTimeInMinute();

                //  Create claims (fixed commas and valid claim types)
                var claims = new[]
                {
                    new Claim(ClaimTypes.Name, userName),
                    new Claim("UserEmail", userName ?? string.Empty),
                    new Claim("LicenseCode", licenseCode),
                    new Claim("RegisterDate", registerDate.ToString("yyyy-MM-dd")),
                    new Claim("ExpiryDate", expiryDate.ToString("yyyy-MM-dd"))
                };

                //  Generate signing credentials
                var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));
                var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

                var remainingTime = expiryDate.ToUniversalTime() - DateTime.UtcNow;

                var token = new JwtSecurityToken(
                    issuer: issuer,
                    audience: audience,
                    claims: claims,
                    expires: DateTime.UtcNow.Add(remainingTime),
                    signingCredentials: creds
                );

                //  Write and return JWT token
                var tokenHandler = new JwtSecurityTokenHandler();
                return tokenHandler.WriteToken(token);
            }
            catch (ArgumentException ex)
            {
                return $"Argument error: {ex.Message}";
            }
            catch (Exception ex)
            {
                return $"Internal server error: {ex.Message}";
            }
        }

        public string GenerateTokenForMobileQrSecrateKey(string qrSecrateKey, string userEmail, string createdBy)
        {
            try
            {
                RefreshAppSettings();
                string secretKey = _appSettingUtilityService.GetJwtSecretKey();
                string issuer = _appSettingUtilityService.GetJwtIssuer();
                string audience = _appSettingUtilityService.GetJwtAudience();
                int sessionTime = _appSettingUtilityService.GetSessionTimeInMinute();

                var claims = new[]
                {
                    new Claim("UserEmail", userEmail ?? string.Empty),
                    new Claim("QrSecrateKey", qrSecrateKey ?? string.Empty),
                    new Claim("CreatedBy", createdBy ?? string.Empty),
                };

                var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));
                var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

                var token = new JwtSecurityToken(
                    issuer: issuer,
                    audience: audience,
                    claims: claims,
                    expires: DateTime.UtcNow.AddMinutes(sessionTime),
                    signingCredentials: creds
                );

                var tokenHandler = new JwtSecurityTokenHandler();
                return tokenHandler.WriteToken(token);
            }
            catch (Exception ex)
            {
                return $"Internal server error: {ex.Message}";
            }
        }

        public Dictionary<string, string> ValidateMobileQrSecrateToken(string token)
        {
            try
            {
                string secretKey = _appSettingUtilityService.GetJwtSecretKey();
                string issuer = _appSettingUtilityService.GetJwtIssuer();
                string audience = _appSettingUtilityService.GetJwtAudience();

                var tokenHandler = new JwtSecurityTokenHandler();
                var key = Encoding.UTF8.GetBytes(secretKey);

                var validationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ValidateIssuer = true,
                    ValidIssuer = issuer,
                    ValidateAudience = true,
                    ValidAudience = audience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                };

                var principal = tokenHandler.ValidateToken(token, validationParameters, out SecurityToken _);
                var claims = principal.Claims.ToDictionary(c => c.Type, c => c.Value);

                return new Dictionary<string, string>
                {
                    { "UserEmail", claims.ContainsKey("UserEmail") ? claims["UserEmail"] : "" },
                    { "QrSecrateKey", claims.ContainsKey("QrSecrateKey") ? claims["QrSecrateKey"] : "" },
                    { "CreatedBy", claims.ContainsKey("CreatedBy") ? claims["CreatedBy"] : "" }
                };
            }
            catch (SecurityTokenExpiredException)
            {
                return new Dictionary<string, string> { { "Error", "Token has expired" } };
            }
            catch (SecurityTokenException ex)
            {
                return new Dictionary<string, string> { { "Error", $"Invalid token: {ex.Message}" } };
            }
            catch (Exception ex)
            {
                return new Dictionary<string, string> { { "Error", $"Internal error: {ex.Message}" } };
            }
        }

        public Dictionary<string, string> ValidateTheMobileTokenForJobLoading(string token)
        {
            try
            {
                var appSettingUtilityService = new AppSettingUtilityService(_sqlConnectionService, _dataConversionHelper);

                string secretKey = appSettingUtilityService.GetJwtSecretKey();
                string issuer = appSettingUtilityService.GetJwtIssuer();
                string audience = appSettingUtilityService.GetJwtAudience();

                //  Setup token validation parameters
                var tokenHandler = new JwtSecurityTokenHandler();
                var key = Encoding.UTF8.GetBytes(secretKey);

                var validationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ValidateIssuer = true,
                    ValidIssuer = issuer,
                    ValidateAudience = true,
                    ValidAudience = audience,
                    ValidateLifetime = true, // ensures token hasn't expired
                    ClockSkew = TimeSpan.Zero
                };

                //  Validate and decode token
                var principal = tokenHandler.ValidateToken(token, validationParameters, out SecurityToken validatedToken);

                //  Extract claims
                var claims = principal.Claims.ToDictionary(c => c.Type, c => c.Value);

                return new Dictionary<string, string>
                {
                    { "UserName", claims.ContainsKey(ClaimTypes.Name) ? claims[ClaimTypes.Name] : "" },
                    { "LicenseCode", claims.ContainsKey("LicenseCode") ? claims["LicenseCode"] : "" },
                    { "RegisterDate", claims.ContainsKey("RegisterDate") ? claims["RegisterDate"] : "" },
                    { "ExpiryDate", claims.ContainsKey("ExpiryDate") ? claims["ExpiryDate"] : "" }
                };
            }
            catch (SecurityTokenExpiredException)
            {
                return new Dictionary<string, string> { { "Error", "Token has expired" } };
            }
            catch (SecurityTokenException ex)
            {
                return new Dictionary<string, string> { { "Error", $"Invalid token: {ex.Message}" } };
            }
            catch (Exception ex)
            {
                return new Dictionary<string, string> { { "Error", $"Internal error: {ex.Message}" } };
            }
        }

        private void RefreshAppSettings()
        {
            // App settings are cached in a singleton, so refresh before issuing a new JWT.
            _appSettingUtilityService.GetAppSettingValues("1001").GetAwaiter().GetResult();
        }


    }
}
