import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { getFormsForGroup, getVisibleFormGroupNames, groupDynamicForms } from '../../utils/form-grouping.util';

const REPORT_STYLE_KEYS = [
  'reportPageOrientation',
  'reportHeaderBackground',
  'reportOrganizationNameColor',
  'reportHeaderTextColor',
  'reportHeaderContactColor',
  'reportTitleColor',
  'reportTitleBackground',
  'reportContentBackground',
  'reportTableHeaderBackground',
  'reportTableHeaderTextColor',
  'reportBorderColor',
  'reportBodyTextColor',
  'reportFooterBackground',
  'reportFooterTextColor'
] as const;

type ReportStyleKey = typeof REPORT_STYLE_KEYS[number];
type ReportStyles = Record<ReportStyleKey, string>;
type ReportColorKey = Exclude<ReportStyleKey, 'reportPageOrientation'>;

interface ReportStyleGroup {
  title: string;
  description: string;
  fields: { key: ReportColorKey; label: string }[];
}

const DEFAULT_REPORT_STYLES: ReportStyles = {
  reportPageOrientation: 'Portrait',
  reportHeaderBackground: '#BDBDBD',
  reportOrganizationNameColor: '#E53935',
  reportHeaderTextColor: '#1976D2',
  reportHeaderContactColor: '#212121',
  reportTitleColor: '#2196F3',
  reportTitleBackground: '#BDBDBD',
  reportContentBackground: '#EEEEEE',
  reportTableHeaderBackground: '#EEEEEE',
  reportTableHeaderTextColor: '#000000',
  reportBorderColor: '#E0E0E0',
  reportBodyTextColor: '#000000',
  reportFooterBackground: '#BDBDBD',
  reportFooterTextColor: '#B71C1C'
};

interface ReportTheme {
  name: string;
  accent: string;
  styles: ReportStyles;
}

