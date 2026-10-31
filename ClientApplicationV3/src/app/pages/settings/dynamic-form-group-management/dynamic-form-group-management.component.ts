import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { FormCSSService } from '../../../services/FormCSS.service';
import { PageTitleService } from '../../../services/PageTitle.service';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';

@Component({
  selector: 'app-dynamic-form-group-management',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
<div class="min-h-screen bg-slate-50">

  <!-- Header -->
  <div class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">

    <div class="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:gap-6">

      <div class="flex shrink-0 items-center gap-3 lg:w-1/3">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <svg xmlns="http://www.w3.org/2000/svg"
               class="h-5 w-5"
               fill="none"
               viewBox="0 0 24 24"
               stroke="currentColor">
            <path stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M4 6h16M4 12h16M4 18h16"/>
          </svg>
        </div>
        <h1 class="text-base font-semibold text-slate-900">
          Manage and organize your forms
        </h1>
        <span class="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          {{ groupNames.length }} Groups
        </span>
      </div>

      <div class="relative w-full lg:w-1/3 lg:flex-1">
        <svg xmlns="http://www.w3.org/2000/svg"
             class="absolute mt-2 left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
             fill="none"
             viewBox="0 0 24 24"
             stroke="currentColor">
          <path stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"/>
        </svg>
        <input
          [(ngModel)]="searchText"
          type="text"
          placeholder="Search forms..."
          class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none
                 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      <div class="flex shrink-0 items-center justify-end gap-2 lg:w-1/3">
        <button
          type="button"
          (click)="setAllGroupsExpanded(true)"
          class="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
          Expand All
        </button>
        <button
          type="button"
          (click)="setAllGroupsExpanded(false)"
          class="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
          Collapse All
        </button>
        <button
          type="button"
          (click)="refreshPortal()"
          aria-label="Refresh portal"
          title="Refresh portal"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100">
          <mat-icon>refresh</mat-icon>
        </button>
      </div>

    </div>

  </div>


  <!-- Content -->
  <div class="p-4 sm:p-5">

    <div *ngIf="loading"
         class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
      Loading dynamic forms...
    </div>


    <div *ngIf="!loading && groupNames.length === 0"
         class="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">

      <div class="text-sm font-medium text-slate-700">
        No dynamic forms found
      </div>

      <div class="mt-1 text-xs text-slate-400">
        Create a dynamic form to get started.
      </div>

    </div>


    <!-- Groups -->
    <div *ngIf="!loading"
         class="space-y-4">

      <div
        *ngFor="let groupName of visibleGroupNames"
        class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">


        <!-- Group Header -->
        <div class="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">

          <div class="flex items-center gap-3">

            <button
              type="button"
              (click)="toggleGroup(groupName)"
              [attr.aria-expanded]="isGroupExpanded(groupName)"
              [attr.aria-label]="(isGroupExpanded(groupName) ? 'Collapse ' : 'Expand ') + groupName"
              class="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-white">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 transition-transform" [class.rotate-180]="isGroupExpanded(groupName)" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m19 9-7 7-7-7" />
              </svg>
            </button>

            <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">

              <svg xmlns="http://www.w3.org/2000/svg"
                   class="h-4 w-4"
                   fill="none"
                   viewBox="0 0 24 24"
                   stroke="currentColor">

                <path stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M3 7h5l2 2h11v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7Z"/>

              </svg>

            </div>

            <div>
              <!-- <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Group
              </div> -->

              <div *ngIf="!isRenamingThisGroup(groupName)" class="font-semibold text-slate-800">
                {{ groupName }}
              </div>
              <input
                *ngIf="isRenamingThisGroup(groupName)"
                [(ngModel)]="renamedGroupName"
                (keyup.enter)="saveGroupRename(groupName)"
                type="text"
                aria-label="Rename group"
                class="mt-1 w-56 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <div *ngIf="isRenamingThisGroup(groupName)" class="mt-1 text-xs text-slate-500">
                Rename applies to all {{ (groupedForms.get(groupName.toLocaleLowerCase()) || []).length }} forms in this group.
              </div>
            </div>

          </div>


          <div class="flex items-center gap-2">

            <span class="text-xs text-slate-400">
              {{ (groupedForms.get(groupName.toLocaleLowerCase()) || []).length }} forms
            </span>

            <button
              *ngIf="!isRenamingThisGroup(groupName)"
              type="button"
              (click)="startGroupRename(groupName)"
              [attr.aria-label]="'Rename ' + groupName"
              title="Rename group"
              class="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100">
              <mat-icon>edit</mat-icon>
            </button>

            <ng-container *ngIf="isRenamingThisGroup(groupName)">
              <button
                type="button"
                (click)="saveGroupRename(groupName)"
                [disabled]="isRenamingGroup || !renamedGroupName.trim()"
                aria-label="Save group name"
                title="Save group name"
                class="flex h-8 w-8 items-center justify-center rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
                <mat-icon>{{ isRenamingGroup ? 'hourglass_empty' : 'check' }}</mat-icon>
              </button>
              <button
                type="button"
                (click)="cancelGroupRename()"
                [disabled]="isRenamingGroup"
                aria-label="Cancel group rename"
                title="Cancel"
                class="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-50">
                <mat-icon>close</mat-icon>
              </button>
            </ng-container>

            <button
              *ngIf="!isRenamingThisGroup(groupName)"
              type="button"
              (click)="saveGroupSettings(groupName)"
              aria-label="Save group form settings"
              title="Save group form settings"
              class="flex h-8 w-8 items-center justify-center rounded-md bg-green-600 text-white hover:bg-green-700">
              <mat-icon>save</mat-icon>
            </button>

            <button
              *ngIf="!isRenamingThisGroup(groupName)"
              type="button"
              (click)="requestRemoveGroup(groupName)"
              aria-label="Remove group"
              title="Remove group"
              class="flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-red-600 text-white hover:bg-red-700">
              <mat-icon>delete</mat-icon>
            </button>

          </div>

        </div>


        <!-- Forms Table -->
        <div *ngIf="isGroupExpanded(groupName)" class="overflow-x-auto">

          <table class="w-full min-w-[1100px] text-left">

            <thead class="border-b border-slate-200 bg-white">

              <tr class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">

                <th class="w-10 px-4 py-3">
                  #
                </th>

                <th class="px-4 py-3">
                  Current Form Name
                </th>

                <th class="w-56 px-4 py-3">
                  Change Form Name
                </th>

                <th class="w-52 px-4 py-3">
                  Group
                </th>

                <th class="w-24 px-4 py-3">
                  Order
                </th>

                <th class="w-24 px-4 py-3 text-center">
                  Active
                </th>

                <th class="w-28 px-4 py-3 text-center">
                  Mobile
                </th>

              </tr>

            </thead>


            <tbody class="divide-y divide-slate-100">

              <ng-container *ngFor="let form of groupedForms.get(groupName.toLocaleLowerCase()) || []; let i = index">
              <tr class="group transition hover:bg-indigo-50/30">


                <!-- Number -->
                <td class="px-4 py-3 text-xs text-slate-400">
                  {{ i + 1 }}
                </td>


                <!-- Form -->
                <td class="px-4 py-3">

                  <div class="flex items-center gap-3">

                    <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">

                      <svg xmlns="http://www.w3.org/2000/svg"
                           class="h-4 w-4"
                           fill="none"
                           viewBox="0 0 24 24"
                           stroke="currentColor">

                        <path stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="1.8"
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h7l5 5v11a2 2 0 01-2 2Z"/>

                      </svg>

                    </div>

                    <div class="min-w-0">

                      <div class="truncate text-sm font-semibold text-slate-700">
                        {{ form.clientFormName || form.formName || form.name }}
                      </div>
                      <button
                        type="button"
                        (click)="toggleFormDetails(form)"
                        [attr.aria-expanded]="!!form.showDetails"
                        class="mt-1 text-xs font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-800">
                        {{ form.showDetails ? 'Collapse details' : 'Expand details' }}
                      </button>

                    </div>

                  </div>

                </td>


                <!-- Client Form Name -->
                <td class="px-4 py-3">
                  <input
                    [(ngModel)]="form.clientFormName"
                    (blur)="saveFormSettingOnBlur(form, 'clientFormName')"
                    type="text"
                    aria-label="Client form name"
                    class="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </td>


                <!-- Group -->
                <td class="px-4 py-3">

                  <div class="flex items-center gap-2">
                    <select
                      [(ngModel)]="form.selectedGroup"
                      (ngModelChange)="onGroupSelectionChange(form, $event)"
                      class="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-600 outline-none
                           focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">

                      <option value="">
                        No group
                      </option>

                      <option
                        *ngFor="let name of existingGroupNames"
                        [ngValue]="name">
                        {{ name }}
                      </option>

                      <option [ngValue]="addNewGroupOption">
                        + Add new group...
                      </option>

                    </select>
                    <button
                      *ngIf="!form.isAddingNewGroup && form.selectedGroup !== form.group"
                      type="button"
                      (click)="saveSelectedGroup(form)"
                      [disabled]="form.savingGroupChange"
                      aria-label="Save group change"
                      title="Save group change"
                      class="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-indigo-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                      <svg *ngIf="form.savingGroupChange" class="h-3.5 w-3.5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>{{ form.savingGroupChange ? 'Saving...' : 'Save' }}</span>
                    </button>
                  </div>

                  <div *ngIf="form.isAddingNewGroup" class="mt-1 flex gap-1">
                    <input
                      [(ngModel)]="form.newGroupName"
                      (keyup.enter)="saveNewGroupName(form)"
                      type="text"
                      placeholder="New group"
                      class="min-w-0 flex-1 rounded-md border border-indigo-200 px-2.5 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      (click)="saveNewGroupName(form)"
                      [disabled]="form.savingGroup || !form.newGroupName?.trim()"
                      class="shrink-0 rounded-md bg-indigo-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                      {{ form.savingGroup ? 'Saving...' : 'Save group' }}
                    </button>
                  </div>

                </td>


                <!-- Sort -->
                <td class="px-4 py-3">

                  <input
                    [(ngModel)]="form.sortorder"
                    (blur)="saveFormSettingOnBlur(form, 'sortorder')"
                    type="number"
                    min="0"
                    class="w-20 rounded-md border border-slate-200 px-2.5 py-2 text-xs outline-none
                           focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />

                </td>


                <!-- Active -->
                <td class="px-4 py-3 text-center">
                  <label class="inline-flex cursor-pointer items-center">
                    <input
                      [(ngModel)]="form.formActive"
                      (blur)="saveFormSettingOnBlur(form, 'formActive')"
                      type="checkbox"
                      class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </label>
                </td>


                <!-- Mobile -->
                <td class="px-4 py-3 text-center">
                  <label class="inline-flex cursor-pointer items-center">
                    <input
                      [(ngModel)]="form.formActiveForMobile"
                      (blur)="saveFormSettingOnBlur(form, 'formActiveForMobile')"
                      type="checkbox"
                      class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </label>
                </td>


              </tr>

              <tr *ngIf="form.showDetails" class="bg-slate-50/70">
                <td colspan="7" class="px-4 pb-4 pt-2">
                  <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <label class="block text-[11px] font-semibold text-slate-500">
                      Form information
                      <textarea [(ngModel)]="form.formInformation" (blur)="saveFormSettingOnBlur(form, 'formInformation')" rows="2" class="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"></textarea>
                    </label>
                    <label class="block text-[11px] font-semibold text-slate-500">
                      Report description
                      <textarea [(ngModel)]="form.formReportDescription" (blur)="saveFormSettingOnBlur(form, 'formReportDescription')" rows="2" class="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"></textarea>
                    </label>
                    <label class="block text-[11px] font-semibold text-slate-500">
                      Report footer note
                      <textarea [(ngModel)]="form.formReportNote" (blur)="saveFormSettingOnBlur(form, 'formReportNote')" rows="2" class="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"></textarea>
                    </label>
                  </div>
                </td>
              </tr>
              </ng-container>

            </tbody>

          </table>

        </div>

      </div>

    </div>

  </div>

</div>

<div *ngIf="pendingRemoveGroup" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" (click)="cancelRemoveGroup()">
  <section
    role="dialog"
    aria-modal="true"
    aria-labelledby="remove-group-title"
    class="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
    (click)="$event.stopPropagation()">
    <div class="flex items-start gap-3">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700">
        <mat-icon>warning</mat-icon>
      </div>
      <div>
        <h2 id="remove-group-title" class="text-base font-semibold text-slate-900">Remove group?</h2>
        <p class="mt-1 text-sm text-slate-600">
          This clears “{{ pendingRemoveGroup }}” from {{ (groupedForms.get(pendingRemoveGroup.toLocaleLowerCase()) || []).length }} forms. The forms themselves will not be deleted.
        </p>
      </div>
    </div>
    <div class="mt-5 flex justify-end gap-2">
      <button type="button" (click)="cancelRemoveGroup()" [disabled]="isRemovingGroup" class="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        Cancel
      </button>
      <button type="button" (click)="confirmRemoveGroup()" [disabled]="isRemovingGroup" class="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
        {{ isRemovingGroup ? 'Removing...' : 'Remove group' }}
      </button>
    </div>
  </section>
</div>
  `,
  styles: []
})
export class DynamicFormGroupManagementComponent implements OnInit {
  forms: any[] = [];
  groupedForms = new Map<string, any[]>();
  groupNames: string[] = [];
  loading = false;
  searchText = '';
  pendingRemoveGroup: string | null = null;
  isRemovingGroup = false;
  renamingGroupKey: string | null = null;
  renamedGroupName = '';
  isRenamingGroup = false;
  readonly addNewGroupOption = '__add_new_group__';
  private expandedGroups = new Set<string>();
  private readonly savingFormSettings = new Set<string>();
  readonly materialIcons = [
    'dashboard', 'description', 'folder', 'event', 'group', 'person', 'settings',
    'work', 'cloud', 'upload_file', 'post_add', 'table_chart', 'help_center',
    'article', 'calendar_month', 'schedule', 'inventory_2', 'support_agent',
    'fact_check', 'search', 'bar_chart', 'visibility', 'edit', 'share', 'mail',
    'content_copy', 'delete', 'qr_code', 'phone_android', 'image', 'menu'
  ];

  private staticFormCodes = new Set([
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

  constructor(
    private formCssService: FormCSSService,
    private commonDataUpdateService: CommonDataUpdateService,
    private toastrNotificationService: ToastrNotificationService,
    private pageTitleService: PageTitleService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Form Group Management');
    void this.loadForms();
  }

  private normalizeCode(value: any): string {
    return String(value ?? '').trim().toUpperCase();
  }

  private getGroupName(form: any): string {
    return this.getAssignedGroupName(form) || 'General Forms';
  }

  private getAssignedGroupName(form: any): string {
    const raw = form?.group ?? form?.groupKey ?? form?.group_key ?? '';
    return String(raw ?? '').trim().replace(/\s+/g, ' ');
  }

  private getSortOrder(form: any): number {
    const raw = form?.sortorder ?? form?.sortOrder;
    if (raw == null || raw === '') return Number.MAX_SAFE_INTEGER;
    const value = Number(raw);
    return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
  }

  private normalizeBoolean(value: any): boolean {
    return value === true || value === 1 || ['true', 't', '1', 'yes'].includes(String(value ?? '').trim().toLowerCase());
  }

  private groupKey(groupName: string): string {
    return groupName.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  }

  private normalizeFormsResponse(data: any): any[] {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];

    for (const candidate of [data.apiData, data.data, data.items, data.ApiData, data.Data]) {
      if (Array.isArray(candidate)) return candidate;
    }

    return [];
  }

  private isDynamicForm(form: any): boolean {
    const code = this.normalizeCode(form?.formCode ?? form?.code ?? '');
    return code.length > 0 && !this.staticFormCodes.has(code);
  }

  private syncGroups(): void {
    const grouped = new Map<string, any[]>();
    const filtered = this.forms.filter(form => this.isDynamicForm(form));

    filtered.forEach((form) => {
      const key = this.getGroupName(form).toLocaleLowerCase();
      const list = grouped.get(key) ?? [];
      list.push(form);
      grouped.set(key, list);
    });

    for (const forms of grouped.values()) {
      forms.sort((a, b) => this.getSortOrder(a) - this.getSortOrder(b) ||
        String(a.clientFormName || a.formName || a.name || '').localeCompare(String(b.clientFormName || b.formName || b.name || '')));
    }

    this.groupedForms = grouped;
    this.groupNames = [...grouped.values()]
      .map(forms => this.getGroupName(forms[0]))
      .sort((a, b) => a.localeCompare(b));

    const activeKeys = new Set(this.groupNames.map(name => this.groupKey(name)));
    this.expandedGroups = new Set([...this.expandedGroups].filter(key => activeKeys.has(key)));
    for (const key of activeKeys) this.expandedGroups.add(key);
  }

  async loadForms(): Promise<void> {
    this.loading = true;
    try {
      const data = await this.formCssService.GetAllFormList();
      const normalized = this.normalizeFormsResponse(data);
      this.forms = normalized.map((form: any) => ({
        ...form,
        group: this.getAssignedGroupName(form),
        selectedGroup: this.getAssignedGroupName(form),
        formActive: this.normalizeBoolean(form.formActive),
        formActiveForMobile: this.normalizeBoolean(form.formActiveForMobile),
        showDetails: false,
        isAddingNewGroup: false,
        newGroupName: ''
      }));
      this.syncGroups();
    } catch (error) {
      console.error('Failed to load dynamic form groups:', error);
      this.toastrNotificationService.showError('Unable to load dynamic form groups.');
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  get existingGroupNames(): string[] {
    return this.groupNames.filter(name => name.toLocaleLowerCase() !== 'general forms');
  }

  getIconOptions(form: any): string[] {
    const currentIcon = String(form?.formIcon ?? '').trim();
    return currentIcon && !this.materialIcons.includes(currentIcon)
      ? [...this.materialIcons, currentIcon]
      : this.materialIcons;
  }

  previewIcon(icon: any): string {
    const value = String(icon ?? '').trim();
    if (this.materialIcons.includes(value)) return value;

    const lowered = value.toLowerCase();
    if (lowered.includes('fa-edit')) return 'edit';
    if (lowered.includes('fa-share')) return 'share';
    if (lowered.includes('fa-envelope')) return 'mail';
    if (lowered.includes('fa-copy')) return 'content_copy';
    if (lowered.includes('fa-trash')) return 'delete';
    if (lowered.includes('fa-qrcode')) return 'qr_code';
    if (lowered.includes('fa-mobile')) return 'phone_android';
    return 'description';
  }

  get visibleGroupNames(): string[] {
    const query = this.searchText.trim().toLowerCase();
    if (!query) return this.groupNames;

    return this.groupNames.filter(groupName =>
      groupName.toLowerCase().includes(query) ||
      (this.groupedForms.get(groupName.toLocaleLowerCase()) || []).some(form => {
        const label = `${form.clientFormName || form.formName || form.name || ''} ${form.formCode || ''}`.toLowerCase();
        return label.includes(query);
      })
    );
  }

  onGroupSelectionChange(form: any, value: string): void {
    form.isAddingNewGroup = value === this.addNewGroupOption;
    form.newGroupName = '';
  }

  async saveSelectedGroup(form: any): Promise<void> {
    if (form?.isAddingNewGroup || form?.selectedGroup === this.addNewGroupOption || form?.savingGroupChange) return;

    const recordId = form?.recordId ?? form?.id ?? form?.record_id;
    if (!recordId) {
      this.toastrNotificationService.showError('No form record ID is available to save the group.');
      return;
    }

    const groupName = String(form?.selectedGroup ?? '').trim().replace(/\s+/g, ' ');
    form.savingGroupChange = true;
    try {
      if (await this.updateFormCssColumn(String(recordId), 'group', groupName)) {
        form.selectedGroup = groupName;
        form.group = groupName;
        form.isAddingNewGroup = false;
        this.toastrNotificationService.showSuccess('Form group updated successfully.', 'Success');
        this.syncGroups();
      } else {
        form.selectedGroup = form.group ?? '';
      }
    } catch (error) {
      console.error('Failed to save form group change:', error);
      form.selectedGroup = form.group ?? '';
      this.toastrNotificationService.showError('Unable to update form group.');
    } finally {
      form.savingGroupChange = false;
      this.cdr.detectChanges();
    }
  }

  async saveFormSettingOnBlur(
    form: any,
    setting: 'clientFormName' | 'sortorder' | 'formActive' | 'formActiveForMobile' | 'formInformation' | 'formReportDescription' | 'formReportNote'
  ): Promise<void> {
    const recordId = form?.recordId ?? form?.id ?? form?.record_id;
    if (!recordId) return;

    const columns: Record<typeof setting, string> = {
      clientFormName: 'client_form_name',
      sortorder: 'sortorder',
      formActive: 'form_active',
      formActiveForMobile: 'form_active_for_mobile',
      formInformation: 'form_information',
      formReportDescription: 'form_report_description',
      formReportNote: 'form_report_note'
    };
    const columnName = columns[setting];
    const value = form[setting];
    const normalizedValue = setting === 'sortorder' ? String(value ?? '').trim() : value;

    if (setting === 'sortorder' && normalizedValue &&
        (!Number.isInteger(Number(normalizedValue)) || Number(normalizedValue) < 0)) {
      this.toastrNotificationService.showWarning('Sort order must be a whole number greater than or equal to zero.');
      return;
    }

    const saveKey = `${recordId}:${columnName}`;
    if (this.savingFormSettings.has(saveKey)) return;
    this.savingFormSettings.add(saveKey);

    try {
      await this.updateFormCssColumn(String(recordId), columnName, normalizedValue);
    } catch (error) {
      console.error(`Failed to save ${columnName} on focus loss:`, error);
      this.toastrNotificationService.showError(`Unable to save ${columnName}.`);
    } finally {
      this.savingFormSettings.delete(saveKey);
      this.cdr.detectChanges();
    }
  }

  async saveNewGroupName(form: any): Promise<void> {
    if (!form?.isAddingNewGroup || form.savingGroup) return;

    const groupName = String(form.newGroupName ?? '').trim().replace(/\s+/g, ' ');
    if (!groupName) {
      this.toastrNotificationService.showWarning('Enter a group name.');
      return;
    }

    const duplicate = this.groupNames.some(name => name.toLocaleLowerCase() === groupName.toLocaleLowerCase());
    if (duplicate) {
      this.toastrNotificationService.showError('A group with that name already exists. Select it from the list.', 'Error');
      return;
    }

    const recordId = form?.recordId ?? form?.id ?? form?.record_id;
    if (!recordId) {
      this.toastrNotificationService.showError('No form record ID is available to save the group.');
      return;
    }

    form.savingGroup = true;
    try {
      if (await this.updateFormCssColumn(String(recordId), 'group', groupName)) {
        this.toastrNotificationService.showSuccess('Group name saved.', 'Success');
        await this.loadForms();
      }
    } finally {
      form.savingGroup = false;
    }
  }

  toggleFormDetails(form: any): void {
    form.showDetails = !form.showDetails;
  }

  isGroupExpanded(groupName: string): boolean {
    return this.expandedGroups.has(this.groupKey(groupName));
  }

  toggleGroup(groupName: string): void {
    const key = this.groupKey(groupName);
    if (this.expandedGroups.has(key)) this.expandedGroups.delete(key);
    else this.expandedGroups.add(key);
  }

  setAllGroupsExpanded(expanded: boolean): void {
    this.expandedGroups = expanded
      ? new Set(this.groupNames.map(name => this.groupKey(name)))
      : new Set<string>();
  }

  refreshPortal(): void {
    window.location.reload();
  }

  startGroupRename(groupName: string): void {
    this.renamingGroupKey = this.groupKey(groupName);
    this.renamedGroupName = groupName;
  }

  isRenamingThisGroup(groupName: string): boolean {
    return this.renamingGroupKey === this.groupKey(groupName);
  }

  cancelGroupRename(): void {
    if (this.isRenamingGroup) return;
    this.renamingGroupKey = null;
    this.renamedGroupName = '';
  }

  async saveGroupRename(currentGroupName: string): Promise<void> {
    if (this.isRenamingGroup) return;

    const newGroupName = this.renamedGroupName.trim().replace(/\s+/g, ' ');
    if (!newGroupName) {
      this.toastrNotificationService.showWarning('Enter a group name.');
      return;
    }

    const currentKey = this.groupKey(currentGroupName);
    const newKey = this.groupKey(newGroupName);
    if (newKey === currentKey) {
      this.cancelGroupRename();
      return;
    }

    if (this.groupNames.some(name => this.groupKey(name) === newKey)) {
      this.toastrNotificationService.showInfo('A group with that name already exists.');
      return;
    }

    const forms = this.groupedForms.get(currentKey) || [];
    this.isRenamingGroup = true;
    let anyUpdated = false;
    try {
      for (const form of forms) {
        const recordId = form?.recordId ?? form?.id ?? form?.record_id;
        if (!recordId) {
          this.toastrNotificationService.showError('A form record ID is missing; the group was not fully renamed.');
          if (anyUpdated) await this.loadForms();
          return;
        }

        if (!(await this.updateFormCssColumn(String(recordId), 'group', newGroupName))) {
          if (anyUpdated) await this.loadForms();
          return;
        }
        anyUpdated = true;
      }

      this.toastrNotificationService.showSuccess('Group renamed successfully.', 'Success');
      this.renamingGroupKey = null;
      this.renamedGroupName = '';
      await this.loadForms();
    } catch (error) {
      console.error('Failed to rename dynamic form group:', error);
      this.toastrNotificationService.showError('Unable to rename group.');
      if (anyUpdated) await this.loadForms();
    } finally {
      this.isRenamingGroup = false;
    }
  }

  async saveGroupSettings(groupName: string): Promise<void> {
    const forms = this.groupedForms.get(groupName.toLocaleLowerCase()) || [];
    for (const form of forms) {
      if (!(await this.saveFormSettings(form))) return;
    }

    this.toastrNotificationService.showSuccess('Group form settings saved.', 'Success');
    await this.loadForms();
  }

  async saveFormSettings(form: any): Promise<boolean> {
    const recordId = form?.recordId ?? form?.id ?? form?.record_id;
    if (!recordId) {
      this.toastrNotificationService.showError('No form record id available to update settings.');
      return false;
    }

    const groupName = String(form?.isAddingNewGroup ? form?.newGroupName : form?.selectedGroup ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    if (form?.isAddingNewGroup && !groupName) {
      this.toastrNotificationService.showWarning('Enter a name for the new group.');
      return false;
    }

    const duplicate = this.groupNames.some(name => name.toLocaleLowerCase() === groupName.toLocaleLowerCase());
    if (form?.isAddingNewGroup && duplicate) {
      this.toastrNotificationService.showWarning('A group with that name already exists. Select it from the list.');
      return false;
    }

    const sortOrder = String(form?.sortorder ?? form?.sortOrder ?? '').trim();
    if (sortOrder && (!Number.isInteger(Number(sortOrder)) || Number(sortOrder) < 0)) {
      this.toastrNotificationService.showWarning('Sort order must be a whole number greater than or equal to zero.');
      return false;
    }

    const updates: [string, unknown][] = [
      ['client_form_name', form?.clientFormName],
      ['group', groupName],
      ['form_report_note', form?.formReportNote],
      ['form_information', form?.formInformation],
      ['form_report_description', form?.formReportDescription],
      ['form_icon', form?.formIcon],
      ['form_active', form?.formActive ? 'true' : 'false'],
      ['form_active_for_mobile', form?.formActiveForMobile ? 'true' : 'false'],
      ['sortorder', sortOrder]
    ];

    try {
      for (const [columnName, value] of updates) {
        const saved = await this.updateFormCssColumn(String(recordId), columnName, value);
        if (!saved) return false;
      }

      return true;
    } catch (error) {
      console.error('Failed to save dynamic form settings:', error);
      this.toastrNotificationService.showError('Unable to save form settings.');
      return false;
    }
  }

  private async updateFormCssColumn(recordId: string, columnName: string, value: unknown): Promise<boolean> {
    const payload = {
      TableName: 'FormCSS',
      Action: 'UPDATE',
      RecordId: recordId,
      JsonData: JSON.stringify({
        columnName,
        UpdatedData: value == null ? '' : String(value)
      })
    };

    const result = await this.commonDataUpdateService.updateApplicationFormFieldSetting(payload);
    const responseData = result?.apiData ?? result?.ApiData ?? result;
    const message = String(responseData ?? '').trim();
    if (/^success\b/i.test(message)) return true;
    if (/^\d+$/.test(message)) return Number(message) > 0;

    this.toastrNotificationService.showError(message || `Unable to update ${columnName}.`);
    return false;
  }

  async clearGroup(form: any): Promise<void> {
    form.selectedGroup = '';
    form.isAddingNewGroup = false;
    const recordId = form?.recordId ?? form?.id ?? form?.record_id;
    if (!recordId) return;
    if (await this.updateFormCssColumn(String(recordId), 'group', '')) await this.loadForms();
  }

  requestRemoveGroup(groupName: string): void {
    this.pendingRemoveGroup = groupName;
  }

  cancelRemoveGroup(): void {
    if (this.isRemovingGroup) return;
    this.pendingRemoveGroup = null;
  }

  async confirmRemoveGroup(): Promise<void> {
    const groupName = this.pendingRemoveGroup;
    if (!groupName || this.isRemovingGroup) return;

    this.isRemovingGroup = true;
    try {
      if (await this.removeGroup(groupName)) this.pendingRemoveGroup = null;
    } finally {
      this.isRemovingGroup = false;
    }
  }

  async removeGroup(groupName: string): Promise<boolean> {
    const forms = this.groupedForms.get(groupName.toLocaleLowerCase()) || [];
    for (const form of forms) {
      form.selectedGroup = '';
      form.isAddingNewGroup = false;
      const recordId = form?.recordId ?? form?.id ?? form?.record_id;
      if (!recordId || !(await this.updateFormCssColumn(String(recordId), 'group', ''))) return false;
    }

    await this.loadForms();
    return true;
  }
}
