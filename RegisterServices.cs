
//using LiveGenFormEngineServer.Background_Workers;
using EmailBackgroundWorkerOnly.Services;
using EmailBackgroundWorkerOnly.WebSockets;
using LiveGenFormEngineServer.Background_Workers;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Repositories;
using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.Extensions.Configuration;


public class RegisterServices
{
    public static void Register(IServiceCollection services)
    {
        // Application Run time Make a Single Tone Instance 
        // SQL Connection Service
        services.AddSingleton<SqlConnectionService>();

        // PostgreSQL Query Executor
        services.AddScoped<PgSqlQueryExecutor, PgSqlQueryExecutor>();

        //// Background workers
        services.AddHostedService<EmailSendWorker>();
        services.AddHostedService<EmailBounceWorker>();

        // Notification sync background service (email jobs + document expiry)
        services.AddHostedService<NotificationSyncBackgroundService>();

        // Daily cleanup for soft-deleted form documents.
        services.AddHostedService<FormDocumentDetailsCleanupWorker>();

        // Notification repository (raw SQL)
        services.AddScoped<INotificationRepository, NotificationRepository>();

        // Key Case Converter
        services.AddSingleton<KeyCaseConverter>();

        // Data Conversion Helper
        services.AddSingleton<DataConversionHelper>();

        // Form Code Generator
        services.AddSingleton<FormCodeGenerator>();

        // Angular Hosted Service
        services.AddSingleton<AngularHostedService>();

        // PostgreSQL Data Type Helper
        services.AddSingleton<PostgreSqlDataTypeHelper>();

        // WebSocket connection manager
        services.AddSingleton<WebSocketConnectionManager>();

        // Local Ollama/OpenAI-compatible HTTP endpoint used by AIController.
        services.AddHttpClient("LiveGenAI", client =>
        {
            client.Timeout = TimeSpan.FromMinutes(60);
        });

        // File Path Service
        services.AddSingleton<AppSettingUtilityService>();

        // Hash and Salt PAssword Service
        services.AddSingleton<PasswordHashService>();

        services.AddSingleton<SecretsKeyGenerator>();

        services.AddSingleton<ClientHelperUitilityService>();

        // JWT Token Generation 
        services.AddScoped<JwtTokenGenerationService>();    

        // Register DatabaseService and DatabaseRepository
        //services.AddScoped<LiveGenFormEngineServer.Repository.IDatabaseRepository>(provider =>
        //{
        //    var sqlConnService = provider.GetRequiredService<SqlConnectionService>();
        //    return new LiveGenFormEngineServer.Repository.DatabaseRepository(sqlConnService.GetConnectionString());
        //});
        services.AddScoped<IDatabaseService, DatabaseService>();
        services.AddScoped<IDatabaseRepository, DatabaseRepository>();

        //// Start Angular Service


        // Autometic Backup Service for Database and Uploaded Files
        // services.AddHostedService<PowerShellBackupService>();

        // Autometic  Uploaded files convert to base64 for Restored files when path change
        // services.AddScoped<CronJobBackgroundService>();

        ////Background Worker
        //// For Email Sending and Status Updating
        //services.AddSingleton<BackgroundData1>();
        //services.AddHostedService<BackgroundProcessor1>();

        //// For Email Sended Status Update
        //services.AddSingleton<BackgroundData2>();
        //services.AddHostedService<BackgroundProcessor2>();

     

        services.AddScoped<IFileService, FileService>();

        services.AddScoped<FileUploadService>();
        services.AddScoped<IFileUploadService, FileUploadService>();

        // Token Validation Service
        services.AddScoped<IHeaderTokenValidationService, HeaderTokenValidationService>();

        services.AddScoped<StringUtilityService>();

        services.AddScoped<IClientService, ClientService>();
        services.AddScoped<ICompanySettingsService, CompanySettingsService>();
        services.AddScoped<ClientRepository>();

        services.AddScoped<LoginService>();
        services.AddScoped<LoginRepository>();
        services.AddScoped<IAuthenticatorService, AuthenticatorService>();

        services.AddScoped<UserRegistrationService>();
        services.AddScoped<UserRegistrationRepository>();

        services.AddScoped<StickyNotesService>();
        services.AddScoped<StickyNotesRepository>();

        services.AddScoped<KnowledgeHubService>();
        services.AddScoped<KnowledgeHubRepository>();

        services.AddScoped<WhiteboardService>();
        services.AddScoped<WhiteboardRepository>();

        services.AddScoped<BrainstormService>();
        services.AddScoped<BrainstormRepository>();

        services.AddScoped<CalendarEventsService>();
        services.AddScoped<CalendarEventsRepository>();

        services.AddScoped<LiveMeetingService>();
        services.AddScoped<LiveMeetingRepository>();

        services.AddScoped<RoleService>();
        services.AddScoped<RoleRepository>();

        services.AddScoped<EmailService>();
        services.AddScoped<EmailRepository>();

        services.AddScoped<CommonDataUpdateService>();
        services.AddScoped<CommonDataUpdateRepository>();

        services.AddScoped<IFormCSSService, FormCSSService>();
        services.AddScoped<IFormCSSRepository, FormCSSRepository>();

        services.AddScoped<ISampleFormsService, SampleFormsService>();
        services.AddScoped<ISampleFormsRepository, SampleFormsRepository>();

        services.AddScoped<IFormFieldSettingService, FormFieldSettingService>();
        services.AddScoped<IFormFieldSettingRepository, FormFieldSettingRepository>();

        services.AddScoped<IFormGridSettingsService, FormGridSettingsService>();
        services.AddScoped<IFormGridSettingsRepository, FormGridSettingsRepository>();

        services.AddScoped<IFormGenerationService, FormGenerationService>();
        services.AddScoped<IFormGenerationRepository, FormGenerationRepository>();

        services.AddScoped<FormOperationsService>();
        services.AddScoped<FormOperationsRepository>();
        services.AddScoped<IMobileDataOperationService, MobileDataOperationService>();
        services.AddScoped<FormWorkflowRepository>();
        services.AddScoped<IFormWorkflowService, FormWorkflowService>();
        services.AddScoped<FormAuditTrailRepository>();
        services.AddScoped<IFormAuditTrailService, FormAuditTrailService>();
        services.AddScoped<IEmployeeDocumentService, EmployeeDocumentService>();
        services.AddScoped<IFormHelpStepService, FormHelpStepService>();
        services.AddScoped<IAIFormTrainerService, AIFormTrainerService>();
        services.AddScoped<LiveGenFormEngineServer.Controllers.AIController>();
        services.AddScoped<IAIFormGenerationService, AIFormGenerationService>();
        services.AddSingleton<IAIFormTrainerAutomationService, AIFormTrainerAutomationService>();
        services.AddScoped<ILeaveManagementService, LeaveManagementService>();

        services.AddScoped<IMobileUsersService, MobileUsersService>();
        services.AddScoped<IMobileUsersRepository, MobileUsersRepository>();

        // Notifications
        //services.AddScoped<NotificationsServices>();
        //services.AddScoped<NotificationsRepository>();

        services.AddSingleton<IEncryptionService>(sp =>
        {
            var config = sp.GetRequiredService<IConfiguration>();
            var appSettings = sp.GetRequiredService<AppSettingUtilityService>();

            var encryptionKey =
                config["Security:TextEncryptionKey"]
                ?? Environment.GetEnvironmentVariable("LIVEGEN_TEXT_ENCRYPTION_KEY")
                ?? appSettings.GetJwtSecretKey();

            if (string.IsNullOrWhiteSpace(encryptionKey))
            {
                throw new InvalidOperationException("Encryption key not configured. Set Security:TextEncryptionKey or LIVEGEN_TEXT_ENCRYPTION_KEY.");
            }

            return new TextSecureEncryptionService(encryptionKey);
        });

        services.AddScoped<DocumentExpirtionCheckService>();

        //Update the mail delivery status for bounce notification
        // services.AddScoped<MailDeliveryStatus>();

        // PDF Services
        services.AddScoped<PdfGenerationService>();

        // Field Option Resolver  resolves select/multiselect display text from form_css.form_json
        services.AddScoped<FormFieldOptionResolverService>();

        // CheckBox List Upload Service
        services.AddScoped<ICheckBoxListService, CheckBoxListService>();

        // Base 64 File Conversion Service
        services.AddScoped<FileConvertToBase64Service>();

        // AES File Encryption Utility Service
        services.AddScoped<AESFileEncryptionUtilityService>();

        // Cloud Drive File Service
        services.AddHttpClient("CloudDrive");
        services.AddScoped<CloudFileRepository>();
        services.AddScoped<ICloudFileService, CloudFileService>();


        //services.AddHostedService<ICheckBoxListService>();

        // Background Worker
        //builder.Services.AddSingleton<BackgroundData>();
        //builder.Services.AddHostedService<BackgroundProcessor1>();

        //// PDF Services
        //services.AddSingleton<DinkToPdf.Contracts.ITools, DinkToPdf.PdfTools>();
        //services.AddSingleton<DinkToPdf.Contracts.IConverter, DinkToPdf.SynchronizedConverter>();
        //services.AddSingleton<PdfGenerationService>();

        //services.AddScoped<JwtTokenGenerationService>();

        //services.AddScoped<IEmailService, SmtpEmailService>();

        //services.AddDbContext<TaskDbContext>(options =>
        //options.UseSqlServer("name=ConnectionStrings:DefaultConnection"));

        //  services.AddDbContext<NotificationDbContext>(options =>
        //       options.UseSqlServer("name=ConnectionStrings:QJobsSQLDBConnection"));

        //services.AddDbContext<VetsDbContext>(options =>
        //     options.UseSqlServer("name=ConnectionStrings:CoreSQLDBConnection"));

        // services.AddScoped(typeof(IRepository<>), typeof(Repository<>));

        //services.AddScoped<IUserRepository, UserRepository>();
        //services.AddScoped<IUserService, UserService>();

        //services.AddScoped<IHotelRepository, HotelRepository>();
        //services.AddScoped<IHotelService, HotelService>();

        //services.AddScoped<IJsonFormsRepository, JsonFormsRepository>();
        //services.AddScoped<IJsonFormsService, JsonFormsService>();

        //services.AddScoped<PasswordHasher, PasswordHasher>();



        //services.AddScoped<TableColumnEntityService, TableColumnEntityService>();

        ///services.AddScoped<PDFReportsService, PDFReportsService>();
        ///services.AddWebSocketManager();
        // services.AddControllers();

    }
}
