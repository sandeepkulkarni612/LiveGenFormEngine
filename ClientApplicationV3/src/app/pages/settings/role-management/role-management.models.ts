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
  canShowActionMenu: boolean;
  showCrudPermissions?: boolean;
  canViewMenu?: boolean;
  canEditMenu?: boolean;
  canShareMenu?: boolean;
  canGenerateQrMenu?: boolean;
  canEmailMenu?: boolean;
  canCopyMenu?: boolean;
  canGeneratePdfMenu?: boolean;
  canExportExcelMenu?: boolean;
  canExportWordMenu?: boolean;
  canExportImageMenu?: boolean;
  canExportRtfMenu?: boolean;
  canSendToMobileMenu?: boolean;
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

const legacyFormCodeAliases: Record<string, string> = {
  STATIC_DASHBOARD: 'DASHBOARD',
  STATIC_CLOUD_DRIVE: 'CLOUD-DRIVE-001',
  STATIC_JOB_BOARD: 'JOB-BOARD-001',
  STATIC_STICKY_NOTES: 'STICKY-NOTES-001',
  STATIC_LIVE_MEETINGS: 'LIVE-MEETINGS-001',
  STATIC_APP_HELP: 'APPLICATION-HELP-001',
  STATIC_KNOWLEDGE_HUB: 'KNOWLEDGE-HUB-001',
  STATIC_SCHEDULE_MGR: 'CALENDAR-EVENT-001',
  STATIC_FORM_BUILDER: 'AI-FORM-BUILDER-001',
  STATIC_BULK_UPLOAD: 'BULK-UPLOAD-001',
  STATIC_CREATE_FORM: 'CREATE-FORM-001',
  STATIC_FORM_SETTING: 'FORM-SETTING-001',
  STATIC_GRID_SETTING: 'GRID-SETTING-001',
  STATIC_DYNAMIC_FORM_GROUPS: 'DYNAMIC-FORM-GROUPS-001',
  STATIC_MOBILE_USER_CREATION: 'MOBILE-USER-CREATION-001',
  STATIC_PORTAL_USER_CREATION: 'PORTAL-USER-CREATION-001',
  STATIC_ROLE_MGMT: 'ROLE-MGMT-001',
  STATIC_ROLE_DEFINITIONS: 'ROLE-MGMT-001',
  STATIC_USER_ROLE_ASSIGNMENTS: 'USER-ROLE-ASSIGNMENTS-001',
  STATIC_ASSIGNED_FORMS: 'FORM-PERMISSION-001',
  STATIC_BRAINSTORM_IDEAS: 'BRAINSTORM-IDEAS-001',
  STATIC_WHITEBOARD: 'WHITEBOARD-001'
};

export function normalizeRoleFormCode(value: any): string {
  const code = String(value ?? '').trim().toUpperCase();
  return legacyFormCodeAliases[code] ?? code;
}

export const STATIC_FORMS: FormAccessItem[] = [
  { formCode: 'DASHBOARD', clientFormName: 'Dashboard', formIcon: 'dashboard', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'CLOUD-DRIVE-001', clientFormName: 'Cloud Drive', formIcon: 'cloud', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'JOB-BOARD-001', clientFormName: 'Job Board', formIcon: 'work', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false },
  { formCode: 'STICKY-NOTES-001', clientFormName: 'Sticky Notes', formIcon: 'sticky_note_2', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'LIVE-MEETINGS-001', clientFormName: 'Live Meetings', formIcon: 'video_call', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'APPLICATION-HELP-001', clientFormName: 'Application Help', formIcon: 'help_center', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'KNOWLEDGE-HUB-001', clientFormName: 'Knowledge Hub', formIcon: 'article', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'CALENDAR-EVENT-001', clientFormName: 'Schedule Manager', formIcon: 'event', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'AI-FORM-BUILDER-001', clientFormName: 'AI Form Builder', formIcon: 'auto_awesome', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'BULK-UPLOAD-001', clientFormName: 'Bulk Upload', formIcon: 'upload_file', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'CREATE-FORM-001', clientFormName: 'Create Form', formIcon: 'post_add', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'FORM-SETTING-001', clientFormName: 'Form Setting', formIcon: 'settings', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'GRID-SETTING-001', clientFormName: 'Grid Setting', formIcon: 'table_chart', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'DYNAMIC-FORM-GROUPS-001', clientFormName: 'Form Group Management', formIcon: 'folder_copy', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'MOBILE-USER-CREATION-001', clientFormName: 'Mobile User Creation', formIcon: 'person_add', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'PORTAL-USER-CREATION-001', clientFormName: 'Portal User Creation', formIcon: 'language', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'ROLE-MGMT-001', clientFormName: 'Role Management', formIcon: 'manage_accounts', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'USER-ROLE-ASSIGNMENTS-001', clientFormName: 'User Role Assignments', formIcon: 'group', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'FORM-PERMISSION-001', clientFormName: 'Form Permission', formIcon: 'assignment', selected: false, canInsert: true, canUpdate: true, canDelete: true, canShowActionMenu: true },
  { formCode: 'BRAINSTORM-IDEAS-001', clientFormName: 'Brainstorming', formIcon: 'lightbulb', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'WHITEBOARD-001', clientFormName: 'Whiteboard', formIcon: 'brush', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'APPROVAL-WORKFLOW-SETUP-001', clientFormName: 'Approval setup', formIcon: 'rule', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'APPROVAL-WORKFLOW-REVIEWS-001', clientFormName: 'Review requests', formIcon: 'rate_review', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false },
  { formCode: 'AUDIT-TRAIL-001', clientFormName: 'Audit Trail', formIcon: 'history', selected: false, canInsert: false, canUpdate: false, canDelete: false, canShowActionMenu: false, showCrudPermissions: false }
];


