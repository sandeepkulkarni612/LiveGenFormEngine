# Angular frontend

## Application shape

The client is a standalone-component Angular application bootstrapped from
[`src/main.ts`](../ClientApplicationV3/src/main.ts), configured in
[`app.config.ts`](../ClientApplicationV3/src/app/app.config.ts), and routed
through [`app.routes.ts`](../ClientApplicationV3/src/app/app.routes.ts).
Feature screens are lazy-loaded with `loadComponent`, rather than one eagerly
loaded NgModule per feature. The dashboard routes render beneath
`MainLayoutComponent`.

```mermaid
flowchart TD
    Entry[src/main.ts] --> Config[app.config.ts]
    Config --> Router[app.routes.ts]
    Router --> Public[Public / entry routes]
    Router --> Guarded[/dashboard + AuthGuard]
    Guarded --> Layout[MainLayoutComponent]
    Layout --> Pages[Lazy-loaded feature pages]
    Pages --> FeatureServices[Feature services]
    FeatureServices --> Env[EnvService: API URL + JWT headers]
    Env --> Http[Angular HttpClient]
    Http --> Api[ASP.NET Core /api endpoints]
    Pages --> Dynamic[Dynamic form, field, grid and section components]
    Dynamic --> Shared[Shared state, helpers, pipes and notifications]
```

## Routes and screens

Route definitions below reflect the current router configuration. Routes
under `/dashboard` are children of `MainLayoutComponent`; the parent route has
`AuthGuard`. The route table is not a substitute for API authorization.

| Route | Screen / purpose | Guard/notes |
| --- | --- | --- |
| `/home` | `HomeComponent`, landing | Public route |
| `/login` | `LoginComponent` | Public route |
| `/register` | `RegisterComponent` | Public route |
| `/mobile-form` | `MobileFormComponent` | Public route; API endpoints independently decide access |
| `/public-booking` | `PublicBookingComponent` | Public booking UI |
| `/view-record` | `ViewRecordComponent` | Public route definition |
| `/article-view/:id` | `PublicArticleViewComponent` | Public article view |
| `/developer-tools` | `LivegenDeveloperToolsComponent` | No route guard in this file |
| `/form-grid-popup/:id` | `DynamicGridComponent` | Explicit `AuthGuard` |
| `/dashboard` | `MainLayoutComponent` with `DashboardComponent` child | Parent `AuthGuard` |
| `/dashboard/forms/:id` | `DynamicGridComponent` | Protected by parent |
| `/dashboard/form-designer` | `FormBuilderDragDropComponent2` | `confirmFormPageExitGuard` |
| `/dashboard/profile` | `ProfileComponent` | Protected by parent |
| `/dashboard/account-settings` | `AccountSettingsComponent` | Protected by parent |
| `/dashboard/company-settings` | `CompanySettingsComponent`, company details and logo | Parent guard; API limits editing to the company owner |
| `/dashboard/create-form` | `FormBuilderDragDropComponent2` | Exit guard; old `CreateFormComponent` import commented out |
| `/dashboard/sample-forms` | `SampleFormsComponent` | Protected by parent |
| `/dashboard/form-css-designer` | `FormTheamsComponent` | Protected by parent |
| `/dashboard/grid-theams` | `GridTheamsComponent` | Protected by parent |
| `/dashboard/report-theams` | `ReportTheamsComponent` | Protected by parent |
| `/dashboard/form-setting` | `FormSettingComponent` | Protected by parent |
| `/dashboard/approval-workflow/setup` | `WorkflowSetupComponent` | Parent workflow route; default child |
| `/dashboard/approval-workflow/review-requests` | `WorkflowReviewRequestsComponent` | Protected by parent |
| `/dashboard/audit-trail` | `AuditTrailComponent` | Protected by parent |
| `/dashboard/workflow-approvals` | Redirect | Redirects to `/dashboard/approval-workflow/setup` |
| `/dashboard/field-setting` | `FieldSettingComponent` | Protected by parent |
| `/dashboard/grid-setting` | `GridSettingComponent` | Protected by parent |
| `/dashboard/form-group-management` | `DynamicFormGroupManagementComponent` | Protected by parent |
| `/dashboard/mobile-user-registration` | `MobileUserRegistrationComponent` | Protected by parent |
| `/dashboard/portal-user-creation` | `PortalUserCreationComponent` | Protected by parent |
| `/dashboard/role-management` | `RoleManagementComponent` | Protected by parent |
| `/dashboard/role-management/user-role-assignments` | `UserRoleAssignmentsSectionComponent` | Protected by parent |
| `/dashboard/role-management/form-permission` | `AssignedFormsSectionComponent` | Protected by parent |
| `/dashboard/role-management/assigned-forms` | Redirect | Alias to form-permission child |
| `/dashboard/cloud-drive` | `CloudDriveComponent` | Protected by parent |
| `/dashboard/employee-documents` | `EmployeeDocumentsComponent` | Protected by parent |
| `/dashboard/leave-management` | `LeaveManagementComponent` | Protected by parent |
| `/dashboard/job-board` | `JobBoardComponent` | Protected by parent |
| `/dashboard/sticky-notes` | `StickyNotesComponent` | Protected by parent |
| `/dashboard/brainstorm-ideas` | `BrainstormIdeasComponent` | Protected by parent |
| `/dashboard/whiteboard` | `WhiteboardComponent` | Protected by parent |
| `/dashboard/application-help` | `ApplicationHelpComponent` | Protected by parent |
| `/dashboard/knowledge-hub` | `KnowledgeHubComponent` | The router also declares a second same-path redirect to itself |
| `/dashboard/bulk-upload` | `BulkUploadComponent` | Exit guard |
| `/dashboard/ai-form-builder` | `AIFormBuilderComponent` | Exit guard |
| `/dashboard/calendar-event-management` | `CalendarEventManagementComponent` | Protected by parent |
| `/dashboard/live-meetings` | `LiveMeetingsComponent` | Protected by parent |
| `/` | Redirect | Redirects to `/home` |
| `**` | Redirect | Redirects unmatched routes to `/login` |

