import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { FormCSSService } from '../../../services/FormCSS.service';
import { RoleService } from '../../../services/Role.service';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { FormAccessItem, RoleItem, STATIC_FORMS } from './role-management.models';
import { PageTitleService } from '../../../services/PageTitle.service';

@Component({
  selector: 'app-role-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule
  ],
  template: `
<div class="bg-gray-50 min-h-full">
  <div *ngIf="!showRoleModal" class="bg-white shadow-md overflow-hidden mb-8">
  <div class="flex justify-between items-center mb-4 mr-4">
    <div class="flex items-center space-x-2 ml-4 mt-3">
      <label for="roleSearch" class="text-gray-700 font-medium">Filter:</label>
      <input
        id="roleSearch"
        type="text"
        [(ngModel)]="roleSearch"
        (ngModelChange)="applyRoleFilter()"
        placeholder="Search role name/description..."
        class="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm" />
      <button *ngIf="roleSearch" (click)="clearRoleFilter()" class="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition" title="Clear filter">
        Clear
      </button>
    </div>

    <div class="flex items-center gap-2 mt-4">
      <button (click)="loadRoles()" class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full">
        Refresh
      </button>
      <button (click)="openRoleForm('New', null)"
        class="flex items-center gap-2 bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full">
        <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">add</mat-icon>
        New Role
      </button>
    </div>
  </div>

  
    <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
      <table class="min-w-full bg-white text-start overflow-y-auto text-nowrap text-sm">
        <thead class="bg-[#3f4d67] text-white">
          <tr>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Sr.</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Role Name</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Description</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Status</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Form Access</th>
            <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngIf="isLoadingRoles">
            <td colspan="6" class="px-4 py-4 text-center text-slate-500 border-b border-gray-300">Loading roles...</td>
          </tr>
          <tr *ngIf="!isLoadingRoles && filteredRoles.length === 0">
            <td colspan="6" class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">No roles found. Create one to get started.</td>
          </tr>
          <tr *ngFor="let role of filteredRoles; let i = index" class="hover:bg-gray-200 text-nowrap">
            <td class="px-4 py-2 border-b border-gray-300 text-gray-500">{{ i + 1 }}</td>
            <td class="px-4 py-2 border-b border-gray-300 font-semibold text-gray-800">{{ role.name }}</td>
            <td class="px-4 py-2 border-b border-gray-300 text-gray-600">{{ role.description || '-' }}</td>
            <td class="px-4 py-2 border-b border-gray-300">
              <span class="px-2 py-1 rounded text-xs"
                [ngClass]="role.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'">
                {{ role.active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <button (click)="openFormAccess(role)"
                class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full" title="Manage Forms">
                Manage Forms
              </button>
            </td>
            <td class="px-4 py-2 border-b border-gray-300">
              <div class="flex items-center gap-2">
                <button (click)="openRoleForm('Edit', role)"
                  class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full" title="Edit">
                  Edit
                </button>
                <button (click)="deleteRole(role)"
                  class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-full" title="Delete">
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="max-w-6xl mx-auto p-6" *ngIf="showRoleModal">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
      <div class="bg-white text-black p-4 border-b">
        <div class="flex justify-between items-center">
          <h2 class="text-2xl ml-2 font-semibold text-gray-800">{{ roleFormMode === 'New' ? 'Create Role' : 'Edit Role' }}</h2>
          <button type="button" (click)="closeRoleModal()" class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white">X</button>
        </div>
      </div>

      <form [formGroup]="roleForm" (ngSubmit)="saveRole()" class="p-6 space-y-6 justify-center">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto pr-4" style="max-height: calc(100vh - 320px); scrollbar-width: thin;">
          <div>
            <label class="block text-md font-medium text-gray-700 mb-1">Role Name <span class="text-red-500">*</span></label>
            <input formControlName="name" type="text" placeholder="e.g. Inspector, Manager"
              class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              [ngClass]="{ 'border-red-400': roleForm.controls['name'].invalid && roleForm.controls['name'].touched }">
            <p *ngIf="roleForm.controls['name'].invalid && roleForm.controls['name'].touched" class="text-xs text-red-500 mt-1">Role name is required.</p>
          </div>

          <div>
            <label class="block text-md font-medium text-gray-700 mb-1">Status</label>
            <select formControlName="isActive" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm">
              <option [ngValue]="true">Active</option>
              <option [ngValue]="false">Inactive</option>
            </select>
          </div>

          <div class="md:col-span-2">
            <label class="block text-md font-medium text-gray-700 mb-1">Description</label>
            <textarea formControlName="description" rows="3" placeholder="Brief description of this role..."
              class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm resize-none"></textarea>
          </div>
        </div>

        <div class="flex justify-end space-x-4 mb-4 mr-2">
          <!-- <button type="button" (click)="closeRoleModal()" class="bg-gray-400 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-full">Cancel</button> -->
          <button type="submit" [disabled]="roleForm.invalid || isSavingRole"
            [ngClass]="roleForm.invalid || isSavingRole ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-500 hover:bg-green-700'"
            class="text-white font-bold py-2 px-4 rounded-full">
            {{ isSavingRole ? 'Saving...' : 'Save Role' }}
          </button>
        </div>
      </form>
    </div>
  </div>

  <div *ngIf="showAccessModal" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div class="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
      <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
        <div>
          <h2 class="text-lg font-bold text-gray-800">Form Permission</h2>
          <p class="text-sm text-gray-500 mt-0.5">Role: <strong>{{ selectedRole?.name }}</strong></p>
        </div>
        <button (click)="closeAccessModal()" class="text-gray-400 hover:text-gray-600 transition">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-6 space-y-6">
        <div *ngIf="isLoadingForms" class="text-center text-gray-400 py-8">Loading forms...</div>

        <div *ngIf="!isLoadingForms">
          <div class="border border-purple-200 rounded-xl overflow-hidden">
            <div class="flex items-center justify-between px-4 py-3 bg-purple-50 border-b border-purple-200">
              <div class="flex items-center gap-2">
                <mat-icon class="text-purple-600" style="font-size:18px;width:18px;height:18px;line-height:18px;">lock</mat-icon>
                <span class="text-sm font-semibold text-purple-800">Static / System Pages</span>
                <span class="ml-1 px-2 py-0.5 bg-purple-100 text-purple-600 rounded-full text-xs">{{ filteredStaticForms.length }} / {{ staticForms.length }} pages</span>
              </div>
              <div class="flex gap-2">
                <button (click)="selectAllStaticForms()" type="button" class="text-xs text-purple-600 hover:underline">Select All</button>
                <span class="text-gray-300">|</span>
                <button (click)="clearAllStaticForms()" type="button" class="text-xs text-gray-500 hover:underline">Clear All</button>
              </div>
            </div>
            <div class="p-4">
              <div class="mb-3">
                <input
                  type="text"
                  [(ngModel)]="staticSearch"
                  placeholder="Search static pages..."
                  class="w-full px-3 py-2 border border-purple-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-300" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div *ngFor="let form of filteredStaticForms" class="border rounded-lg p-3" [ngClass]="form.selected ? 'border-purple-400 bg-purple-50' : 'border-gray-200'">
                  <label class="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="form.selected" (ngModelChange)="onFormSelectionChange(form)" class="w-4 h-4 accent-purple-600 cursor-pointer">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                      <mat-icon class="text-purple-400 shrink-0" style="font-size:18px;width:18px;height:18px;line-height:18px;">{{ form.formIcon || 'description' }}</mat-icon>
                      <span class="text-sm font-medium text-gray-800 truncate">{{ form.clientFormName }}</span>
                    </div>
                  </label>
                  <div class="mt-3 grid grid-cols-3 gap-2">
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canInsert" [disabled]="!form.selected" class="accent-purple-600">Insert</label>
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canUpdate" [disabled]="!form.selected" class="accent-purple-600">Update</label>
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canDelete" [disabled]="!form.selected" class="accent-purple-600">Delete</label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="border border-indigo-200 rounded-xl overflow-hidden">
            <div class="flex items-center justify-between px-4 py-3 bg-indigo-50 border-b border-indigo-200">
              <div class="flex items-center gap-2">
                <mat-icon class="text-indigo-600" style="font-size:18px;width:18px;height:18px;line-height:18px;">dynamic_form</mat-icon>
                <span class="text-sm font-semibold text-indigo-800">Dynamic Forms</span>
                <span class="ml-1 px-2 py-0.5 bg-indigo-100 text-indigo-600 rounded-full text-xs">{{ filteredDynamicForms.length }} / {{ availableForms.length }} forms</span>
              </div>
              <div class="flex gap-2">
                <button (click)="selectAllForms()" type="button" class="text-xs text-indigo-600 hover:underline">Select All</button>
                <span class="text-gray-300">|</span>
                <button (click)="clearAllForms()" type="button" class="text-xs text-gray-500 hover:underline">Clear All</button>
              </div>
            </div>
            <div class="p-4">
              <div class="mb-3">
                <input
                  type="text"
                  [(ngModel)]="dynamicSearch"
                  placeholder="Search dynamic forms..."
                  class="w-full px-3 py-2 border border-indigo-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
              </div>
              <div *ngIf="availableForms.length === 0" class="text-center text-gray-400 py-4">No dynamic forms available. Please create some forms first.</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div *ngFor="let form of filteredDynamicForms" class="border rounded-lg p-3" [ngClass]="form.selected ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200'">
                  <label class="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" [(ngModel)]="form.selected" (ngModelChange)="onFormSelectionChange(form)" class="w-4 h-4 accent-indigo-600 cursor-pointer">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                      <mat-icon class="text-indigo-400 shrink-0" style="font-size:18px;width:18px;height:18px;line-height:18px;">{{ form.formIcon || 'description' }}</mat-icon>
                      <span class="text-sm font-medium text-gray-800 truncate">{{ form.clientFormName }}</span>
                      <span class="text-xs text-gray-400 truncate ml-auto">{{ form.formCode }}</span>
                    </div>
                  </label>
                  <div class="mt-3 grid grid-cols-3 gap-2">
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canInsert" [disabled]="!form.selected" class="accent-indigo-600">Insert</label>
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canUpdate" [disabled]="!form.selected" class="accent-indigo-600">Update</label>
                    <label class="text-xs flex items-center gap-2"><input type="checkbox" [(ngModel)]="form.canDelete" [disabled]="!form.selected" class="accent-indigo-600">Delete</label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="flex gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
        <button type="button" (click)="closeAccessModal()" class="flex-1 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition">Cancel</button>
        <button type="button" (click)="saveFormAccess()" [disabled]="isSavingAccess" class="flex-1 py-2 text-sm font-medium rounded-lg text-white transition"
          [ngClass]="isSavingAccess ? 'bg-gray-300 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'">
          {{ isSavingAccess ? 'Saving...' : 'Save Access' }}
        </button>
      </div>
    </div>
  </div>
</div>
  `,
  styles: []
})
export class RoleManagementComponent implements OnInit {
  roles: RoleItem[] = [];
  filteredRoles: RoleItem[] = [];
  isLoadingRoles = false;
  roleSearch = '';

