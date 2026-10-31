export interface FormGroups {
  names: string[];
  formsByGroup: Map<string, any[]>;
}

const STATIC_FORM_CODES = new Set([
  'DASHBOARD',
  'CLOUD-DRIVE-001',
  'JOB-BOARD-001',
  'BULK-UPLOAD-001',
  'CREATE-FORM-001',
  'FORM-SETTING-001',
  'GRID-SETTING-001',
  'MOBILE-USER-CREATION-001',
  'PORTAL-USER-CREATION-001',
  'AI-FORM-BUILDER-001',
  'STICKY-NOTES-001',
  'BRAINSTORM-IDEAS-001',
  'LIVE-MEETINGS-001',
  'WHITEBOARD-001',
  'APPLICATION-HELP-001',
  'KNOWLEDGE-HUB-001',
  'CALENDAR-EVENT-001',
  'ROLE-MGMT-001',
  'USER-ROLE-ASSIGNMENTS-001',
  'FORM-PERMISSION-001',
  'ASSIGNED-FORMS-001',
  'DYNAMIC-FORM-GROUPS-001'
]);

const normalizeGroupName = (value: unknown): string =>
  String(value ?? '').trim().replace(/\s+/g, ' ');

const getGroupName = (form: any): string =>
  normalizeGroupName(form?.group ?? form?.groupKey ?? form?.group_key) || 'General Forms';

const getSortOrder = (form: any): number => {
  const raw = form?.sortorder ?? form?.sortOrder;
  if (raw == null || raw === '') return Number.MAX_SAFE_INTEGER;
  const value = Number(raw);
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
};

const getFormName = (form: any): string =>
  String(form?.clientFormName || form?.formName || form?.name || '');

export function groupDynamicForms(forms: any[]): FormGroups {
  const formsByGroup = new Map<string, any[]>();
  const groupNamesByKey = new Map<string, string>();

  (Array.isArray(forms) ? forms : []).forEach(form => {
    const formCode = String(form?.formCode ?? form?.code ?? '').trim().toUpperCase();
    if (!formCode || STATIC_FORM_CODES.has(formCode)) return;

    const groupName = getGroupName(form);
    const groupKey = groupName.toLocaleLowerCase();
    const groupForms = formsByGroup.get(groupKey) ?? [];
    groupForms.push(form);
    formsByGroup.set(groupKey, groupForms);
    if (!groupNamesByKey.has(groupKey)) groupNamesByKey.set(groupKey, groupName);
  });

  formsByGroup.forEach(groupForms => {
    groupForms.sort((a, b) =>
      getSortOrder(a) - getSortOrder(b) ||
      getFormName(a).localeCompare(getFormName(b))
    );
  });

  const names = [...formsByGroup.keys()]
    .map(key => groupNamesByKey.get(key) || key)
    .sort((a, b) => a.localeCompare(b));

  return { names, formsByGroup };
}

export function getVisibleFormGroupNames(
  groupNames: string[],
  formsByGroup: Map<string, any[]>,
  query: string
): string[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return groupNames;

  return groupNames.filter(groupName =>
    groupName.toLowerCase().includes(normalizedQuery) ||
    (formsByGroup.get(groupName.toLocaleLowerCase()) ?? []).some(form =>
      `${getFormName(form)} ${form?.formCode ?? ''}`.toLowerCase().includes(normalizedQuery)
    )
  );
}

export function getFormsForGroup(
  groupName: string,
  formsByGroup: Map<string, any[]>,
  query: string
): any[] {
  const groupForms = formsByGroup.get(groupName.toLocaleLowerCase()) ?? [];
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery || groupName.toLowerCase().includes(normalizedQuery)) return groupForms;

  return groupForms.filter(form =>
    `${getFormName(form)} ${form?.formCode ?? ''}`.toLowerCase().includes(normalizedQuery)
  );
}
