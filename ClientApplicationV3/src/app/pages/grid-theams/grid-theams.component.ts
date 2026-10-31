import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { getFormsForGroup, getVisibleFormGroupNames, groupDynamicForms } from '../../utils/form-grouping.util';

const GRID_STYLE_KEYS = ['tableStyle', 'tableHeader', 'rowHover', 'tableData'] as const;
type GridStyleKey = typeof GRID_STYLE_KEYS[number];
type GridStyles = Record<GridStyleKey, string>;

const DEFAULT_GRID_STYLES: GridStyles = {
  tableStyle: 'min-w-full border-separate border-spacing-0',
  tableHeader: 'bg-cyan-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
  rowHover: 'transition-colors hover:bg-cyan-50',
  tableData: 'border-b border-cyan-100 px-4 py-3 text-sm text-slate-700'
};

interface GridTheme {
  name: string;
  accent: string;
  styles: GridStyles;
}

@Component({
  selector: 'app-grid-theams',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="min-h-full bg-slate-50 p-4 md:p-2">
      <div class="mx-auto max-w-9xl space-y-2">
        <section *ngIf="!selectedForm && !isLoadingForms"
          class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <h2 class="shrink-0 text-sm font-semibold text-slate-800">Choose a form</h2>
            <input type="search" [(ngModel)]="formSearchTerm" placeholder="Search forms..."
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 lg:ml-2 lg:max-w-sm">
            <span class="shrink-0 text-xs text-slate-500 lg:ml-auto">{{ filteredForms.length }} forms · {{ filteredGroupNames.length }} groups</span>
            <div class="flex shrink-0 gap-2">
              <button type="button" (click)="setAllGroupsExpanded(true)"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                Expand all
              </button>
              <button type="button" (click)="setAllGroupsExpanded(false)"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                Collapse all
              </button>
            </div>
          </div>
          <div *ngIf="filteredGroupNames.length" class="max-h-[34rem] space-y-3 overflow-y-auto">
            <section *ngFor="let groupName of filteredGroupNames" class="overflow-hidden rounded-lg border border-slate-200">
              <button type="button" (click)="toggleGroup(groupName)"
                [attr.aria-expanded]="isGroupExpanded(groupName)"
                class="flex w-full items-center justify-between gap-3 bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100">
                <span class="flex min-w-0 items-center gap-2">
                  <svg class="h-4 w-4 shrink-0 text-slate-500 transition-transform"
                    [class.-rotate-90]="!isGroupExpanded(groupName)" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.09 1.032l-4.25 4.5a.75.75 0 01-1.09 0l-4.25-4.5a.75.75 0 01.02-1.052z" clip-rule="evenodd" />
                  </svg>
                  <span class="truncate text-sm font-semibold text-slate-800">{{ groupName }}</span>
                </span>
                <span class="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">
                  {{ getFormsForGroup(groupName).length }} forms
                </span>
              </button>
              <div *ngIf="isGroupExpanded(groupName)" class="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <button *ngFor="let form of getFormsForGroup(groupName)" type="button" (click)="selectForm(form)"
                  [disabled]="isLoadingDesign"
                  class="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
                    {{ getFormInitials(form) }}
                  </span>
                  <span class="block min-w-0 truncate text-sm font-medium text-slate-800">
                    {{ form.clientFormName || form.formCode }}
                  </span>
                </button>
              </div>
            </section>
          </div>
          <p *ngIf="filteredForms.length === 0" class="py-8 text-center text-sm text-slate-500">
            No forms match your search.
          </p>
        </section>

        <div *ngIf="selectedForm && !isLoadingDesign" class="flex flex-col gap-4">
          <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-semibold text-slate-900">Grid themes</h2>
                <p class="mt-1 text-xs text-slate-500">Choose a theme for this form's records grid.</p>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" (click)="clearSelectedForm()"
                  class="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Change form
                </button>
                <button type="button" (click)="saveStyles()" [disabled]="isSaving || !hasStyleChanges"
                  class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {{ isSaving ? 'Saving...' : 'Save grid theme' }}
                </button>
              </div>
            </div>

            <div class="flex gap-3 overflow-x-auto pb-2">
              <button *ngFor="let theme of themes" type="button" (click)="applyTheme(theme)"
                [attr.aria-pressed]="isThemeActive(theme)"
                class="group w-56 shrink-0 overflow-hidden rounded-xl border p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                [class.border-indigo-500]="isThemeActive(theme)" [class.border-slate-200]="!isThemeActive(theme)"
                [class.ring-2]="isThemeActive(theme)" [class.ring-indigo-100]="isThemeActive(theme)">
                <table class="mb-2 w-full border-collapse text-[8px]" [ngClass]="theme.styles.tableStyle">
                  <thead>
                    <tr><th [ngClass]="theme.styles.tableHeader">Name</th><th [ngClass]="theme.styles.tableHeader">Status</th></tr>
                  </thead>
                  <tbody>
                    <tr [ngClass]="theme.styles.rowHover">
                      <td [ngClass]="theme.styles.tableData">Sample</td><td [ngClass]="theme.styles.tableData">Open</td>
                    </tr>
                    <tr [ngClass]="theme.styles.rowHover">
                      <td [ngClass]="theme.styles.tableData">Record</td><td [ngClass]="theme.styles.tableData">Done</td>
                    </tr>
                  </tbody>
                </table>
                <span class="flex items-center justify-between gap-2">
                  <span class="truncate text-xs font-semibold text-slate-700">{{ theme.name }}</span>
                  <span class="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" [ngClass]="theme.accent"></span>
                </span>
              </button>
            </div>

          </section>

          <section class="min-w-0 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
           <div class="relative mb-3 flex items-center justify-between gap-3">

              <!-- Left: Title -->
              <h2 class="text-base font-semibold text-slate-900">
                Live grid preview of
              </h2>
            
              <!-- Center: Form Name -->
              <span
                class="absolute left-1/2 -translate-x-1/2 truncate px-2 text-center text-base font-bold text-indigo-700"
                [title]="selectedForm.clientFormName || selectedForm.formCode">
                {{ selectedForm.clientFormName || selectedForm.formCode }}
              </span>
            
              <!-- Right: Live Badge -->
              <div class="flex shrink-0 items-center gap-3">
                <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                  Live
                </span>
              </div>
            
            </div>
            <div class="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-6">
              <div class="overflow-x-auto overflow-hidden rounded-lg bg-white">
                <table class="min-w-full whitespace-nowrap text-left text-sm" [ngClass]="styles.tableStyle">
                  <thead>
                    <tr>
                      <th *ngFor="let header of previewHeaders" [ngClass]="styles.tableHeader">{{ header }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let row of previewRows" [ngClass]="styles.rowHover">
                      <td *ngFor="let cell of row" [ngClass]="styles.tableData">{{ cell }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>

        <div *ngIf="isLoadingForms" class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading forms...
        </div>
        <div *ngIf="isLoadingDesign" class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading selected form and its grid styles...
        </div>
      </div>
    </main>
  `
})
export class GridTheamsComponent implements OnInit {
  forms: any[] = [];
  selectedForm: any = null;
  formSearchTerm = '';
  groupNames: string[] = [];
  formsByGroup = new Map<string, any[]>();
  private expandedGroups = new Set<string>();
  isLoadingForms = false;
  isLoadingDesign = false;
  isSaving = false;
  styles: GridStyles = { ...DEFAULT_GRID_STYLES };
  private savedStyles: GridStyles = { ...DEFAULT_GRID_STYLES };

  readonly previewHeaders = ['Name', 'Status', 'Created date', 'Owner'];
  readonly previewRows = [
    ['Sample record', 'Open', '2026-10-24', 'Alex Morgan'],
    ['Inspection item', 'In progress', '2026-10-23', 'Jamie Lee'],
    ['Service request', 'Complete', '2026-10-22', 'Taylor Smith']
  ];

  readonly themes: GridTheme[] = [
    {
      name: 'Ocean',
      accent: 'bg-cyan-600',
      styles: DEFAULT_GRID_STYLES
    },
    {
      name: 'Indigo',
      accent: 'bg-indigo-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-indigo-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-indigo-50',
        tableData: 'border-b border-indigo-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Forest',
      accent: 'bg-emerald-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-emerald-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-emerald-50',
        tableData: 'border-b border-emerald-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Rose',
      accent: 'bg-rose-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-rose-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-rose-50',
        tableData: 'border-b border-rose-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Midnight',
      accent: 'bg-slate-800',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-slate-950 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-100',
        rowHover: 'transition-colors hover:bg-slate-800',
        tableData: 'border-b border-slate-700 px-4 py-3 text-sm text-slate-200'
      }
    },
    {
      name: 'Violet',
      accent: 'bg-violet-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-violet-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-violet-50',
        tableData: 'border-b border-violet-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Sunset',
      accent: 'bg-orange-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-orange-600 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-orange-50',
        tableData: 'border-b border-orange-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Graphite',
      accent: 'bg-neutral-700',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-neutral-800 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-neutral-100',
        tableData: 'border-b border-neutral-200 px-4 py-3 text-sm text-neutral-700'
      }
    },
    {
      name: 'Teal',
      accent: 'bg-teal-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-teal-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-teal-50',
        tableData: 'border-b border-teal-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Golden',
      accent: 'bg-amber-500',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-amber-400 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-950',
        rowHover: 'transition-colors hover:bg-amber-50',
        tableData: 'border-b border-amber-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Sky',
      accent: 'bg-sky-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-sky-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-sky-50',
        tableData: 'border-b border-sky-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Berry',
      accent: 'bg-fuchsia-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'bg-fuchsia-700 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-fuchsia-50',
        tableData: 'border-b border-fuchsia-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Lime',
      accent: 'bg-lime-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0',
        tableHeader: 'bg-lime-600 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-white',
        rowHover: 'transition-colors hover:bg-lime-50',
        tableData: 'border-b border-lime-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Clean',
      accent: 'bg-white ring-1 ring-slate-300',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'border-b border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-700',
        rowHover: 'transition-colors hover:bg-slate-50',
        tableData: 'border-b border-slate-100 px-4 py-3 text-sm text-slate-700'
      }
    },
    {
      name: 'Arctic',
      accent: 'bg-gradient-to-br from-sky-400 to-cyan-600',
      styles: {
        tableStyle: 'min-w-full border-separate border-spacing-0 rounded-lg',
        tableHeader: 'border-b border-slate-200 bg-gradient-to-r from-sky-600 to-cyan-600 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-black',
        rowHover: 'transition-colors hover:bg-cyan-50',
        tableData: 'border-b border-cyan-100 px-4 py-3 text-sm text-slate-700'
      }
    }
  ];

  constructor(
    private readonly formCssService: FormCSSService,
    private readonly commonDataUpdateService: CommonDataUpdateService,
    private readonly pageTitleService: PageTitleService,
    private readonly notificationService: ToastrNotificationService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Grid Themes');
    this.isLoadingForms = true;
    try {
      this.forms = await this.formCssService.GetAllFormList();
      const groups = groupDynamicForms(this.forms);
      this.groupNames = groups.names;
      this.formsByGroup = groups.formsByGroup;
      this.setAllGroupsExpanded(true);
    } catch (error) {
      console.error('Unable to load forms for grid themes:', error);
      this.notificationService.showError('Unable to load forms. Please refresh and try again.');
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  get filteredForms(): any[] {
    return this.filteredGroupNames.flatMap(groupName => this.getFormsForGroup(groupName));
  }

  get filteredGroupNames(): string[] {
    return getVisibleFormGroupNames(this.groupNames, this.formsByGroup, this.formSearchTerm);
  }

  getFormsForGroup(groupName: string): any[] {
    return getFormsForGroup(groupName, this.formsByGroup, this.formSearchTerm);
  }

  private groupKey(groupName: string): string {
    return groupName.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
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

  get hasStyleChanges(): boolean {
    return GRID_STYLE_KEYS.some(key => this.styles[key] !== this.savedStyles[key]);
  }

  getFormInitials(form: any): string {
    const name = String(form?.clientFormName || form?.formCode || '').trim();
    return name.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || 'F';
  }

  selectForm(form: any): void {
    void this.loadSelectedForm(String(form?.formCode ?? ''));
  }

  clearSelectedForm(): void {
    this.selectedForm = null;
    this.formSearchTerm = '';
  }

  applyTheme(theme: GridTheme): void {
    this.styles = { ...theme.styles };
  }

  isThemeActive(theme: GridTheme): boolean {
    return GRID_STYLE_KEYS.every(key => this.styles[key] === theme.styles[key]);
  }

  private async loadSelectedForm(formCode: string): Promise<void> {
    this.selectedForm = this.forms.find((form: any) => String(form?.formCode) === formCode) ?? null;
    if (!this.selectedForm) return;

    this.isLoadingDesign = true;
    try {
      const response = await this.formCssService.GetFormCSSControlAndLabelSettingsList(formCode);
      const row = Array.isArray(response) ? response[0] : response;
      const loadedStyles = { ...DEFAULT_GRID_STYLES };
      GRID_STYLE_KEYS.forEach(key => {
        const value = row?.[key];
        if (typeof value === 'string' && value.trim()) loadedStyles[key] = value;
      });
      this.styles = { ...loadedStyles };
      this.savedStyles = { ...loadedStyles };
      this.selectedForm = { ...this.selectedForm, ...row };
    } catch (error) {
      console.error('Unable to load grid theme settings:', error);
      this.notificationService.showError('Unable to load this form or its grid theme settings.');
      this.selectedForm = null;
    } finally {
      this.isLoadingDesign = false;
      this.cdr.detectChanges();
    }
  }

  async saveStyles(): Promise<void> {
    if (!this.selectedForm || this.isSaving || !this.hasStyleChanges) return;

    const recordId = String(this.selectedForm.recordId ?? this.selectedForm.recordID ?? this.selectedForm.record_id ?? '').trim();
    if (!recordId) {
      this.notificationService.showError('The selected form has no record ID; grid styles cannot be saved.');
      return;
    }

    this.isSaving = true;
    let savedCount = 0;
    let currentKey: GridStyleKey | null = null;
    try {
      for (const key of GRID_STYLE_KEYS.filter(styleKey => this.styles[styleKey] !== this.savedStyles[styleKey])) {
        currentKey = key;
        const result = await this.commonDataUpdateService.updateApplicationFormFieldSetting({
          TableName: 'FormCSS',
          Action: 'UPDATE',
          RecordId: recordId,
          JsonData: JSON.stringify({ columnName: key, UpdatedData: this.styles[key] })
        });
        const message = String(result?.apiData ?? result?.ApiData ?? result ?? '').trim();
        if (!/^success\b/i.test(message)) throw new Error(message || `The server did not confirm saving ${key}.`);
        this.savedStyles[key] = this.styles[key];
        savedCount++;
      }
      this.notificationService.showSuccess('Grid theme saved successfully.');
    } catch (error) {
      console.error('Unable to save grid theme:', error);
      const errorMessage = this.getErrorMessage(error);
      this.notificationService.showError(
        `${currentKey ? `Unable to save ${currentKey}: ` : ''}${errorMessage}` +
        (savedCount ? ` ${savedCount} grid style setting(s) were saved before the error.` : '')
      );
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'string' && error.trim()) return error;
    if (error && typeof error === 'object') {
      const detail = error as { message?: unknown; error?: unknown; statusText?: unknown };
      if (typeof detail.error === 'string' && detail.error.trim()) return detail.error;
      if (detail.error && typeof detail.error === 'object') {
        const body = detail.error as { message?: unknown; detail?: unknown; title?: unknown; apiData?: unknown };
        const message = body.message ?? body.detail ?? body.title ?? body.apiData;
        if (typeof message === 'string' && message.trim()) return message;
      }
      if (typeof detail.message === 'string' && detail.message.trim()) return detail.message;
      if (typeof detail.statusText === 'string' && detail.statusText.trim()) return detail.statusText;
    }
    return 'The server returned an unexpected response while saving the grid theme.';
  }
}