  showRoleModal = false;
  roleFormMode: 'New' | 'Edit' = 'New';
  isSavingRole = false;
  editingRecordId: string | null = null;
  roleForm: FormGroup;

  showAccessModal = false;
  isLoadingForms = false;
  isSavingAccess = false;
  selectedRole: RoleItem | null = null;
  availableForms: FormAccessItem[] = [];
  staticForms: FormAccessItem[] = [];
  staticSearch = '';
  dynamicSearch = '';

  constructor(
    private pageTitleService: PageTitleService,
    private formCSSService: FormCSSService,
    private roleService: RoleService,
    private toastr: ToastrNotificationService,
    private commonDataUpdateService: CommonDataUpdateService,
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef
  ) {
    this.roleForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
      isActive: [true]
    });
  }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Role Management');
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
      this.applyRoleFilter();
    } catch {
      this.toastr.showError('Failed to load roles');
    } finally {
      this.isLoadingRoles = false;
      this.cdr.detectChanges();
    }
  }

  applyRoleFilter(): void {
    const query = (this.roleSearch || '').trim().toLowerCase();
    if (!query) {
      this.filteredRoles = [...this.roles];
      return;
    }
    this.filteredRoles = this.roles.filter((role) =>
      (role.name || '').toLowerCase().includes(query)
      || (role.description || '').toLowerCase().includes(query)
    );
  }

  clearRoleFilter(): void {
    this.roleSearch = '';
    this.applyRoleFilter();
  }

  openRoleForm(mode: 'New' | 'Edit', role: RoleItem | null): void {
    this.roleFormMode = mode;
    this.editingRecordId = role?.recordId ?? null;
    this.roleForm.reset({
      name: role?.name ?? '',
      description: role?.description ?? '',
      isActive: role?.active ?? true
    });
    this.showRoleModal = true;
  }

  closeRoleModal(): void {
    this.showRoleModal = false;
    this.editingRecordId = null;
    this.roleForm.reset();
  }

  async saveRole(): Promise<void> {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    this.isSavingRole = true;
    try {
      const formVal = this.roleForm.value;
      const payload: any = {
        Name: formVal.name,
        Description: formVal.description ?? '',
        IsActive: formVal.isActive
      };

      if (this.roleFormMode === 'Edit' && this.editingRecordId) {
        payload['RecordId'] = this.editingRecordId;
        await this.roleService.updateRole(payload);
        this.toastr.showSuccess('Role updated successfully');
      } else {
        await this.roleService.createRole(payload);
        this.toastr.showSuccess('Role created successfully');
      }

      this.closeRoleModal();
      await this.loadRoles();
    } catch {
      this.toastr.showError('Failed to save role');
    } finally {
      this.isSavingRole = false;
      this.cdr.detectChanges();
    }
  }

  async deleteRole(role: RoleItem): Promise<void> {
    if (!confirm(`Delete role "${role.name}"? This will remove all form access entries for this role.`)) {
      return;
    }

    try {
      await this.roleService.deleteRole(role.recordId);
      this.toastr.showSuccess('Role deleted');
      await this.loadRoles();
    } catch {
      this.toastr.showError('Failed to delete role');
    }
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

  private normalizeCode(value: any): string {
    return String(value ?? '').trim().toUpperCase();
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

  private normalizeAccessRow(formCode: string, row: any): FormAccessItem {
    return {
      formCode,
      clientFormName: this.resolveFormName(row, formCode),
      formIcon: row.formIcon ?? 'description',
      selected: true,
      canInsert: this.sanitizePermissionValue(row.canInsert, true),
      canUpdate: this.sanitizePermissionValue(row.canUpdate, true),
      canDelete: this.sanitizePermissionValue(row.canDelete, true)
    };
  }

  get filteredStaticForms(): FormAccessItem[] {
    const query = (this.staticSearch || '').trim().toLowerCase();
    if (!query) {
      return this.staticForms;
    }
    return this.staticForms.filter((form) =>
      (form.clientFormName || '').toLowerCase().includes(query)
      || (form.formCode || '').toLowerCase().includes(query)
    );
  }

  get filteredDynamicForms(): FormAccessItem[] {
    const query = (this.dynamicSearch || '').trim().toLowerCase();
    if (!query) {
      return this.availableForms;
    }
    return this.availableForms.filter((form) =>
      (form.clientFormName || '').toLowerCase().includes(query)
      || (form.formCode || '').toLowerCase().includes(query)
    );
  }

  async openFormAccess(role: RoleItem): Promise<void> {
    this.selectedRole = role;
    this.showAccessModal = true;
    this.isLoadingForms = true;
    this.availableForms = [];

    try {
      const allFormsRaw: any = await this.formCSSService.GetAllFormList();
      const allForms: any[] = Array.isArray(allFormsRaw)
        ? allFormsRaw
        : (allFormsRaw?.apiData ?? allFormsRaw?.apidata ?? []);

      const assigned: any[] = await this.roleService.getFormAccess(role.recordId);
      const assignedMap = new Map<string, any>();
      (assigned || []).forEach((a: any) => {
        const code = this.normalizeCode(a.formCode);
        if (code) assignedMap.set(code, a);
      });

      this.staticForms = STATIC_FORMS.map((sf) => {
        const assignedRow = assignedMap.get(sf.formCode.toUpperCase());
        return assignedRow
          ? this.normalizeAccessRow(sf.formCode, {
              ...assignedRow,
              clientFormName: sf.clientFormName,
              formIcon: sf.formIcon
            })
          : { ...sf };
      });

      const staticCodes = new Set(STATIC_FORMS.map((form) => this.normalizeCode(form.formCode)));
      this.availableForms = allForms.map((f: any) => {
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
          canInsert: true,
          canUpdate: true,
          canDelete: true
        };
      }).filter((form: FormAccessItem) =>
        !!this.normalizeCode(form.formCode)
        && !staticCodes.has(this.normalizeCode(form.formCode))
      );

      if (this.isAdminRole(role)) {
        this.staticForms = this.staticForms.map((form) => ({ ...form, selected: true, canInsert: true, canUpdate: true, canDelete: true }));
        this.availableForms = this.availableForms.map((form) => ({ ...form, selected: true, canInsert: true, canUpdate: true, canDelete: true }));
      }
    } catch {
      this.toastr.showError('Failed to load forms');
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  closeAccessModal(): void {
    this.showAccessModal = false;
    this.selectedRole = null;
    this.availableForms = [];
    this.staticForms = [];
    this.staticSearch = '';
    this.dynamicSearch = '';
  }

  onFormSelectionChange(form: FormAccessItem): void {
    if (!form.selected) {
      form.canInsert = false;
      form.canUpdate = false;
      form.canDelete = false;
      return;
    }

    if (!form.canInsert && !form.canUpdate && !form.canDelete) {
      form.canInsert = true;
      form.canUpdate = true;
      form.canDelete = true;
    }
  }

  selectAllForms(): void {
    this.availableForms.forEach((f) => {
      f.selected = true;
      if (!f.canInsert && !f.canUpdate && !f.canDelete) {
        f.canInsert = true;
        f.canUpdate = true;
        f.canDelete = true;
      }
    });
  }

  clearAllForms(): void {
    this.availableForms.forEach((f) => {
      f.selected = false;
      f.canInsert = false;
      f.canUpdate = false;
      f.canDelete = false;
    });
  }

  selectAllStaticForms(): void {
    this.staticForms.forEach((f) => {
      f.selected = true;
      if (!f.canInsert && !f.canUpdate && !f.canDelete) {
        f.canInsert = true;
        f.canUpdate = true;
        f.canDelete = true;
      }
    });
  }

  clearAllStaticForms(): void {
    this.staticForms.forEach((f) => {
      f.selected = false;
      f.canInsert = false;
      f.canUpdate = false;
      f.canDelete = false;
    });
  }

  async saveFormAccess(): Promise<void> {
    if (!this.selectedRole) {
      return;
    }

    this.isSavingAccess = true;
    try {
      const selectedStatic = this.staticForms.filter((f) => f.selected);
      const selectedDynamic = this.availableForms.filter((f) => f.selected);
      const selected = [...selectedStatic, ...selectedDynamic];

      if (selected.length === 0) {
        this.toastr.showError('Please select at least one form access option.');
        return;
      }

      const roleIsAdmin = this.isAdminRole(this.selectedRole);
      const accessEntries = selected.map((f) => ({
        formCode: f.formCode,
        canInsert: roleIsAdmin ? true : !!f.canInsert,
        canUpdate: roleIsAdmin ? true : !!f.canUpdate,
        canDelete: roleIsAdmin ? true : !!f.canDelete
      }));

      const formCodes = this.uniqueCodes(accessEntries.map((entry) => entry.formCode));
      await this.roleService.saveFormAccess(this.selectedRole.recordId, formCodes, accessEntries);

      this.toastr.showSuccess('Form access saved successfully');
      this.commonDataUpdateService.notifyFormListChanged();
      this.closeAccessModal();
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
