import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormCSSService } from '../../../services/FormCSS.service';
import { RoleService } from '../../../services/Role.service';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { PageTitleService } from '../../../services/PageTitle.service';
import { FormAccessItem, RoleItem, STATIC_FORMS, normalizeRoleFormCode } from './role-management.models';

@Component({
  selector: 'app-assigned-forms-section',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
<div class="bg-gray-50 min-h-full">
  <div class="bg-white rounded-lg shadow-md p-4">
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
      <div class="md:col-span-2">
        <label for="roleSelect" class="block text-sm font-medium text-gray-700 mb-1">Role</label>
        <select
          id="roleSelect"
          [(ngModel)]="selectedRoleId"
          (ngModelChange)="onRoleChange()"
          class="block w-64 justify-center px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white">
          <option [ngValue]="''">Select role</option>
          <option *ngFor="let role of roles" [ngValue]="role.recordId">{{ role.name }}</option>
        </select>
      </div>
      <div class="flex gap-2 md:justify-end">
        <button (click)="loadRoles()" class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full">
          Refresh
        </button>
        <button (click)="saveFormAccess()" [disabled]="!selectedRole || isSavingAccess"
          [ngClass]="(!selectedRole || isSavingAccess) ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-500 hover:bg-green-700'"
          class="text-white font-bold py-2 px-4 rounded-full">
          {{ isSavingAccess ? 'Saving...' : 'Save' }}
        </button>
      </div>
    </div>
  </div>

  <div class="bg-white shadow-md overflow-hidden mb-8">
    <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
      <table class="min-w-full bg-white text-start overflow-y-auto text-nowrap text-md">
        <thead class="bg-[#3f4d67] text-white">
          <tr>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Sr.</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Form Name</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Insert</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Update</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Delete</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Action Menu</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">View</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Edit</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Share</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">QR</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Email</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Copy</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">PDF</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Excel</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Word</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Image</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">RTF</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Send Mobile</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngIf="isLoadingForms">
            <td colspan="18" class="px-4 py-4 text-center text-slate-500 border-b border-gray-300">Loading forms...</td>
          </tr>
          <tr *ngIf="!isLoadingForms && !selectedRole">
            <td colspan="18" class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">Select a role to load form permissions.</td>
          </tr>
          <tr *ngIf="!isLoadingForms && selectedRole && totalPermissionRows === 0">
            <td colspan="18" class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">No forms found.</td>
          </tr>

          <!-- <tr *ngIf="!isLoadingForms && staticPermissionRows.length > 0" class="bg-blue-50">
            <td colspan="5" class="px-4 py-2 border-b border-gray-300 font-semibold text-blue-800">Static Forms</td>
          </tr>
          <tr *ngFor="let form of staticPermissionRows; let i = index" class="hover:bg-gray-50 text-nowrap">
            <td class="px-4 py-2 border-b border-gray-300 text-gray-500">{{ i + 1 }}</td>
            <td class="px-4 py-2 border-b border-gray-300 font-medium text-gray-800">{{ form.clientFormName }}</td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canInsert" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canUpdate" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canDelete" class="w-4 h-4 accent-indigo-600" />
            </td>
          </tr> -->

          <!-- <tr *ngIf="!isLoadingForms && dynamicPermissionRows.length > 0" class="bg-indigo-50">
            <td colspan="5" class="px-4 py-2 border-b border-gray-300 font-semibold text-indigo-800">Dynamic Forms</td>
          </tr> -->
          <tr *ngFor="let form of dynamicPermissionRows; let i = index" class="hover:bg-gray-50 text-nowrap">
            <td class="px-4 py-2 border-b border-gray-300 text-gray-500">{{ staticPermissionRows.length + i + 1 }}</td>
            <td class="px-4 py-2 border-b border-gray-300 font-medium text-gray-800">{{ form.clientFormName }}</td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canInsert" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canUpdate" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canDelete" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canShowActionMenu" (ngModelChange)="onActionMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canViewMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canEditMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canShareMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canGenerateQrMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canEmailMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canCopyMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canGeneratePdfMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canExportExcelMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canExportWordMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canExportImageMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canExportRtfMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <input type="checkbox" [(ngModel)]="form.canSendToMobileMenu" (ngModelChange)="onActionSubMenuToggle(form)" class="w-4 h-4 accent-indigo-600" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
  `
})
export class AssignedFormsSectionComponent implements OnInit {
  roles: RoleItem[] = [];
  selectedRoleId = '';
  selectedRole: RoleItem | null = null;

  isLoadingRoles = false;
  isLoadingForms = false;
  isSavingAccess = false;
  staticPermissionRows: FormAccessItem[] = [];
  dynamicPermissionRows: FormAccessItem[] = [];

  get totalPermissionRows(): number {
    return this.staticPermissionRows.length + this.dynamicPermissionRows.length;
  }

  private normalizeCode(value: any): string {
    return normalizeRoleFormCode(value);
  }

  private resolveFormName(form: any, formCode: string): string {
    const name = [form?.clientFormName, form?.formName, form?.formTitle, form?.title]
      .map((value) => String(value ?? '').trim())
      .find(Boolean);
    if (name) return name;

    return formCode
      .replace(/^STATIC[_-]?/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Form';
  }

  constructor(
    private formCSSService: FormCSSService,
    private roleService: RoleService,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef,
    private commonDataUpdateService: CommonDataUpdateService,
    private pageTitleService: PageTitleService
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Form Permission');
    await this.loadRoles();
  }

  async loadRoles(): Promise<void> {
    this.isLoadingRoles = true;
    try {
      const data = await this.roleService.getAllRoles();
      this.roles = (data || []).map((r: any) => ({
        recordId: r.recordId,
        name: r.name,
        description: r.description || '',
        active: r.active ?? true
      }));

      if (this.selectedRoleId) {
        this.selectedRole = this.roles.find((role) => role.recordId === this.selectedRoleId) ?? null;
      }
    } catch {
      this.toastr.showError('Failed to load roles');
    } finally {
      this.isLoadingRoles = false;
      this.cdr.detectChanges();
    }
  }

  async onRoleChange(): Promise<void> {
    this.selectedRole = this.roles.find((role) => role.recordId === this.selectedRoleId) ?? null;

    if (!this.selectedRole) {
      this.staticPermissionRows = [];
      this.dynamicPermissionRows = [];
      return;
    }

    await this.loadPermissionRows(this.selectedRole);
  }

  private isAdminRole(role: RoleItem | null | undefined): boolean {
    return !!role?.name && role.name.trim().toLowerCase() === 'admin';
  }

  private uniqueCodes(codes: string[]): string[] {
    return Array.from(new Set(codes.map((code) => (code || '').trim()).filter(Boolean)));
  }

  private sanitizePermissionValue(value: any, defaultValue = true): boolean {
    if (typeof value === 'boolean') return value;
    if (value === null || value === undefined) return defaultValue;
    const text = String(value).trim().toLowerCase();
    return text === 'true' || text === '1' || text === 'yes';
  }

  private readonly actionMenuKeys: Array<keyof FormAccessItem> = [
    'canViewMenu',
    'canEditMenu',
    'canShareMenu',
    'canGenerateQrMenu',
    'canEmailMenu',
    'canCopyMenu',
    'canGeneratePdfMenu',
    'canExportExcelMenu',
    'canExportWordMenu',
    'canExportImageMenu',
    'canExportRtfMenu',
    'canSendToMobileMenu'
  ];

  onActionMenuToggle(form: FormAccessItem): void {
    if (!form.canShowActionMenu) {
      this.actionMenuKeys.forEach((key) => {
        (form as any)[key] = false;
      });
      return;
    }

    const hasAnySubMenu = this.actionMenuKeys.some((key) => !!(form as any)[key]);
    if (!hasAnySubMenu) {
      this.actionMenuKeys.forEach((key) => {
        (form as any)[key] = true;
      });
    }
  }

  onActionSubMenuToggle(form: FormAccessItem): void {
    const hasAnySubMenu = this.actionMenuKeys.some((key) => !!(form as any)[key]);
    form.canShowActionMenu = hasAnySubMenu;
  }

  private normalizeAccessRow(formCode: string, row: any): FormAccessItem {
    return {
      formCode,
      clientFormName: this.resolveFormName(row, formCode),
      formIcon: row.formIcon ?? 'description',
      selected: true,
      canInsert: this.sanitizePermissionValue(row.canInsert, true),
      canUpdate: this.sanitizePermissionValue(row.canUpdate, true),
      canDelete: this.sanitizePermissionValue(row.canDelete, true),
      canShowActionMenu: this.sanitizePermissionValue(row.canShowActionMenu, true),
      canViewMenu: this.sanitizePermissionValue(row.canViewMenu, true),
      canEditMenu: this.sanitizePermissionValue(row.canEditMenu, true),
      canShareMenu: this.sanitizePermissionValue(row.canShareMenu, true),
      canGenerateQrMenu: this.sanitizePermissionValue(row.canGenerateQrMenu, true),
      canEmailMenu: this.sanitizePermissionValue(row.canEmailMenu, true),
      canCopyMenu: this.sanitizePermissionValue(row.canCopyMenu, true),
      canGeneratePdfMenu: this.sanitizePermissionValue(row.canGeneratePdfMenu, true),
      canExportExcelMenu: this.sanitizePermissionValue(row.canExportExcelMenu, true),
      canExportWordMenu: this.sanitizePermissionValue(row.canExportWordMenu, true),
      canExportImageMenu: this.sanitizePermissionValue(row.canExportImageMenu, true),
      canExportRtfMenu: this.sanitizePermissionValue(row.canExportRtfMenu, true),
      canSendToMobileMenu: this.sanitizePermissionValue(row.canSendToMobileMenu, true)
    };
  }

  async loadPermissionRows(role: RoleItem): Promise<void> {
    this.isLoadingForms = true;
    this.staticPermissionRows = [];
    this.dynamicPermissionRows = [];

    try {
      const allFormsRaw: any = await this.formCSSService.GetAllFormList();
      const allForms: any[] = Array.isArray(allFormsRaw)
        ? allFormsRaw
        : (allFormsRaw?.apiData ?? []);

      const assigned: any[] = await this.roleService.getFormAccess(role.recordId);
      const assignedMap = new Map<string, any>();
      (assigned || []).forEach((a: any) => {
        const code = this.normalizeCode(a.formCode);
        if (code) assignedMap.set(code, a);
      });

      const staticRows = STATIC_FORMS.map((sf) => {
        const assignedRow = assignedMap.get(sf.formCode.toUpperCase());
        return assignedRow
          ? this.normalizeAccessRow(sf.formCode, {
              ...assignedRow,
              clientFormName: sf.clientFormName,
              formIcon: sf.formIcon
            })
          : { ...sf, selected: false, canInsert: false, canUpdate: false, canDelete: false };
      });

      const staticCodes = new Set(staticRows.map((row) => this.normalizeCode(row.formCode)));

      const dynamicRows = allForms.map((f: any) => {
        const formCode = f.formCode ?? f.FormCode ?? '';
        const assignedRow = assignedMap.get(this.normalizeCode(formCode));
        if (assignedRow) {
          return this.normalizeAccessRow(formCode, {
            ...assignedRow,
            formCode,
            clientFormName: this.resolveFormName(f, formCode),
            formIcon: f.formIcon ?? f.FormIcon ?? assignedRow.formIcon ?? 'description'
          });
        }

        return {
          formCode,
          clientFormName: this.resolveFormName(f, formCode),
          formIcon: f.formIcon ?? f.FormIcon ?? 'description',
          selected: false,
          canInsert: false,
          canUpdate: false,
          canDelete: false,
          canShowActionMenu: false,
          canViewMenu: false,
          canEditMenu: false,
          canShareMenu: false,
          canGenerateQrMenu: false,
          canEmailMenu: false,
          canCopyMenu: false,
          canGeneratePdfMenu: false,
          canExportExcelMenu: false,
          canExportWordMenu: false,
          canExportImageMenu: false,
          canExportRtfMenu: false,
          canSendToMobileMenu: false
        };
      }).filter((row: FormAccessItem) => !staticCodes.has(this.normalizeCode(row.formCode)));

      this.staticPermissionRows = staticRows.sort((a, b) =>
        (a.clientFormName || '').localeCompare(b.clientFormName || '')
      );
      this.dynamicPermissionRows = dynamicRows.sort((a, b) =>
        (a.clientFormName || '').localeCompare(b.clientFormName || '')
      );

      if (this.isAdminRole(role)) {
        this.staticPermissionRows = this.staticPermissionRows.map((form) => ({
          ...form,
          selected: true,
          canInsert: true,
          canUpdate: true,
          canDelete: true,
          canShowActionMenu: true,
          canViewMenu: true,
          canEditMenu: true,
          canShareMenu: true,
          canGenerateQrMenu: true,
          canEmailMenu: true,
          canCopyMenu: true,
          canGeneratePdfMenu: true,
          canExportExcelMenu: true,
          canExportWordMenu: true,
          canExportImageMenu: true,
          canExportRtfMenu: true,
          canSendToMobileMenu: true
        }));

        this.dynamicPermissionRows = this.dynamicPermissionRows.map((form) => ({
          ...form,
          selected: true,
          canInsert: true,
          canUpdate: true,
          canDelete: true,
          canShowActionMenu: true,
          canViewMenu: true,
          canEditMenu: true,
          canShareMenu: true,
          canGenerateQrMenu: true,
          canEmailMenu: true,
          canCopyMenu: true,
          canGeneratePdfMenu: true,
          canExportExcelMenu: true,
          canExportWordMenu: true,
          canExportImageMenu: true,
          canExportRtfMenu: true,
          canSendToMobileMenu: true
        }));
      }
    } catch {
      this.toastr.showError('Failed to load forms');
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  async saveFormAccess(): Promise<void> {
    if (!this.selectedRole) {
      return;
    }

    this.isSavingAccess = true;
    try {
      const permissionRows = [...this.staticPermissionRows, ...this.dynamicPermissionRows];
      const selected = permissionRows.filter((f: FormAccessItem) =>
        !!f.canInsert || !!f.canUpdate || !!f.canDelete || !!f.canShowActionMenu || !!f.canViewMenu || !!f.canEditMenu || !!f.canShareMenu || !!f.canGenerateQrMenu || !!f.canEmailMenu || !!f.canCopyMenu || !!f.canGeneratePdfMenu || !!f.canExportExcelMenu || !!f.canExportWordMenu || !!f.canExportImageMenu || !!f.canExportRtfMenu || !!f.canSendToMobileMenu
      );

      if (selected.length === 0) {
        this.toastr.showError('Please select at least one form access option.');
        return;
      }

      const roleIsAdmin = this.isAdminRole(this.selectedRole);
      const accessEntries = selected.map((f: FormAccessItem) => ({
        formCode: f.formCode,
        canInsert: roleIsAdmin ? true : !!f.canInsert,
        canUpdate: roleIsAdmin ? true : !!f.canUpdate,
        canDelete: roleIsAdmin ? true : !!f.canDelete,
        canShowActionMenu: roleIsAdmin ? true : !!f.canShowActionMenu,
        canViewMenu: roleIsAdmin ? true : !!f.canViewMenu,
        canEditMenu: roleIsAdmin ? true : !!f.canEditMenu,
        canShareMenu: roleIsAdmin ? true : !!f.canShareMenu,
        canGenerateQrMenu: roleIsAdmin ? true : !!f.canGenerateQrMenu,
        canEmailMenu: roleIsAdmin ? true : !!f.canEmailMenu,
        canCopyMenu: roleIsAdmin ? true : !!f.canCopyMenu,
        canGeneratePdfMenu: roleIsAdmin ? true : !!f.canGeneratePdfMenu,
        canExportExcelMenu: roleIsAdmin ? true : !!f.canExportExcelMenu,
        canExportWordMenu: roleIsAdmin ? true : !!f.canExportWordMenu,
        canExportImageMenu: roleIsAdmin ? true : !!f.canExportImageMenu,
        canExportRtfMenu: roleIsAdmin ? true : !!f.canExportRtfMenu,
        canSendToMobileMenu: roleIsAdmin ? true : !!f.canSendToMobileMenu
      }));

      const formCodes = this.uniqueCodes(accessEntries.map((entry: { formCode: string }) => entry.formCode));
      await this.roleService.saveFormAccess(this.selectedRole.recordId, formCodes, accessEntries);

      this.toastr.showSuccess('Form access saved successfully');
      this.commonDataUpdateService.notifyFormListChanged();
    } catch {
      this.toastr.showError(this.selectedRole && this.isAdminRole(this.selectedRole)
        ? 'Failed to save Admin role access. Please try again.'
        : 'Failed to save form access');
    } finally {
      this.isSavingAccess = false;
      this.cdr.detectChanges();
    }
  }
}


