import { Routes } from '@angular/router';
import { AuthGuard } from './services/auth.guard';
import { confirmFormPageExitGuard } from './services/confirm-form-page-exit.guard';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () =>
      import('./pages/home/home').then(m => m.HomeComponent)
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'authenticator/approve/:challengeId',
    loadComponent: () =>
      import('./pages/authenticator/authenticator-approval.component').then(m => m.AuthenticatorApprovalComponent)
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'mobile-form',
    loadComponent: () =>
      import('./pages/mobile-form/mobile-form.component').then(m => m.MobileFormComponent)
  },
  {
    path: 'public-booking',
    loadComponent: () =>
      import('./pages/public-booking/public-booking.component').then(m => m.PublicBookingComponent)
  },
  {
    path: 'view-record',
    loadComponent: () =>
      import('./pages/view-record/view-record.component').then(m => m.ViewRecordComponent)
  },
  {
    path: 'article-view/:id',
    loadComponent: () =>
      import('./pages/public-article-view/public-article-view.component').then(m => m.PublicArticleViewComponent)
  },
  {
    path: 'developer-tools',
    loadComponent: () =>
      import('./pages/livegen-developer-tools/livegen-developer-tools.component').then(m => m.LivegenDeveloperToolsComponent)
  },
  {
    path: 'form-grid-popup/:id',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./pages/form-builder/dynamic-grid/dynamic-grid.component').then(m => m.DynamicGridComponent)
  },
  {
    path: 'dashboard',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./layouts/main-layout.component').then(m => m.MainLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'forms/:id',
        loadComponent: () =>
          import('./pages/form-builder/dynamic-grid/dynamic-grid.component').then(m => m.DynamicGridComponent)
      },
      {
        path: 'form-designer',
        canDeactivate: [confirmFormPageExitGuard],
        loadComponent: () =>
          import('./pages/form-builder/form-builder-drag-drop/form-builder-drag-drop2.component').then(m => m.FormBuilderDragDropComponent2)
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./pages/profile/profile.component').then(m => m.ProfileComponent)
      },
      {
        path: 'account-settings',
        loadComponent: () =>
          import('./pages/account-settings/account-settings.component').then(m => m.AccountSettingsComponent)
      },
      {
        path: 'authenticator',
        canActivate: [AuthGuard],
        loadComponent: () =>
          import('./pages/authenticator/authenticator.component').then(m => m.AuthenticatorComponent)
      },
      {
        path: 'company-settings',
        loadComponent: () =>
          import('./pages/company-settings/company-settings.component').then(m => m.CompanySettingsComponent)
      },
      {
        path: 'create-form',
        canDeactivate: [confirmFormPageExitGuard],
        loadComponent: () =>
          //import('./pages/settings/create-form/create-form.component').then(m => m.CreateFormComponent)
          import('./pages/form-builder/form-builder-drag-drop/form-builder-drag-drop2.component').then(m => m.FormBuilderDragDropComponent2)
      },
      {
        path: 'sample-forms',
        loadComponent: () =>
          import('./pages/sample-forms/sample-forms.component').then(m => m.SampleFormsComponent)
      },
      {
        path: 'form-css-designer',
        loadComponent: () =>
          import('./pages/form-theams/form-theams.component').then(m => m.FormTheamsComponent)
      },
      {
        path: 'grid-theams',
        loadComponent: () =>
          import('./pages/grid-theams/grid-theams.component').then(m => m.GridTheamsComponent)
      },
      {
        path: 'report-theams',
        loadComponent: () =>
          import('./pages/report-theams/report-theams.component').then(m => m.ReportTheamsComponent)
      },
      {
        path: 'form-setting',
        loadComponent: () =>
          import('./pages/settings/form-setting/form-setting.component').then(m => m.FormSettingComponent)
      },
      {
        path: 'approval-workflow',
        children: [
          {
            path: '',
            redirectTo: 'setup',
            pathMatch: 'full'
          },
          {
            path: 'setup',
            loadComponent: () =>
              import('./pages/workflow-approvals/workflow-setup.component').then(m => m.WorkflowSetupComponent)
          },
          {
            path: 'review-requests',
            loadComponent: () =>
              import('./pages/workflow-approvals/workflow-review-requests.component').then(m => m.WorkflowReviewRequestsComponent)
          }
        ]
      },
      {
        path: 'audit-trail',
        loadComponent: () =>
          import('./pages/audit-trail/audit-trail.component').then(m => m.AuditTrailComponent)
      },
      {
        path: 'workflow-approvals',
        redirectTo: '/dashboard/approval-workflow/setup',
        pathMatch: 'full'
      },
      {
        path: 'field-setting',
        loadComponent: () =>
          import('./pages/settings/field-setting/field-setting.component').then(m => m.FieldSettingComponent)
      },
      {
        path: 'grid-setting',
        loadComponent: () =>
          import('./pages/settings/grid-setting/grid-setting.component').then(m => m.GridSettingComponent)
      },
      {
        path: 'form-group-management',
        loadComponent: () =>
          import('./pages/settings/dynamic-form-group-management/dynamic-form-group-management.component').then(m => m.DynamicFormGroupManagementComponent)
      },
      {
        path: 'mobile-user-registration',
        loadComponent: () =>
          import('./pages/settings/mobile-user-registration/mobile-user-registration.component').then(m => m.MobileUserRegistrationComponent)
      },
      {
        path: 'portal-user-creation',
        loadComponent: () =>
          import('./pages/settings/portal-user-creation/portal-user-creation.component').then(m => m.PortalUserCreationComponent)
      },
      {
        path: 'role-management',
        loadComponent: () =>
          import('./pages/settings/role-management/role-management.component').then(m => m.RoleManagementComponent)
      },
      {
        path: 'role-management/user-role-assignments',
        loadComponent: () =>
          import('./pages/settings/role-management/user-role-assignments-section.component').then(m => m.UserRoleAssignmentsSectionComponent)
      },
      {
        path: 'role-management/form-permission',
        loadComponent: () =>
          import('./pages/settings/role-management/assigned-forms-section.component').then(m => m.AssignedFormsSectionComponent)
      },
      {
        path: 'role-management/assigned-forms',
        redirectTo: 'role-management/form-permission',
        pathMatch: 'full'
      },
      {
        path: 'cloud-drive',
        loadComponent: () =>
          import('./pages/cloud-drive/cloud-drive.component').then(m => m.CloudDriveComponent)
      },
      {
        path: 'employee-documents',
        loadComponent: () =>
          import('./pages/employee-documents/employee-documents.component').then(m => m.EmployeeDocumentsComponent)
      },
      {
        path: 'leave-management',
        loadComponent: () =>
          import('./pages/leave-management/leave-management.component').then(m => m.LeaveManagementComponent)
      },
      {
        path: 'job-board',
        loadComponent: () =>
          import('./pages/job-board/job-board.component').then(m => m.JobBoardComponent)
      },
      {
        path: 'sticky-notes',
        loadComponent: () =>
          import('./pages/sticky-notes/sticky-notes.component').then(m => m.StickyNotesComponent)
      },
      {
        path: 'brainstorm-ideas',
        loadComponent: () =>
          import('./pages/brainstorm-ideas/brainstorm-ideas.component').then(m => m.BrainstormIdeasComponent)
      },
      {
        path: 'whiteboard',
        loadComponent: () =>
          import('./pages/whiteboard/whiteboard.component').then(m => m.WhiteboardComponent)
      },
      {
        path: 'application-help',
        loadComponent: () =>
          import('./pages/application-help/application-help.component').then(m => m.ApplicationHelpComponent)
      },
      {
        path: 'knowledge-hub',
        loadComponent: () =>
          import('./pages/knowledge-hub/knowledge-hub.component').then(m => m.KnowledgeHubComponent)
      },
      {
        path: 'knowledge-hub',
        redirectTo: 'knowledge-hub',
        pathMatch: 'full'
      },
      {
        path: 'bulk-upload',
        canDeactivate: [confirmFormPageExitGuard],
        loadComponent: () =>
          import('./pages/bulk-upload/bulk-upload.component').then(m => m.BulkUploadComponent)
      },
      {
        path: 'ai-form-builder',
        canDeactivate: [confirmFormPageExitGuard],
        loadComponent: () =>
          import('./pages/ai-form-builder/ai-form-builder.component').then(m => m.AIFormBuilderComponent)
      },
      {
        path: 'livegen-ai-trainer',
        loadComponent: () =>
          import('./pages/livegen-ai-trainer/livegen-ai-trainer.component').then(m => m.LivegenAITrainerComponent)
      },
      {
        path: 'calendar-event-management',
        loadComponent: () =>
          import('./pages/calendar-event-management/calendar-event-management.component').then(m => m.CalendarEventManagementComponent)
      },
      {
        path: 'live-meetings',
        loadComponent: () =>
          import('./pages/live-meetings/live-meetings.component').then(m => m.LiveMeetingsComponent)
      }
    ]
  },
  {
    path: '',
    redirectTo: '/home',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: '/login'
  }
];
