import { Routes } from '@angular/router';
import { AuthGuard } from './services/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then(m => m.LoginComponent)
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
        path: 'forms/:code',
        loadComponent: () =>
          import('./pages/form-builder/dynamic-form/dynamic-form.component').then(m => m.DynamicFormComponent)
      },
      // {
      //   path: 'builder',
      //   loadComponent: () =>
      //     import('./pages/form-builder/dynamic-form/dynamic-form.component').then(m => m.DynamicFormComponent)
      // },
      // {
      //   path: 'form-designer',
      //   loadComponent: () =>
      //     import('./pages/form-builder/form-builder-drag-drop/form-builder-drag-drop2.component').then(m => m.FormBuilderDragDropComponent2)
      // },
      // {
      //   path: 'profile',
      //   loadComponent: () =>
      //     import('./pages/profile/profile.component').then(m => m.ProfileComponent)
      // },
      // {
      //   path: 'account-settings',
      //   loadComponent: () =>
      //     import('./pages/account-settings/account-settings.component').then(m => m.AccountSettingsComponent)
      // },
      // {
      //   path: 'create-form',
      //   loadComponent: () =>
      //     import('./pages/settings/create-form/create-form.component').then(m => m.CreateFormComponent)
      // },
      // {
      //   path: 'form-setting',
      //   loadComponent: () =>
      //     import('./pages/settings/form-setting/form-setting.component').then(m => m.FormSettingComponent)
      // },
      // {
      //   path: 'field-setting',
      //   loadComponent: () =>
      //     import('./pages/settings/field-setting/field-setting.component').then(m => m.FieldSettingComponent)
      // },
      // {
      //   path: 'grid-setting',
      //   loadComponent: () =>
      //     import('./pages/settings/grid-setting/grid-setting.component').then(m => m.GridSettingComponent)
      // }
    ]
  },
  {
    path: '',
    redirectTo: '/dashboard',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: '/login'
  }
];

