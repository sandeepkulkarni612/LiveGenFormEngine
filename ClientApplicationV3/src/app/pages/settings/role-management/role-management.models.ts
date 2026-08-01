export interface RoleItem {
  recordId: string;
  name: string;
  description: string;
  active: boolean;
}

export interface FormAccessItem {
  formCode: string;
  clientFormName: string;
  formIcon: string;
  selected: boolean;
  canInsert: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface UserItem {
  recordId: string;
  firstName: string;
  lastName: string;
  email: string;
  roleId: string | null;
  roleName: string;
  pendingRoleId: string | null;
  saving: boolean;
}

export const STATIC_FORMS: FormAccessItem[] = [
  { formCode: 'STATIC_DASHBOARD', clientFormName: 'Dashboard', formIcon: 'dashboard', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_CLOUD_DRIVE', clientFormName: 'Cloud Drive', formIcon: 'cloud', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_JOB_BOARD', clientFormName: 'Job Board', formIcon: 'work', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_STICKY_NOTES', clientFormName: 'Sticky Notes', formIcon: 'sticky_note_2', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_LIVE_MEETINGS', clientFormName: 'Live Meetings', formIcon: 'video_call', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_APP_HELP', clientFormName: 'Application Help', formIcon: 'help_center', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_KNOWLEDGE_HUB', clientFormName: 'Knowledge Hub', formIcon: 'article', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_SCHEDULE_MGR', clientFormName: 'Schedule Manager', formIcon: 'event', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_PROFILE', clientFormName: 'My Profile', formIcon: 'person', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_FORM_BUILDER', clientFormName: 'Form Builder', formIcon: 'build', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_BULK_UPLOAD', clientFormName: 'Bulk Upload', formIcon: 'upload_file', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_CREATE_FORM', clientFormName: 'Create Form', formIcon: 'post_add', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_FORM_SETTING', clientFormName: 'Form Setting', formIcon: 'settings', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_GRID_SETTING', clientFormName: 'Grid Setting', formIcon: 'table_chart', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_MOBILE_USER_CREATION', clientFormName: 'Mobile User Creation', formIcon: 'person_add', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_PORTAL_USER_CREATION', clientFormName: 'Portal User Creation', formIcon: 'language', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_ROLE_MGMT', clientFormName: 'Role Management', formIcon: 'manage_accounts', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_USER_ROLE_ASSIGNMENTS', clientFormName: 'User Role Assignments', formIcon: 'group', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_ASSIGNED_FORMS', clientFormName: 'Form Permission', formIcon: 'assignment', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_USER_MGMT', clientFormName: 'User Management', formIcon: 'group', selected: false, canInsert: true, canUpdate: true, canDelete: true },
  { formCode: 'STATIC_REPORTS', clientFormName: 'Reports / Exports', formIcon: 'bar_chart', selected: false, canInsert: false, canUpdate: false, canDelete: false },
  { formCode: 'STATIC_SETTINGS', clientFormName: 'Settings', formIcon: 'settings', selected: false, canInsert: true, canUpdate: true, canDelete: true }
];