`confirmFormPageExitGuard` calls a component's `canLeavePage()` where provided.
The AI builder stores its working state in `sessionStorage` under
`ai_builder_state`.

## Frontend source tree and feature inventory

```text
ClientApplicationV3/
├── public/                         Static public assets
├── scripts/build-publish.ps1       Build/publish helper
└── src/
    ├── main.ts, index.html         Bootstrap and HTML shell
    ├── styles.css, theme-dark.css,
    │   material-theme.scss         Global styles/themes
    ├── assets/                     Email preview static asset
    └── app/
        ├── app.ts, app.html, app.css,
        │   app.component.ts, app.config.ts,
        │   app.routes.ts            Root shell, providers and routes
        ├── components/             AI chat/grid assistants, record view,
        │                           page-exit confirmation
        ├── layouts/                Main dashboard layout and navigation,
        │                           account/company/footer/policy widgets
        ├── pages/                  Feature page components and templates
        ├── services/               HTTP clients, auth, state, theme, guards
        ├── utils/                  UtilityHelperService and form grouping
        ├── pipe/                   Text, date/time, status and mask pipes
        ├── jsonforms/              Local JSON schema/form examples
        └── sampleforms/            Sample form JSON definitions
```

**Page components:** account-settings; company-settings; ai-form-builder; application-help;
audit-trail; brainstorm-ideas; bulk-upload; calendar-event-management;
cloud-drive; dashboard; employee-documents; form-builder
(`dynamic-field`, `dynamic-form`, `dynamic-grid`, `dynamic-section`,
`form-builder-drag-drop2`); form-css-designer; form-theams; grid-theams; home;
job-board; knowledge-hub; leave-management; live-meetings;
livegen-developer-tools; login; mobile-form; profile; public-article-view;
public-booking; register; report-theams and its sample report picker;
sample-forms; settings (`create-form`, dynamic form group management,
field/form/grid settings, mobile/portal user creation, role management and
its assigned-forms/user-role sections); sticky-notes and its file-list/upload
popups; view-record; whiteboard; workflow-approvals (setup, review requests).

**Other components/layouts:** AI chat assistant, AI grid assistant,
confirm-page-exit popup, record-view; main layout; company/contact info,
cookie/privacy/terms pages, footer, left sidebar, notification menu,
quick-links, settings menu, social links, support section, top navbar, and
user-profile menu.

## Main frontend responsibilities and dependencies

| Component/service | Responsibility and relationships |
| --- | --- |
| `DynamicGridComponent` | Main form-record list/grid and record operations; works with form metadata, grid settings, field definitions, `FormOperationService`, and AI grid assistant. Also used by standalone form-grid route. |
| `FormBuilderDragDropComponent2` | Visual form designer; uses dynamic form sections/fields, form metadata services, and exit-confirmation guard. |
| `DynamicFormComponent`, `DynamicSectionComponent`, `DynamicFieldComponent` | Render nested schema/sections and individual controls; used to preview/enter dynamic form values. |
| `AIFormBuilderComponent` | Collects a natural-language request, calls `AIService.generateForm`, normalizes option items and flat fields for preview, supports edit-by-prompt, preserves session state, and exposes sample-saving flow. Depends on `DynamicSectionComponent`, `SampleFormsService`, notification/page-title services. The generated schema is returned from the AI API; persistence is a separate user action. |
| `MainLayoutComponent` and layout widgets | Dashboard shell, navigation, profile/settings, notifications, and shared layout. |
| `CompanySettingsComponent`, `CompanySettingsService` | Owner-editable company details and logo upload; creates 512×512 report and 64×64 navigation PNGs, and refreshes sidebar branding after saving. |
| `AuthGuard` | Checks for presence of `authGuard` in browser local storage before allowing guarded routes. This is client navigation gating only. |
| `authInterceptor` | Adds `Authorization: Bearer <token>` from `localStorage` to requests, with an explicit public-article exception. It logs and rethrows request errors. |
| `EnvService` | Resolves API URL, notification WebSocket settings and token headers from environment configuration. |
| `AuthService` | Convenience wrapper that returns Bearer headers using configured token key. |
| `SessionStateService`, `UserProfileStateService`, `SidebarStateService`, `ThemeService`, `PageTitleService` | UI/session/profile/theme/title state and presentation responsibilities. |
| `ToastrNotificationService` | Central toast feedback abstraction over `ngx-toastr`. |
| Feature HTTP services | Thin feature clients map screens to backend modules. Catalog below. |