@Component({
  selector: 'app-report-theams',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="min-h-full bg-slate-50 p-4 md:p-2">
      <div class="mx-auto max-w-9xl space-y-3">
        <section *ngIf="!selectedForm && !isLoadingForms"
          class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <h2 class="shrink-0 text-sm font-semibold text-slate-800">Choose a form</h2>
            <input type="search" [(ngModel)]="formSearchTerm" placeholder="Search forms..."
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 lg:ml-2 lg:max-w-sm">
            <span class="shrink-0 text-xs text-slate-500 lg:ml-auto">{{ filteredForms.length }} forms · {{ filteredGroupNames.length }} groups</span>
            <div class="flex shrink-0 gap-2">
              <button type="button" (click)="setAllGroupsExpanded(true)"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">Expand all</button>
              <button type="button" (click)="setAllGroupsExpanded(false)"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">Collapse all</button>
            </div>
          </div>
          <div *ngIf="filteredGroupNames.length" class="max-h-[34rem] space-y-3 overflow-y-auto">
            <section *ngFor="let groupName of filteredGroupNames" class="overflow-hidden rounded-lg border border-slate-200">
              <button type="button" (click)="toggleGroup(groupName)" [attr.aria-expanded]="isGroupExpanded(groupName)"
                class="flex w-full items-center justify-between gap-3 bg-slate-50 px-3 py-2.5 text-left hover:bg-slate-100">
                <span class="truncate text-sm font-semibold text-slate-800">{{ groupName }}</span>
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
                  <span class="truncate text-sm font-medium text-slate-800">{{ form.clientFormName || form.formCode }}</span>
                </button>
              </div>
            </section>
          </div>
          <p *ngIf="filteredForms.length === 0" class="py-8 text-center text-sm text-slate-500">No forms match your search.</p>
        </section>

        <div *ngIf="selectedForm && !isLoadingDesign" class="grid items-start gap-3 xl:grid-cols-2">
          <section class="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-semibold text-slate-900">Report style</h2>
                <p class="mt-1 text-xs text-slate-500">Configure the generated PDF report for {{ selectedForm.clientFormName || selectedForm.formCode }}.</p>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" (click)="clearSelectedForm()"
                  class="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Change form</button>
                <button type="button" (click)="saveStyles()" [disabled]="isSaving || !hasStyleChanges"
                  class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {{ isSaving ? 'Saving...' : 'Save report style' }}
                </button>
              </div>
            </div>

            <div>
              <div class="mb-2 flex items-center justify-between gap-2">
                <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Report templates</h3>
                <span class="text-xs text-slate-400">{{ reportTemplates.length }} templates</span>
              </div>
              <div class="flex gap-3 overflow-x-auto pb-2">
                <button *ngFor="let theme of reportTemplates" type="button" (click)="applyTheme(theme)"
                  [attr.aria-pressed]="isThemeActive(theme)"
                  class="group w-40 shrink-0 overflow-hidden rounded-xl border p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:w-44"
                  [class.border-indigo-500]="isThemeActive(theme)" [class.border-slate-200]="!isThemeActive(theme)"
                  [class.ring-2]="isThemeActive(theme)" [class.ring-indigo-100]="isThemeActive(theme)">
                  <div class="mb-2 flex w-full flex-col overflow-hidden border text-[7px] shadow-inner"
                    [style.border-color]="theme.styles.reportBorderColor"
                    [style.aspect-ratio]="theme.styles.reportPageOrientation === 'Landscape' ? '11 / 8.5' : '8.5 / 11'">
                    <div class="shrink-0 px-2 py-1.5" [style.background-color]="theme.styles.reportHeaderBackground">
                      <div class="truncate font-bold" [style.color]="theme.styles.reportOrganizationNameColor">Organization Name</div>
                      <div class="mt-0.5 truncate" [style.color]="theme.styles.reportHeaderTextColor">Office address</div>
                      <div class="truncate" [style.color]="theme.styles.reportHeaderContactColor">Contact information</div>
                    </div>
                    <div class="min-h-0 flex-1 space-y-1 overflow-hidden px-2 py-1.5" [style.background-color]="theme.styles.reportContentBackground">
                      <div class="truncate px-1 py-0.5 text-center font-bold"
                        [style.background-color]="theme.styles.reportTitleBackground"
                        [style.color]="theme.styles.reportTitleColor">Project Details</div>
                      <div class="flex gap-1">
                        <span class="h-2 flex-1" [style.background-color]="theme.styles.reportTableHeaderBackground"></span>
                        <span class="h-2 flex-1" [style.background-color]="theme.styles.reportTableHeaderBackground"></span>
                      </div>
                      <div class="h-1" [style.background-color]="theme.styles.reportBorderColor"></div>
                      <div class="h-1 w-3/4" [style.background-color]="theme.styles.reportBodyTextColor"></div>
                      <div class="h-1 w-1/2" [style.background-color]="theme.styles.reportBodyTextColor"></div>
                    </div>
                    <div class="shrink-0 truncate px-2 py-1" [style.background-color]="theme.styles.reportFooterBackground"
                      [style.color]="theme.styles.reportFooterTextColor">System-generated report · Page 1</div>
                  </div>
                  <span class="flex items-center justify-between gap-2">
                    <span class="truncate text-xs font-semibold text-slate-700">{{ theme.name }}</span>
                    <span class="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" [ngClass]="theme.accent"></span>
                  </span>
                </button>
              </div>
            </div>

            <section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div class="border-b border-slate-100 bg-slate-50 px-3 py-2.5">
                <h3 class="text-sm font-semibold text-slate-800">Page Orientation</h3>
                <p class="mt-0.5 text-xs text-slate-500">Choose portrait or landscape page layout.</p>
              </div>
              <div class="p-3">
                <label class="flex max-w-sm items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200">
                  <span>Page orientation</span>
                  <select [(ngModel)]="styles.reportPageOrientation"
                    class="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100">
                    <option value="Portrait">Portrait</option>
                    <option value="Landscape">Landscape</option>
                  </select>
                </label>
              </div>
            </section>

            <div class="space-y-3">
              <section *ngFor="let group of styleGroups"
                class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div class="border-b border-slate-100 bg-slate-50 px-3 py-2.5">
                  <h3 class="text-sm font-semibold text-slate-800">{{ group.title }}</h3>
                  <p class="mt-0.5 text-xs text-slate-500">{{ group.description }}</p>
                </div>
                <div class="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                  <label *ngFor="let field of group.fields"
                    class="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200">
                    <span class="min-w-0 truncate">{{ field.label }}</span>
                    <span class="flex shrink-0 items-center gap-2">
                      <span class="font-mono text-[10px] uppercase text-slate-400">{{ styles[field.key] }}</span>
                      <input type="color" [attr.aria-label]="field.label" [(ngModel)]="styles[field.key]"
                        class="h-8 w-9 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5">
                    </span>
                  </label>
                </div>
              </section>
            </div>
          </section>

          <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        
            <div class="mb-4 text-center">
              <h3 class="text-lg font-bold text-slate-800">
                PDF Preview Of
                <span class="text-blue-600">
                  {{ selectedForm.clientFormName || selectedForm.formCode }}
                </span> Form
              </h3>

              <p class="mt-1 text-sm text-slate-500">
                Preview of the generated report page layout and selected colors.
              </p>
            </div>


            <div class="mx-auto flex w-full max-w-2xl flex-col border border-slate-300 bg-white p-[2%] shadow-sm"
              [style.aspect-ratio]="styles.reportPageOrientation === 'Landscape' ? '11 / 8.5' : '8.5 / 11'">
              <div class="flex min-h-0 flex-1 flex-col">
                <div class="flex shrink-0 items-center gap-3 px-[2%] py-2"
                  [style.background-color]="styles.reportHeaderBackground">
                  <div class="min-w-0 flex-1">
                    <div class="truncate text-sm font-bold sm:text-base"
                      [style.color]="styles.reportOrganizationNameColor">Organization Name</div>
                    <div class="mt-1 truncate text-[9px] sm:text-[10px]"
                      [style.color]="styles.reportHeaderTextColor">Office address</div>
                    <div class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[8px] font-semibold sm:text-[9px]"
                      [style.color]="styles.reportHeaderContactColor">
                      <span>Contact No: +1 555 0100</span>
                      <span>support@example.com</span>
                    </div>
                  </div>
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center border border-current/20 text-[7px] font-bold"
                    [style.color]="styles.reportHeaderTextColor">LOGO</div>
                </div>
                <div class="mt-1 block w-full px-2 py-1 text-center text-xs font-bold sm:text-sm"
                      [style.background-color]="styles.reportTitleBackground"
                      [style.color]="styles.reportTitleColor">
                      Project {{ selectedForm.clientFormName || selectedForm.formCode }} Details
                    </div>
                <div class="relative min-h-0 flex-1 overflow-hidden py-1"
                  [style.background-color]="styles.reportContentBackground">               
                    
                    <table class="w-full border-collapse text-left text-[8px] sm:text-[10px]"
                      [style.color]="styles.reportBodyTextColor">
                      <thead>
                        <tr>
                          <th class="w-[12%] border-b px-1 py-1.5 font-semibold sm:px-2"
                            [style.background-color]="styles.reportTableHeaderBackground"
                            [style.color]="styles.reportTableHeaderTextColor"
                            [style.border-color]="styles.reportBorderColor">Sr No.</th>
                          <th class="w-[27%] border-b px-1 py-1.5 font-semibold sm:px-2"
                            [style.background-color]="styles.reportTableHeaderBackground"
                            [style.color]="styles.reportTableHeaderTextColor"
                            [style.border-color]="styles.reportBorderColor">Headers</th>
                          <th class="border-b px-1 py-1.5 font-semibold sm:px-2"
                            [style.background-color]="styles.reportTableHeaderBackground"
                            [style.color]="styles.reportTableHeaderTextColor"
                            [style.border-color]="styles.reportBorderColor">Data</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr *ngFor="let row of previewRows">
                          <td class="border-b px-1 py-1.5 sm:px-2"
                            [style.border-color]="styles.reportBorderColor">{{ row[0] }}</td>
                          <td class="border-b px-1 py-1.5 sm:px-2"
                            [style.border-color]="styles.reportBorderColor">{{ row[1] }}</td>
                          <td class="border-b px-1 py-1.5 sm:px-2"
                            [style.border-color]="styles.reportBorderColor">{{ row[2] }}</td>
                        </tr>
                      </tbody>
                    </table>
                  
                </div>

                <div class="flex shrink-0 items-center justify-between gap-3 px-[2%] py-2 text-[8px] font-semibold sm:text-[9px]"
                  [style.background-color]="styles.reportFooterBackground"
                  [style.color]="styles.reportFooterTextColor">
                  <span class="min-w-0 truncate">Note: This is a system-generated report.</span>
                  <span class="shrink-0 text-right">Page 1 of 1</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div *ngIf="isLoadingForms" class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading forms...
        </div>
        <div *ngIf="isLoadingDesign" class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading selected form and its report style...
        </div>
      </div>
    </main>
  `
})
export class ReportTheamsComponent implements OnInit {
  forms: any[] = [];
  selectedForm: any = null;
  formSearchTerm = '';
  groupNames: string[] = [];
  formsByGroup = new Map<string, any[]>();
  private expandedGroups = new Set<string>();
  isLoadingForms = false;
  isLoadingDesign = false;
  isSaving = false;
  styles: ReportStyles = { ...DEFAULT_REPORT_STYLES };
  private savedStyles: ReportStyles = { ...DEFAULT_REPORT_STYLES };

  readonly styleGroups: ReportStyleGroup[] = [
    {
      title: 'Header',
      description: 'Organization identity, address, and contact colors.',
      fields: [
        { key: 'reportHeaderBackground', label: 'Header background' },
        { key: 'reportOrganizationNameColor', label: 'Organization name' },
        { key: 'reportHeaderTextColor', label: 'Address text' },
        { key: 'reportHeaderContactColor', label: 'Contact details' }
      ]
    },
    {
      title: 'Data',
      description: 'Page layout, report title, table, and content colors.',
      fields: [
        { key: 'reportTitleColor', label: 'Report title text' },
        { key: 'reportTitleBackground', label: 'Report title background' },
        { key: 'reportContentBackground', label: 'Content background' },
        { key: 'reportTableHeaderBackground', label: 'Table header background' },
        { key: 'reportTableHeaderTextColor', label: 'Table header text' },
        { key: 'reportBorderColor', label: 'Table borders' },
        { key: 'reportBodyTextColor', label: 'Body text' }
      ]
    },
    {
      title: 'Footer',
      description: 'Report note and page number colors.',
      fields: [
        { key: 'reportFooterBackground', label: 'Footer background' },
        { key: 'reportFooterTextColor', label: 'Footer text' }
      ]
    }
  ];

  readonly previewRows = [
    ['1', 'Project name', 'Sample record'],
    ['2', 'Status', 'In progress'],
    ['3', 'Created date', '2026-10-24']
  ];

  readonly themes: ReportTheme[] = [
    { name: 'Ocean', accent: 'bg-cyan-600', styles: { ...DEFAULT_REPORT_STYLES } },
    {
      name: 'Indigo',
      accent: 'bg-indigo-600',
      styles: {
        reportPageOrientation: 'Portrait',
        reportHeaderBackground: '#312E81',
        reportOrganizationNameColor: '#FCA5A5',
        reportHeaderTextColor: '#FFFFFF',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#4338CA',
        reportTitleBackground: '#C7D2FE',
        reportContentBackground: '#EEF2FF',
        reportTableHeaderBackground: '#4338CA',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#C7D2FE',
        reportBodyTextColor: '#312E81',
        reportFooterBackground: '#312E81',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Forest',
      accent: 'bg-emerald-600',
      styles: {
        reportPageOrientation: 'Portrait',
        reportHeaderBackground: '#064E3B',
        reportOrganizationNameColor: '#A7F3D0',
        reportHeaderTextColor: '#FFFFFF',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#047857',
        reportTitleBackground: '#A7F3D0',
        reportContentBackground: '#ECFDF5',
        reportTableHeaderBackground: '#047857',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#A7F3D0',
        reportBodyTextColor: '#064E3B',
        reportFooterBackground: '#064E3B',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Slate',
      accent: 'bg-slate-600',
      styles: {
        reportPageOrientation: 'Landscape',
        reportHeaderBackground: '#1E293B',
        reportOrganizationNameColor: '#FCA5A5',
        reportHeaderTextColor: '#FFFFFF',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#334155',
        reportTitleBackground: '#E2E8F0',
        reportContentBackground: '#F8FAFC',
        reportTableHeaderBackground: '#475569',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#CBD5E1',
        reportBodyTextColor: '#334155',
        reportFooterBackground: '#1E293B',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Rose',
      accent: 'bg-rose-600',
      styles: {
        reportPageOrientation: 'Portrait',
        reportHeaderBackground: '#881337',
        reportOrganizationNameColor: '#FDA4AF',
        reportHeaderTextColor: '#FFE4E6',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#9F1239',
        reportTitleBackground: '#FECDD3',
        reportContentBackground: '#FFF1F2',
        reportTableHeaderBackground: '#BE123C',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#FECDD3',
        reportBodyTextColor: '#4C0519',
        reportFooterBackground: '#881337',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Amber',
      accent: 'bg-amber-500',
      styles: {
        reportPageOrientation: 'Portrait',
        reportHeaderBackground: '#78350F',
        reportOrganizationNameColor: '#FDE68A',
        reportHeaderTextColor: '#FEF3C7',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#92400E',
        reportTitleBackground: '#FDE68A',
        reportContentBackground: '#FFFBEB',
        reportTableHeaderBackground: '#B45309',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#FCD34D',
        reportBodyTextColor: '#451A03',
        reportFooterBackground: '#78350F',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Teal',
      accent: 'bg-teal-600',
      styles: {
        reportPageOrientation: 'Landscape',
        reportHeaderBackground: '#134E4A',
        reportOrganizationNameColor: '#99F6E4',
        reportHeaderTextColor: '#CCFBF1',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#0F766E',
        reportTitleBackground: '#99F6E4',
        reportContentBackground: '#F0FDFA',
        reportTableHeaderBackground: '#0F766E',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#99F6E4',
        reportBodyTextColor: '#134E4A',
        reportFooterBackground: '#134E4A',
        reportFooterTextColor: '#FFFFFF'
      }
    },
    {
      name: 'Classic Blue',
      accent: 'bg-blue-600',
      styles: {
        reportPageOrientation: 'Portrait',
        reportHeaderBackground: '#1E3A8A',
        reportOrganizationNameColor: '#BFDBFE',
        reportHeaderTextColor: '#DBEAFE',
        reportHeaderContactColor: '#FFFFFF',
        reportTitleColor: '#1D4ED8',
        reportTitleBackground: '#DBEAFE',
        reportContentBackground: '#FFFFFF',
        reportTableHeaderBackground: '#1E40AF',
        reportTableHeaderTextColor: '#FFFFFF',
        reportBorderColor: '#BFDBFE',
        reportBodyTextColor: '#1E3A8A',
        reportFooterBackground: '#1E3A8A',
        reportFooterTextColor: '#FFFFFF'
      }
    }
  ];

  get reportTemplates(): ReportTheme[] {
    const savedTheme = this.savedStyleTheme;
    return savedTheme ? [...this.themes, savedTheme] : [...this.themes];
  }

  private get savedStyleTheme(): ReportTheme | null {
    const matchesTheme = this.themes.some(theme => this.isSameStyles(theme.styles, this.savedStyles));
    if (matchesTheme) return null;
    return {
      name: 'Saved Style',
      accent: 'bg-slate-600',
      styles: { ...this.savedStyles }
    };
  }

  private isSameStyles(left: ReportStyles, right: ReportStyles): boolean {
    return REPORT_STYLE_KEYS.every(key => left[key] === right[key]);
  }

  constructor(
    private readonly formCssService: FormCSSService,
    private readonly commonDataUpdateService: CommonDataUpdateService,
    private readonly pageTitleService: PageTitleService,
    private readonly notificationService: ToastrNotificationService,
    private readonly cdr: ChangeDetectorRef
  ) { }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Report Style');
    this.isLoadingForms = true;
    try {
      this.forms = await this.formCssService.GetAllFormList();
      const groups = groupDynamicForms(this.forms);
      this.groupNames = groups.names;
      this.formsByGroup = groups.formsByGroup;
      this.setAllGroupsExpanded(true);
    } catch (error) {
      console.error('Unable to load forms for report styles:', error);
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
    return REPORT_STYLE_KEYS.some(key => this.styles[key] !== this.savedStyles[key]);
  }

  getFormInitials(form: any): string {
    const title = String(form?.clientFormName || form?.formCode || '').trim();
    return title.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || 'F';
  }

  selectForm(form: any): void {
    void this.loadSelectedForm(String(form?.formCode ?? ''));
  }

  clearSelectedForm(): void {
    this.selectedForm = null;
    this.formSearchTerm = '';
  }

  applyTheme(theme: ReportTheme): void {
    this.styles = { ...theme.styles };
  }

  isThemeActive(theme: ReportTheme): boolean {
    return REPORT_STYLE_KEYS.every(key => this.styles[key] === theme.styles[key]);
  }

  private async loadSelectedForm(formCode: string): Promise<void> {
    this.selectedForm = this.forms.find((form: any) => String(form?.formCode) === formCode) ?? null;
    if (!this.selectedForm) return;

    this.isLoadingDesign = true;
    try {
      const response = await this.formCssService.GetFormCSSControlAndLabelSettingsList(formCode);
      const row = Array.isArray(response) ? response[0] : response;
      const loadedStyles = { ...DEFAULT_REPORT_STYLES };
      REPORT_STYLE_KEYS.forEach(key => {
        const value = row?.[key];
        if (typeof value === 'string' && value.trim()) loadedStyles[key] = value;
      });
      this.styles = { ...loadedStyles };
      this.savedStyles = { ...loadedStyles };
      this.selectedForm = { ...this.selectedForm, ...row };
    } catch (error) {
      console.error('Unable to load report style settings:', error);
      this.notificationService.showError('Unable to load this form or its report style settings.');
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
      this.notificationService.showError('The selected form has no record ID; report styles cannot be saved.');
      return;
    }

    this.isSaving = true;
    let savedCount = 0;
    let currentKey: ReportStyleKey | null = null;
    try {
      for (const key of REPORT_STYLE_KEYS.filter(styleKey => this.styles[styleKey] !== this.savedStyles[styleKey])) {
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
      this.notificationService.showSuccess('Report style saved successfully.');
    } catch (error) {
      console.error('Unable to save report style:', error);
      const detail = error instanceof Error ? error.message : String(error);
      this.notificationService.showError(
        `${currentKey ? `Unable to save ${currentKey}: ` : ''}${detail}` +
        (savedCount ? ` ${savedCount} report style setting(s) were saved before the error.` : '')
      );
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }
}
