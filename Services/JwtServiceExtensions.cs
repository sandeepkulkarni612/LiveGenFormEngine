using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Namotion.Reflection;
using System.Text;

namespace LiveGenFormEngineServer.Services
{
    public static class JwtServiceExtensions
    {
        public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration configuration, SqlConnectionService sqlConnectionService, DataConversionHelper dataConversionHelper)
        {
            // It's better to inject AppSettingUtilityService via DI, but for now, creating instance here
            var appSettingUtilityService = new AppSettingUtilityService(sqlConnectionService, dataConversionHelper);

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.SaveToken = true;
                options.RequireHttpsMetadata = false; // Set true in production
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = appSettingUtilityService.GetJwtIssuer()
                                  ?? throw new InvalidOperationException("Jwt:Issuer not configured"),
                    ValidAudience = appSettingUtilityService.GetJwtAudience()
                                  ?? throw new InvalidOperationException("Jwt:Audience not configured"),
                    IssuerSigningKey = new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(appSettingUtilityService.GetJwtSecretKey()
                                               ?? throw new InvalidOperationException("Jwt:Key not configured"))
                    ),
                    ClockSkew = TimeSpan.FromMinutes(5)
                };
            });

            return services;
        }
    }
}
