# Backend modules and API

## Backend composition

The .NET web host starts from [`Program.cs`](../Program.cs). It configures
controllers, OpenAPI/Swagger, PostgreSQL-backed CORS, Bearer JWT validation,
compression, forwarded headers, WebSockets, and production static-file fallback
for the Angular build. `RegisterServices.Register(...)` adds feature services,
repositories, PostgreSQL helpers, encryption, and hosted workers. The
controller/service/repository design is not perfectly uniform: legacy modules
may call a repository directly, while newer modules such as leave management
and employee documents use service interfaces.

```mermaid
flowchart LR
    Angular[Angular pages/services] -->|HTTP JSON / files| Controllers[API controllers]
    Angular -->|WebSocket| Ws[Mapped WebSocket routes]
    Controllers --> Services[Feature services / policies]
    Services --> Repos[Repositories]
    Controllers --> Repos
    Repos --> Query[PgSqlQueryExecutor / Npgsql]
    Query --> DB[(PostgreSQL shared + tenant schemas)]
    Workers[Hosted workers] --> Repos
    Workers --> DB
    Ws --> Manager[WebSocketService / connection manager]
    Manager --> Angular
    Controllers --> AI[Configured OpenAI-compatible endpoint]
```

### Connection and data-access support

- [`SqlConnectionService`](../Connections/SqlConnectionService.cs) reads
  `ConnectionStrings:DefaultConnection` and provides the connection string.
- [`PgSqlQueryExecutor`](../Connections/PgSqlQueryExecutor.cs) and raw Npgsql
  commands are the principal PostgreSQL access mechanisms.
- [`DataConversionHelper`](../UtilityHelper/DataConversionHelper.cs),
  `DbOutputConversion`, `KeyCaseConverter`, and
  `PostgreSqlDataTypeHelper` convert database values/schema/types.
- [`FormCodeGenerator`](../UtilityHelper/FormCodeGenerator.cs) supports form
  table/form identifiers. `AppSettingUtilityService` loads shared client
  configuration from the database, including JWT and AI settings.
- [`DatabaseCorsPolicyProvider`](../Services/DatabaseCorsPolicyProvider.cs)
  fetches enabled allowed origins from `livegen.cors_allowed_origins` with a
  one-minute in-memory cache.

## Controller modules