### Angular services

| Service | Feature area |
| --- | --- |
| `AI.service.ts` | `/api/AI` form generation, suggestions, validation, grid commands, chat and documents |
| `AuthService.ts`, `auth.guard.ts`, `auth.interceptor.ts` | Authentication token and route/request handling |
| `Brainstorm.service.ts`, `Whiteboard.service.ts`, `StickyNotes.service.ts` | Collaboration and notes |
| `CalendarEvents.service.ts`, `LiveMeeting.service.ts` | Events and meeting settings |
| `CommonDataUpdate.service.ts`, `FormGeneration.service.ts`, `FormOperation.service.ts` | Common form data, form metadata, record operations |
| `FormCSS.service.ts`, `FormFieldSetting.service.ts`, `FormGridSetting.service.ts`, `FormHelpSteps.service.ts` | Designer/settings metadata and help |
| `KnowledgeHub.service.ts`, `SampleForms.service.ts` | Knowledge content and sample form catalog |
| `Drive.service.ts` | Cloud-file operations |
| `company-settings.service.ts` | Owner settings API and authenticated sidebar branding state |
| `MobileUsers.service.ts`, `Role.service.ts`, `Notification.service.ts` | Mobile users, roles/access, notifications |
| `EnvService.ts` | API origin, token-header helper and WebSocket options |
| `PageTitle.service.ts`, `SessionState.service.ts`, `SidebarState.service.ts`, `Theme.service.ts`, `UserProfileState.service.ts` | Shared frontend state/presentation |
| `ToastrNotification.service.ts` | User feedback |
| `auth.guard.ts`, `confirm-form-page-exit.guard.ts` | Navigation guards |
| `UtilityHelper.service.ts`, `form-grouping.util.ts` | General frontend and form grouping utilities |

Additional shared feature components include `AIChatAssistantComponent`,
`AIGridAssistantComponent`, `RecordViewComponent`, and
`ConfirmPageExitPopupComponent`. Pipes under `src/app/pipe/` cover capitalization,
email masking, formatted text, regex patterns, status codes, and time display.

## HTTP and real-time communication

The non-production environment points at a development IIS Express URL; the
production environment uses `window.location.origin`. The API helper appends
`/api/...` to that base. API traffic generally uses Angular `HttpClient` and
JSON; file uploads/downloads use multipart/binary response paths.

Development environment config enables notification WebSockets at
`/ws/notifications` and polling fallback every 30 seconds. The production
environment config sets `/api/ws/notifications` and disables WebSockets. The
server's mapped notification route is `/ws/notifications`; a deployment
rewrite/proxy mapping is not demonstrated by the app route alone, so verify the
effective Nginx configuration before relying on production notification
WebSockets.

## Frontend dependencies

Direct runtime dependencies include Angular core/common/forms/router/animations/
platform-browser/service-worker `22.1.1`; Angular CDK and Material `^22.2.5`;
RxJS `~7.8.0`; ngx-toastr `^20.0.5`; ECharts `^6.1.0`; docx `^9.7.1`;
jsPDF `^4.2.1`; xlsx `^0.18.5`; file-saver `^2.0.5`; qrcode `^1.5.4`;
ZXing browser/library `^0.2.0` / `^0.23.0`; and tslib `^2.3.0`. Build/test
dependencies include Angular CLI/compiler/build `22.1.1`, TypeScript
`~6.0.3`, Tailwind `^4.1.12`, Vitest `^4.0.8`, jsdom `^27.1.0`, and AJV
`^8.20.0`.

## Frontend testing

Angular component/service tests use the configured Angular test target; browser
tests are in repository-root `e2e/` and use Playwright Chromium with a local
Angular dev server on port 4200. CI runs Angular tests, builds the application,
then executes the browser suite. See
[`frontend-tests.yml`](../.github/workflows/frontend-tests.yml).