All active controller paths are listed in the [API inventory](#active-http-api).
Controllers below use `api/[controller]` unless otherwise noted. A route marked
`[Authorize]` or `[AllowAnonymous]` is explicit in the controller; do not infer
authorization solely from whether an Angular route is guarded.

| Module | Controllers | Responsibility and principal dependencies |
| --- | --- | --- |
| Form metadata and records | `DatabaseController`, `FormGenerationController`, `FormOperationsController`, `FormCSSController`, `FormFieldSettingController`, `FormGridSettingsController`, `CommonDataUpdateController`, `CheckBoxListController` | Dynamic form/schema setup, data CRUD, lookup controls, grids, CSS, field settings, checkbox data. Record operations also coordinate role permissions, audit and workflow services. |
| Form features | `SampleFormsController`, `FormHelpStepsController`, `FormAuditTrailController`, `FormWorkflowController`, `ReportController` | Sample catalog, usage help, audit, approvals/deferred writes, export/report generation. |
| Identity and access | `LoginController`, `SecurityController`, `UserRegistrationController`, `RoleController`, `ClientController` | Login/OTP, registration, role assignment/form permissions, tenant/client configuration, token/encryption helpers. |
| Mobile | `MobileUsersController`, `MobileDataOperationController` | Mobile-user/job/licence/QR flows and mobile record requests. |
| File and document handling | `FileUploadController`, `FileConvertToBase64Controller`, `CloudFileController`, `EmployeeDocumentsController`, `SharingController` | Form file upload/download, migration/backup conversion, user cloud drive and sharing, employee document version/review lifecycle. |
| Communication and background | `EmailController`, `NotificationsController` | Email job CRUD and notification listing/read state. Email sending and synchronization run in workers. |
| Collaboration and business | `CalendarEventsController`, `LiveMeetingController`, `LeaveManagementController`, `BrainstormController`, `StickyNotesController`, `WhiteboardController` | User/team events, settings, leave, ideas, notes and boards. |
| Knowledge / public | `KnowledgeHubController`, `PublicStatsController` | Articles/public article retrieval, public stats/time. |
| AI | `AIController` | Form schema generation, suggestions/validation, grid command parsing, chat and document authoring. |

### Services, interfaces and dependencies

Interfaces are declared alongside implementation files; there is no separate
top-level `Interfaces/` folder. `RegisterServices.cs` registers the active
dependency-injection mappings. Service groups include:

- **Forms:** `IFormGenerationService`/`FormGenerationService`,
  `IFormCSSService`/`FormCSSService`,
  `IFormFieldSettingService`/`FormFieldSettingService`,
  `IFormGridSettingsService`/`FormGridSettingsService`,
  `ISampleFormsService`/`SampleFormsService`,
  `FormOperationsService`, `IFormWorkflowService`/`FormWorkflowService`,
  `IFormAuditTrailService`/`FormAuditTrailService`,
  `IFormHelpStepService`/`FormHelpStepService`,
  `ICheckBoxListService`/`CheckBoxListService`,
  `FormFieldOptionResolverService`, and `MobileDataOperationService`.
- **Identity/access:** `LoginService`, `UserRegistrationService`,
  `ClientService`, `RoleService`, `JwtTokenGenerationService`,
  `HeaderTokenValidationService`, `PasswordHashService`, and
  `IEncryptionService`/`TextSecureEncryptionService`.
- **Files and output:** `IFileService`/`FileService`,
  `IFileUploadService`/`FileUploadService`,
  `ICloudFileService`/`CloudFileService`, `FileConvertToBase64Service`,
  `AESFileEncryptionUtilityService`, `PdfGenerationService`,
  `SharingService`, and `ZohoWorkDriveService`.
- **Business/collaboration:** `CalendarEventsService`, `LiveMeetingService`,
  `ILeaveManagementService`/`LeaveManagementService`,
  `IEmployeeDocumentService`/`EmployeeDocumentService`,
  `KnowledgeHubService`, `BrainstormService`, `StickyNotesService`,
  `WhiteboardService`, `EmailService`, and notification repository services.
- **Infrastructure:** `DatabaseService`, `ServerHealthService`,
  `DatabaseBackupService`, `DatabaseServerBackupService`,
  `AngularHostedService`, `WebSocketService`, `DocumentExpirtionCheckService`,
  `DatabaseCorsPolicyProvider`, `JwtServiceExtensions`, `SendEmailService`,
  and `MailDeliveryStatus`.
- **AI schema support:** `AIFormSchemaRepair` normalizes model output against
  stored control types/sample structures; `AIFormSchemaValidator` validates
  generated schemas. Both are used by `AIController`.

The codebase also contains older or unregistered classes, including
`ReportService`, `GetDataService`, `NotificationsServices`,
`CronJobBackgroundService`, `PowerShellBackupService`, and the numbered
background processors. Presence of a class does not establish that it is
currently active; actual hosted services are called out below.

### Repository/data-access inventory

Repositories include: `DatabaseRepository`, `FormGenerationRepository`,
`FormOperationsRepository`, `FormCSSRepository`, `FormFieldSettingRepository`,
`FormGridSettingsRepository`, `SampleFormsRepository`,
`FormWorkflowRepository`, `FormAuditTrailRepository`,
`NotificationRepository`,
`NotificationsRepository`, `Notifications1Repository`,
`ClientRepository`, `LoginRepository`, `UserRegistrationRepository`,
`RoleRepository`, `MobileUsersRepository`, `FileUploadRepository`,
`FileConvertToBase64Repository`, `CloudFileRepository`, `EmailRepository`,
`CalendarEventsRepository`, `LiveMeetingRepository`, `KnowledgeHubRepository`,
`BrainstormRepository`, `StickyNotesRepository`, `WhiteboardRepository`,
`CommonDataUpdateRepository`, `CheckBoxListRepository`, `ReportRepository`,
`SharingRepository`, `DatabaseBackupRepository`, and `SelectRepository`.
Repository interfaces currently declared in this directory include
`IDatabaseRepository`, `IFormCSSRepository`, `IFormFieldSettingRepository`,
`IFormGridSettingsRepository`, `IFormGenerationRepository`,
`IMobileUsersRepository`, `INotificationRepository`, and
`ISampleFormsRepository`.

### DTOs and shared model types

The `Models/` folder contains request/response/shared types:

- Form operations and setup: `FormOperation`, `CreateForm`, `UpdateForm`,
  `LoadDropdown`, `FormNames`, `FormCSS`, `FormUpdateOtpRequest`,
  `CreateSampleFormRequest`, `SampleFormResponse`, `ControlType`, `DataType`,
  `TableColumnInfo`, `DBProcessResult`, `CommonPayload`.
- Auth/users/mobile: `Login`, `UserRegistration`, `MobileGetByRecordRequest`,
  `MobileUpdateRequest`.
- Workflows/audit: `FormWorkflowConfiguration`, `FormWorkflowStage`,
  `FormWorkflowFieldTrigger`, `FormWorkflowDecision`, `FormAuditEventResponse`,
  `FormAuditSearchResponse`.
- Employee documents: directory/category/document responses, upload/review/
  metadata requests, download response in `EmployeeDocumentModels.cs`.
- Leave: directory/employee/type/balance/request/report response and
  create/update/review request records in `LeaveManagementModels.cs`.
- Collaboration and integrations: calendar event, brainstorm idea/comment/
  vote/task/search, live meeting settings, whiteboard/notes, notifications,
  email, reports, and public booking request models.
- AI request/response records are declared inside `AIController.cs`, not in a
  separate top-level DTO namespace.

## Active HTTP API

The following inventory includes active attribute-declared controller routes.
Controller base paths are case-preserving, e.g. `api/FormOperations`.
Commented-out action attributes/endpoints are omitted. Parameters in braces are
route parameters; query/body contracts are defined in the controller action
signatures and model types. See Development Swagger for generated request
schemas.

### System and diagnostics

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health response |
| GET | `/api/status` | Startup status string |
| GET | `/api/instance-info` | Process/port/request diagnostic |
| GET | `/api/AI/ping` | AI configuration status; `[AllowAnonymous]` |

### Forms, schema, records and design

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/Database/CreateForm` | Create form/table |
| POST | `/api/Database/UpdateForm` | Update form definition |
| POST | `/api/Database/SendFormUpdateOtp` | Request form update OTP |
| GET | `/api/Database/GetFormUpdateHistory/{formCode}` | Form update history |
| POST | `/api/Database/DeleteForm` | Delete form |
| GET | `/api/Database/GetTableColumn/{formCode}` | Table-column metadata |
| GET | `/api/Database/GetAllDataTypes` | Supported SQL data types |
| GET | `/api/Database/GetAllFormControls` | Builder controls |
| GET | `/api/Database/GetAllValidationPatterns` | Validation patterns |
| GET | `/api/Database/LoadAllTableColumnListForDropDown/{formCode}` | Column lookup choices |
| POST | `/api/FormGeneration/LoadDropDownValues` | Load dropdown values |
| POST | `/api/FormOperations/ExecuteOperation` | Authenticated form-record operation; role/access/workflow/audit checks |
| POST | `/api/FormOperations/MobileExecuteOperation` | Anonymous mobile operation limited to INSERT, UPDATE, GETBYRECORDID |
| POST | `/api/FormOperations/UpdateFieldData` | Update field data |
| POST | `/api/FormOperations/LoadDropDownValues` | Load dropdown values |
| POST | `/api/FormOperations/LoadDropDownValuesForMobile` | Mobile dropdown lookup |
| GET | `/api/FormOperations/GetTableColumnsNameForMobileOnEditList/{tableName}` | Mobile edit-list columns |
| GET | `/api/FormOperations/ListOFAllFormsForMobile` | Mobile form list |
| POST | `/api/FormOperations/GetReportData` | Load report data |
| POST | `/api/FormOperations/ExecuteOperationByLink` | Execute link-based operation |
| POST | `/api/FormOperations/DeleteMultipleRecords` | Bulk record delete |
| POST | `/api/CommonDataUpdate/UpdateApplicatinFormFieldData` | Shared form-field update |
| POST | `/api/CheckBoxList/InsertCheckBoxList` | Insert checkbox options |
| GET | `/api/CheckBoxList/GenerateUniqueGuid` | Generate identifier |
| POST | `/api/CheckBoxList/GetSelectedCheckBoxList` | Selected checkbox values |
| POST | `/api/CheckBoxList/GetAllCheckBoxList` | Checkbox options |
| GET | `/api/FormCSS/ListOfAllFormNames` | Form list for styling |
| GET | `/api/FormCSS/GetFormDesignCssService/{formCode}` | Designer CSS/control labels |
| GET | `/api/FormCSS/GetFormCssGridSettingViewService/{formCode}` | Grid styling view |
| GET | `/api/FormCSS/GetFormCssByRecordIdService/{recordId}` | CSS by record |
| GET | `/api/FormFieldSetting/GetFormFieldInformation/{formCode}` | Field definitions |
| GET | `/api/FormFieldSetting/GetFormFieldInformationForGridSettingView/{formCode}` | Field definitions for grid settings |
| GET | `/api/FormFieldSetting/GetFormFieldInformationByRecordId/{recordId}` | Field settings by ID |
| GET | `/api/FormGridSettings/GetFormGridColumnsList/{formCode}` | Grid column list |
| GET | `/api/FormGridSettings/GetFormGridInformationForGridSettingView/{formCode}` | Grid settings view |
| GET | `/api/FormGridSettings/GetFormGridInformationByRecordId/{recordId}` | Grid settings by ID |
| GET | `/api/SampleForms` | Active sample forms |
| GET | `/api/SampleForms/{formCode}` | Sample by form code |
| POST | `/api/SampleForms` | Create/save sample form |
| GET | `/api/FormHelpSteps` | List help steps |
| GET | `/api/FormHelpSteps/{recordId:guid}` | Get help step |
| POST | `/api/FormHelpSteps` | Create help step |
| PUT | `/api/FormHelpSteps/{recordId:guid}` | Update help step |
| DELETE | `/api/FormHelpSteps/{recordId:guid}` | Delete help step |

### AI endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/AI/generate-form` | Generate or edit form schema |
| POST | `/api/AI/suggest-values` | Suggest values for empty form fields |
| POST | `/api/AI/validate-form` | Review form data and return logical issues |
| POST | `/api/AI/grid-command` | Parse natural-language grid command |
| POST | `/api/AI/chat` | Context/history-aware assistant response |
| POST | `/api/AI/generate-document` | Generate document content |
| POST | `/api/AI/edit-document` | Apply natural-language document edits |

Except `ping`, `AIController` has class-level `[Authorize]`.

### Workflow, audit and reports

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/FormWorkflow/Configuration/{formCode}` | Read workflow config |
| POST | `/api/FormWorkflow/SaveConfiguration` | Save workflow config |
| GET | `/api/FormWorkflow/MyApprovals` | Current user's pending approvals |
| POST | `/api/FormWorkflow/FormRecords/{formCode}/Statuses` | Batch record status lookup |
| GET | `/api/FormWorkflow/FormRecords/{formCode}/{formRecordId:guid}/History` | Workflow history |
| GET | `/api/FormWorkflow/Record/{workflowRecordId:guid}` | Approval record |
| POST | `/api/FormWorkflow/Decide` | Approve/reject decision |
| GET | `/api/FormAuditTrail` | Search audit events |
| GET | `/api/Report/Generate-Html-To-pdf` | HTML-to-PDF export |
| POST | `/api/Report/ExportToImage` | Export image |
| POST | `/api/Report/ExportToPDF` | Export PDF |

Other report export action attributes in `ReportController` are commented out
and are not active routes based on this source.

### Identity, clients and roles

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/Login/UserLogin` | User login |
| POST | `/api/Login/IsPasswordSetOrNot` | Password state check |
| POST | `/api/Login/LoginUsingEmailOTP` | OTP login |
| GET | `/api/UserRegistration/GetAllUsers` | List users |
| GET | `/api/UserRegistration/GetUserById/{recordId}` | User by ID |
| POST | `/api/UserRegistration/CreateUser` | Create user |
| POST | `/api/UserRegistration/CreatePortalUser` | Create portal user |
| GET | `/api/UserRegistration/GetPortalUsers` | List portal users |
| PUT | `/api/UserRegistration/UpdatePortalUser` | Update portal user |
| DELETE | `/api/UserRegistration/DeletePortalUser/{recordId}` | Delete portal user |
| PUT | `/api/UserRegistration/UpdateUser` | Update user |
| GET | `/api/UserRegistration/GetUserByEmail/{email}` | User by email |
| POST | `/api/UserRegistration/ProfileUpdate` | Update profile |
| POST | `/api/UserRegistration/ChangePassword` | Change password |
| POST | `/api/UserRegistration/RegisterWithOTP` | Register with OTP |
| DELETE | `/api/UserRegistration/DeleteUser/{recordId}` | Delete user |
| GET | `/api/client/GetAllClients` | List clients |
| GET | `/api/client/GetClientById/{recordId}` | Client by ID |
| POST | `/api/client/InsertClient` | Create client |
| PUT | `/api/client/UpdateClient` | Update client |
| DELETE | `/api/client/DeleteClient/{recordId}` | Delete client |
| GET | `/api/Role/GetAllRoles` | List roles |
| GET | `/api/Role/GetRoleById/{recordId}` | Role by ID |
| POST | `/api/Role/CreateRole` | Create role |
| PUT | `/api/Role/UpdateRole` | Update role |
| DELETE | `/api/Role/DeleteRole/{recordId}` | Delete role |
| GET | `/api/Role/GetFormAccess/{roleId}` | Role/form permissions |
| GET | `/api/Role/GetMyFormPermissions/{formCode}` | Current user's form permissions |
| POST | `/api/Role/SaveFormAccess` | Save form permissions |
| GET | `/api/Role/GetAllowedFormCodes/{roleId}` | Form codes allowed to role |
| GET | `/api/Role/GetMyStaticFormCodes` | Current user's static form list |
| GET | `/api/Role/GetAllUsersWithRoles` | Users/role assignments |
| POST | `/api/Role/AssignRoleToUser` | Assign role |
| GET | `/api/Security/encrypt` | Encryption utility action |
| GET | `/api/Security/decrypt` | Decryption utility action |

### Mobile

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/MobileUsers/GetListOfAllMobileUsers` | List mobile users |
| GET | `/api/MobileUsers/GetByRecordId/{RecordId}` | Mobile user by ID |
| POST | `/api/MobileUsers/InsertNewMobileUser` | Create mobile user |
| PUT | `/api/MobileUsers/UpdateMobileUserByRecordId` | Update mobile user |
| DELETE | `/api/MobileUsers/DeleteMobileUserByRecordId/{RecordId}/{DeletingUser}` | Delete mobile user |
| GET | `/api/MobileUsers/GetListOfAllMobileJobs` | List mobile jobs |
| GET | `/api/MobileUsers/GetMyAssignedMobileJobs` | Current user's jobs |
| POST | `/api/MobileUsers/CompleteMyAssignedMobileJob/{recordId:guid}` | Complete assigned job |
| GET | `/api/MobileUsers/GetListOfAllMobileJobsAssignedByUser/{User}` | Jobs assigned by user |
| GET | `/api/MobileUsers/GetMobileJobByRecordId/{RecordId}` | Job by ID |
| POST | `/api/MobileUsers/InsertNewMobileJob` | Create job |
| PUT | `/api/MobileUsers/UpdateMobileJobByRecordId` | Update job |
| PUT | `/api/MobileUsers/UpdateMobileJobUserOnlyByRecordId` | Update job assignee |
| DELETE | `/api/MobileUsers/DeleteMobileJobByRecordId/{RecordId}` | Delete job |
| GET | `/api/MobileUsers/RegisterLicensesCode/{RegisterCode}` | Register license code |
| GET | `/api/MobileUsers/ValidateLicenseCode/{licenseCode}` | Validate license |
| GET | `/api/MobileUsers/ValidateQrSecrateKey/{qrSecrateKey}` | Validate QR secret key |
| GET | `/api/MobileUsers/GenerateSecrateKeyToken/{qrSecrateKey}` | Generate QR secret token |
| POST | `/api/MobileDataOperation/GetByRecord` | Read mobile record |
| POST | `/api/MobileDataOperation/GetByRecordForQr` | Read QR record |
| GET | `/api/MobileDataOperation/GetByRecordForQr` | QR record lookup |
| POST | `/api/MobileDataOperation/Update` | Update mobile record |

### Files, documents and sharing

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/FileUpload/UploadFile` | Upload form file |
| GET | `/api/FileUpload/GetListOfAllDocumentsByContainerGuid/{formCode}/{recordId}` | List record documents |
| GET | `/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/{formCode}/{formName}/{recordId}/{fileUploadedColumnName}` | List files by file field |
| GET | `/api/FileUpload/OpenFiles/{formCode}/{formName}/{recordId}/{fileUploadedColumnName}` | Open files |
| GET | `/api/FileUpload/DownloadFile/{formCode}/{recordId}` | Download file |
| GET | `/api/FileUpload/ViewFile/{formCode}/{recordId}` | View file |
| POST | `/api/FileUpload/SavePhotoComment/{PhotoCommentControlName}/{dataUpdateHeader}/{dataText}` | Save photo comment |
| GET | `/api/FileUpload/DeleteDataByRecordId/{recordId}/{formCode}` | Delete record file data |
| POST | `/api/FileUpload/GetUniqueGuid/{formCode}/{ColumnHeader}` | File/control identifier |
| GET | `/api/FileUpload/LoadAllDocumentFileList/{formCode}` | List form documents |
| POST | `/api/FileConvertToBase64/UploadFileForBase64Conversion` | Convert upload to base64 |
| POST | `/api/FileConvertToBase64/RestoreFileUsingBase64` | Restore a base64 file |
| POST | `/api/FileConvertToBase64/AllFilesConvertToBase64` | Convert all files |
| POST | `/api/FileConvertToBase64/BackupAllFiles` | Back up files |
| POST | `/api/FileConvertToBase64/RestoreAllFiles` | Restore file backup |
| GET | `/api/CloudFile/list` | List cloud files `[Authorize]` |
| POST | `/api/CloudFile/upload` | Upload cloud file `[Authorize]` |
| DELETE | `/api/CloudFile/delete` | Delete file `[Authorize]` |
| POST | `/api/CloudFile/trash` | Trash file `[Authorize]` |
| GET | `/api/CloudFile/list-trash` | List trash `[Authorize]` |
| POST | `/api/CloudFile/restore` | Restore file `[Authorize]` |
| DELETE | `/api/CloudFile/empty-trash` | Empty trash `[Authorize]` |
| POST | `/api/CloudFile/create-folder` | Create folder `[Authorize]` |
| POST | `/api/CloudFile/rename` | Rename `[Authorize]` |
| POST | `/api/CloudFile/copy` | Copy `[Authorize]` |
| POST | `/api/CloudFile/copy-batch` | Copy multiple files/folders into a target folder; request body contains `sources` and `targetFolder` `[Authorize]` |
| POST | `/api/CloudFile/move` | Move `[Authorize]` |
| POST | `/api/CloudFile/move-batch` | Move multiple files/folders into a target folder; request body contains `sources` and `targetFolder` `[Authorize]` |
| GET | `/api/CloudFile/download` | Download `[Authorize]` |
| GET | `/api/CloudFile/preview` | Preview `[AllowAnonymous]` |
| POST | `/api/CloudFile/share` | Create share `[Authorize]` |
| GET | `/api/CloudFile/shared/{token}` | Access share token `[AllowAnonymous]` |
| GET | `/api/CloudFile/storage-info` | Quota/storage details `[Authorize]` |
| GET | `/api/Sharing/ShareFileLink/{formCode}/{formName}/{recordId}/{userEmail}` | Create a form-file share link |

`EmployeeDocumentsController` endpoints:

| Method | Path |
| --- | --- |
| GET | `/api/EmployeeDocuments/employees` |
| GET, POST | `/api/EmployeeDocuments/categories` |
| PATCH, DELETE | `/api/EmployeeDocuments/categories/{categoryId:guid}` |
| GET | `/api/EmployeeDocuments/documents` |
| POST | `/api/EmployeeDocuments/documents/upload` |
| PATCH | `/api/EmployeeDocuments/documents/{documentId:guid}/metadata` |
| GET | `/api/EmployeeDocuments/documents/{documentId:guid}/download` |
| POST | `/api/EmployeeDocuments/documents/{documentId:guid}/review` |
| DELETE | `/api/EmployeeDocuments/documents/{documentId:guid}` |

### Email, notifications, knowledge and collaboration

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Email/GetAllEmails` | List email jobs/config records |
| GET | `/api/Email/GetEmailById/{recordId}` | Email record |
| POST | `/api/Email/CreateEmail` | Create email |
| PUT | `/api/Email/UpdateEmail` | Update email |
| DELETE | `/api/Email/DeleteEmail/{recordId}` | Delete email |
| GET | `/api/Notifications/GetAll` | List notifications |
| GET | `/api/Notifications/UnreadCount` | Unread count |
| PATCH | `/api/Notifications/MarkAsRead/{notificationId}` | Mark one read |
| PATCH | `/api/Notifications/MarkAllAsRead` | Mark all read |
| DELETE | `/api/Notifications/PermanentDelete/{notificationId}` | Delete notification |
| GET | `/api/Notifications/EmailJobDetails/{emailJobRecordId}` | Related email job |
| POST | `/api/KnowledgeHub/AddArticle` | Create article |
| PUT | `/api/KnowledgeHub/UpdateArticle/{recordId}` | Update article |
| DELETE | `/api/KnowledgeHub/DeleteArticle/{recordId}` | Delete article |
| GET | `/api/KnowledgeHub/ListArticles` | List articles |
| GET | `/api/KnowledgeHub/PublicArticle/{recordId}` | Public article |
| GET | `/api/PublicStats/GetStats` | Public statistics |
| GET | `/api/PublicStats/GetServerTime` | Server time |
| POST | `/api/CalendarEvents/AddEvent` | Add event |
| PUT | `/api/CalendarEvents/UpdateEvent/{recordId}` | Update event |
| DELETE | `/api/CalendarEvents/DeleteEvent/{recordId}` | Delete event |
| GET | `/api/CalendarEvents/ListEvents` | List events |
| GET | `/api/CalendarEvents/ListUpcomingEvents` | Upcoming events |
| POST | `/api/CalendarEvents/SubmitBooking` | Submit booking |
| GET | `/api/LiveMeeting/GetSettings` | Read meeting settings |
| POST | `/api/LiveMeeting/SaveSettings` | Save meeting settings |
| POST | `/api/Brainstorm/SaveIdea` | Save idea |
| POST | `/api/Brainstorm/ListIdeas` | Search/list ideas |
| DELETE | `/api/Brainstorm/DeleteIdea/{ideaRecordId}` | Delete idea |
| POST | `/api/Brainstorm/AddComment/{ideaRecordId}` | Comment |
| GET | `/api/Brainstorm/ListComments/{ideaRecordId}` | List comments |
| POST | `/api/Brainstorm/Vote/{ideaRecordId}` | Vote |
| POST | `/api/Brainstorm/ConvertToTask/{ideaRecordId}` | Convert idea to task |
| GET | `/api/Brainstorm/ListNotifications` | Idea notifications |
| PUT | `/api/Brainstorm/MarkNotificationAsRead/{notificationRecordId}` | Mark notification read |
| GET | `/api/Brainstorm/IdeaHistory/{ideaRecordId}` | Idea history |
| GET | `/api/Brainstorm/ExportBoard` | Export board |
| POST | `/api/StickyNotes/AddNote` | Create note |
| PUT | `/api/StickyNotes/UpdateNote/{recordId}` | Update note |
| DELETE | `/api/StickyNotes/DeleteNote/{recordId}` | Delete note |
| GET | `/api/StickyNotes/ListNotes` | List notes |
| GET | `/api/StickyNotes/ExportBackup` | Export backup |
| POST | `/api/StickyNotes/ImportBackup` | Import backup |
| POST | `/api/StickyNotes/SendBackupToMyEmail` | Email backup |
| POST | `/api/Whiteboard/SaveBoard` | Save board |
| GET | `/api/Whiteboard/ListBoards` | List boards |
| GET | `/api/Whiteboard/GetBoard/{recordId}` | Get board |
| DELETE | `/api/Whiteboard/DeleteBoard/{recordId}` | Delete board |
| POST | `/api/Whiteboard/AddComment/{recordId}` | Add comment |
| GET | `/api/Whiteboard/ListComments/{recordId}` | List comments |

### Leave management

All routes are under the class-level `[Authorize]` controller. Admin/HR-specific
authorization is also enforced in the service layer.

| Method | Path |
| --- | --- |
| GET | `/api/LeaveManagement/employees` |
| GET | `/api/LeaveManagement/types` |
| GET, PUT, DELETE | `/api/LeaveManagement/types/{leaveTypeId:guid}` |
| POST | `/api/LeaveManagement/types` |
| GET, PUT | `/api/LeaveManagement/balances` |
| GET, POST | `/api/LeaveManagement/requests` |
| GET | `/api/LeaveManagement/requests/{requestId:guid}` |
| POST | `/api/LeaveManagement/requests/{requestId:guid}/review` |
| POST | `/api/LeaveManagement/requests/{requestId:guid}/cancel` |
| GET | `/api/LeaveManagement/report` |

## WebSocket and API communication flow

```mermaid
sequenceDiagram
    participant UI as Angular component/service
    participant I as EnvService/interceptor
    participant API as ASP.NET Core
    participant AI as AIController
    participant LLM as Ollama-compatible API
    participant DB as PostgreSQL
    UI->>I: Feature action
    I->>API: HTTPS JSON + Bearer JWT
    API->>API: JWT, CORS, route authorization
    API->>AI: POST /api/AI/generate-form
    AI->>DB: Load active controls, validation patterns, sample schemas
    AI->>LLM: Prompt + reference data
    LLM-->>AI: Candidate JSON schema
    AI->>AI: Strip fences, repair control aliases, validate; retry once
    AI-->>UI: Validated schema or 4xx/5xx error
```

The application also maps `/ws`, `/ws/notifications`, `/ws/whiteboard`, and
`/ws/brainstorm` directly in `Program.cs`. Notification connections can resolve
a JWT from Authorization, `Sec-WebSocket-Protocol: bearer.<token>`, or (when
enabled) a query token. Whiteboard rooms require a `boardId`; brainstorm uses
`default_board` if omitted. The background notification worker pushes counts
to connected users. Query-string JWT support is configured from
`Security:AllowWebSocketQueryStringToken`, defaulting to enabled only in
Development.

## Hosted/background components

`RegisterServices.cs` actively adds `EmailSendWorker`, `EmailBounceWorker`,
`NotificationSyncBackgroundService`, and `FormDocumentDetailsCleanupWorker`.
The latter scans `livegen.background_job_settings` every minute and deletes
soft-deleted form document rows/files when the configured UTC time is due.
Notification sync waits 30 seconds at startup, then runs every five minutes to
sync email/document notifications, process workflow escalations, and broadcast
unread counts. `WebSocketService`/`WebSocketConnectionManager` support the
socket routes. Backup workers and older processor classes are present but their
registrations are commented out.

## Cloud Drive / Vault

Cloud Drive endpoints are under `/api/CloudDrive`. Authenticated file operations
resolve the signed-in email to its `UserSchemaName` and persistent registration
`RecordId`; files are stored under
`<CloudFileServer>/<UserSchemaName>/<RecordId>`. The record ID is resolved
server-side and is not accepted from the request. Relative paths are constrained
to that user's root. The browser preview endpoint validates its query-string JWT
through the normal JWT bearer middleware; shared-file links remain explicitly
anonymous and expire.

New Vault uploads use chunked AES-256-GCM with authenticated frames. Existing
AES-CBC `.aes` files remain readable when the same encryption key is configured.
Set the key through the database `CloudDrive.EncryptionKey` setting or
`CloudDrive:EncryptionKey` configuration; there is no source-code fallback key.
Legacy files still located directly under a schema directory are left untouched
and are not exposed through the new per-user roots until their ownership is
mapped and they are migrated.

## Authentication and authorization overview

The API validates JWT issuer, audience, lifetime and signing key at startup.
The Angular guard only checks token presence; server authorization remains the
trust boundary. JWT generation includes user email/ID and optional tenant
schema, tenant code and role claims. Feature-level role/form permission checks
are performed by services such as `RoleService`. Anonymous paths are explicit
at action/controller level; examples include AI ping, selected public content,
and the restricted mobile form operation.

See [Database](database.md) for role tables and
[Integrations](integrations.md) for AI-specific authentication and processing.
