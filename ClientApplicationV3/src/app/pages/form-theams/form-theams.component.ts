import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PageTitleService } from '../../services/PageTitle.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { DynamicSectionComponent } from '../form-builder/dynamic-section/dynamic-section.component';
import { getFormsForGroup, getVisibleFormGroupNames, groupDynamicForms } from '../../utils/form-grouping.util';

const FORM_STYLE_KEYS = [
  'mainForm',
  'formHeaderBackground',
  'formHeader',
  'saveButtonCss',
  'updateButtonCss',
  'closeButtonCss',
  'addButtonCss',
  'aiSuggestButtonCss',
  'addNewRecordUsingQrButtonCss',
  'backgroundPanel'
] as const;

type FormStyleKey = typeof FORM_STYLE_KEYS[number];
type FormStyles = Record<FormStyleKey, string>;

interface StyleTheme {
  name: string;
  accent: string;
  styles: FormStyles;
}

@Component({
  selector: 'app-form-theams',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DynamicSectionComponent],
  template: `
    <div class="min-h-full bg-slate-50 p-1 md:p-2">
      <div class="mx-auto max-w-9xl space-y-2">

        <section *ngIf="!selectedForm && !isLoadingForms" class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <h2 class="shrink-0 text-sm font-semibold text-slate-800">Choose a form</h2>
            <input id="cssDesignerFormSearch" type="search" [(ngModel)]="formSearchTerm"
              placeholder="Search forms..." [disabled]="isLoadingForms || isLoadingDesign"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100 lg:ml-2 lg:max-w-sm">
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
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-medium text-slate-800">{{ form.clientFormName || form.formCode }}</span>
                  </span>
                </button>
              </div>
            </section>
          </div>
          <p *ngIf="filteredForms.length === 0" class="py-8 text-center text-sm text-slate-500">
            No forms match your search.
          </p>
        </section>

        <div *ngIf="selectedForm && !isLoadingDesign" class="grid items-start gap-2 xl:grid-cols-2">
          <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-5">
              <div class="mb-3 flex items-center justify-between">
                <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Quick themes</h3>
                <span class="text-xs text-slate-400">{{ themes.length }} styles</span>
              </div>
              <div class="grid grid-cols-3 gap-2">
                <button *ngFor="let theme of themes" type="button" (click)="applyTheme(theme)"
                  [attr.aria-pressed]="isThemeActive(theme)"
                  class="group relative overflow-hidden rounded-xl border p-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  [class.border-indigo-500]="isThemeActive(theme)" [class.border-slate-200]="!isThemeActive(theme)"
                  [class.ring-2]="isThemeActive(theme)" [class.ring-indigo-100]="isThemeActive(theme)">
                  <div class="mb-2 overflow-hidden rounded-lg shadow-inner" [ngClass]="theme.styles.mainForm">
                    <div class="flex min-h-7 items-center px-2 py-1" [ngClass]="theme.styles.formHeaderBackground">
                    <span class="flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold" [ngClass]="theme.styles.formHeader">
                      <svg class="h-3 w-3 shrink-0" [ngClass]="theme.styles.formHeader" fill="currentColor"
                        viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" />
                      </svg>
                      Form title
                    </span>
                    </div>
                    <div class="space-y-1.5 p-2">
                      <div class="h-1.5 w-3/4 rounded-full bg-slate-300/70"></div>
                      <div class="h-1.5 w-1/2 rounded-full bg-slate-200/80"></div>
                    </div>
                    <div class="flex justify-end gap-1 px-2 pb-2">
                      <span class="h-2.5 w-7 rounded" [ngClass]="theme.styles.closeButtonCss"></span>
                      <span class="h-2.5 w-7 rounded" [ngClass]="theme.styles.saveButtonCss"></span>
                    </div>
                    <div class="flex justify-end gap-1 px-2 pb-2">
                      <span class="h-2 w-5 rounded" [ngClass]="theme.styles.aiSuggestButtonCss"></span>
                      <span class="h-2 w-5 rounded" [ngClass]="theme.styles.addNewRecordUsingQrButtonCss"></span>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="truncate text-xs font-semibold text-slate-700">{{ theme.name }}</span>
                    <span class="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" [ngClass]="theme.accent"></span>
                  </div>
                </button>
              </div>
            </div>

            <div class="sticky bottom-0 mt-4 rounded-lg border border-slate-200 bg-white/95 p-3 backdrop-blur">
              <!-- <div class="mb-2 flex items-center justify-between text-xs">
                <span [class.text-amber-700]="hasStyleChanges" [class.text-emerald-700]="!hasStyleChanges">
                  {{ hasStyleChanges ? 'Unsaved changes' : 'All changes saved' }}
                </span>
                <span *ngIf="hasStyleChanges" class="text-slate-500">{{ changedStyleCount }} changed</span>
              </div> -->
              <div class="flex gap-2">
                <button type="button" (click)="applyTheme(defaultTheme)"
                  class="shrink-0 rounded-lg border border-cyan-300 bg-white px-3 py-2.5 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-50">
                  Default theme
                </button>
                <button type="button" (click)="saveStyles()" [disabled]="isSaving || !hasStyleChanges"
                  class="min-w-0 flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {{ isSaving ? 'Saving styles...' : 'Save styles' }}
                </button>
              </div>
            </div>
          </section>

          <section class="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-3">
                <div class="flex items-center gap-3">
                  <h2 class="whitespace-nowrap text-base font-semibold text-slate-900">Live preview</h2>
                </div>
                <div *ngIf="selectedForm"
                  class="flex items-center gap-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2">
                  <span class="max-w-xs truncate text-sm font-medium text-indigo-900">
                    {{ selectedForm.clientFormName || selectedForm.formCode }}
                  </span>
                  <button type="button" (click)="clearSelectedForm()"
                    class="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                    Change
                  </button>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Preview size">
                  <button *ngFor="let mode of previewModes" type="button" (click)="previewMode = mode.value"
                    [attr.aria-pressed]="previewMode === mode.value"
                    class="rounded-md px-2.5 py-1.5 text-xs font-medium transition"
                    [class.bg-white]="previewMode === mode.value" [class.text-indigo-700]="previewMode === mode.value"
                    [class.shadow-sm]="previewMode === mode.value" [class.text-slate-500]="previewMode !== mode.value">
                    {{ mode.label }}
                  </button>
                </div>
                <span class="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:inline">Live</span>
              </div>
            </div>

            <div class="min-h-[32rem] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3 sm:p-6">
              <div class="mx-auto overflow-hidden transition-all duration-300" [ngClass]="[styles.mainForm, previewWidthClass]">
                <div class="flex items-center justify-between gap-3" [ngClass]="styles.formHeaderBackground">
                  <h3 class="flex items-center gap-2 text-lg font-semibold" [ngClass]="styles.formHeader">
                    <svg class="h-5 w-5 shrink-0" [ngClass]="styles.formHeader" fill="none" stroke="currentColor"
                      stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {{ selectedForm.clientFormName || 'Form preview' }}
                  </h3>
                  <div class="flex items-center gap-2">
                    <span class="rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium">{{ previewModeLabel }}</span>
                    <button type="button" aria-label="Close preview" [ngClass]="styles.closeButtonCss">
                      <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"
                        aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div class="space-y-4 p-5 sm:p-6">
                  <p *ngIf="formDescription" class="whitespace-pre-line text-sm text-slate-600">{{ formDescription }}</p>
                  <ng-container *ngIf="previewSections.length && previewForm; else noFormFields">
                    <form [formGroup]="previewForm" class="space-y-4">
                      <app-dynamic-section *ngFor="let section of previewSections"
                        [section]="section" [group]="previewForm" [formCode]="selectedForm.formCode">
                      </app-dynamic-section>
                    </form>
                  </ng-container>
                  <ng-template #noFormFields>
                    <p class="rounded-lg border border-dashed border-slate-300 bg-white/70 p-6 text-center text-sm text-slate-500">
                      This form has no previewable fields.
                    </p>
                  </ng-template>
                  <div class="flex flex-wrap justify-end gap-3 border-t px-5 py-4" [ngClass]="styles.backgroundPanel">
                    <button type="button" [ngClass]="styles.closeButtonCss">Cancel</button>
                    <button type="button" [ngClass]="styles.saveButtonCss">Save record</button>
                    <button type="button" [ngClass]="styles.updateButtonCss">Update record</button>
                    <button type="button" class="flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium"
                      [ngClass]="styles.aiSuggestButtonCss">
                      AI Suggest
                    </button>
                    <button type="button" class="flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium"
                      [ngClass]="styles.addNewRecordUsingQrButtonCss">
                      Add new record using QR
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span class="text-sm text-slate-600">Add-record button preview</span>
              <button type="button" [ngClass]="styles.addButtonCss">+ Add record</button>
            </div>
          </section>
        </div>

        <div *ngIf="isLoadingDesign" class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Loading selected form and its styles...
        </div>
      </div>
    </div>
  `
})
export class FormTheamsComponent implements OnInit {
  forms: any[] = [];
  formSearchTerm = '';
  groupNames: string[] = [];
  formsByGroup = new Map<string, any[]>();
  private expandedGroups = new Set<string>();
  selectedForm: any = null;
  formDescription = '';
  previewSections: any[] = [];
  previewForm: FormGroup | null = null;
  isLoadingForms = false;
  isLoadingDesign = false;
  isSaving = false;
  readonly previewModes = [
    { value: 'desktop', label: 'Desktop' },
    { value: 'tablet', label: 'Tablet' },
    //{ value: 'mobile', label: 'Mobile' }
  ];
  previewMode = 'desktop';

  readonly themes: StyleTheme[] = [
    {
      name: 'Indigo',
      accent: 'bg-indigo-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-white shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-indigo-600 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-indigo-600 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700',
        updateButtonCss: 'rounded-lg bg-indigo-800 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-900',
        closeButtonCss: 'rounded-lg border border-slate-300 bg-white px-5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100',
        addButtonCss: 'rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-700',
        aiSuggestButtonCss: 'text-indigo-800 bg-indigo-50 border-indigo-200 hover:bg-indigo-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-indigo-700 bg-indigo-50 border-indigo-300 hover:bg-indigo-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-slate-200 '
      }
    },
    {
      name: 'Ocean',
      accent: 'bg-cyan-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-cyan-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-cyan-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-cyan-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-cyan-800',
        updateButtonCss: 'rounded-lg bg-cyan-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-cyan-950',
        closeButtonCss: 'rounded-lg border border-cyan-300 bg-white px-5 py-1.5 text-sm font-medium text-cyan-800 hover:bg-cyan-50',
        addButtonCss: 'rounded-lg bg-cyan-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-cyan-800',
        aiSuggestButtonCss: 'text-cyan-800 bg-cyan-50 border-cyan-200 hover:bg-cyan-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-cyan-700 bg-cyan-50 border-cyan-300 hover:bg-cyan-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-cyan-200 bg-cyan-50'
      }
    },
    {
      name: 'Forest',
      accent: 'bg-emerald-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-emerald-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-emerald-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-emerald-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800',
        updateButtonCss: 'rounded-lg bg-emerald-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-950',
        closeButtonCss: 'rounded-lg border border-emerald-300 bg-white px-5 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50',
        addButtonCss: 'rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-emerald-800',
        aiSuggestButtonCss: 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-emerald-200 bg-emerald-50'
      }
    },
    {
      name: 'Rose',
      accent: 'bg-rose-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-rose-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-rose-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-rose-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-800',
        updateButtonCss: 'rounded-lg bg-rose-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-950',
        closeButtonCss: 'rounded-lg border border-rose-300 bg-white px-5 py-1.5 text-sm font-medium text-rose-800 hover:bg-rose-50',
        addButtonCss: 'rounded-lg bg-rose-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-rose-800',
        aiSuggestButtonCss: 'text-rose-800 bg-rose-50 border-rose-200 hover:bg-rose-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-rose-700 bg-rose-50 border-rose-300 hover:bg-rose-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-rose-200 bg-rose-50'
      }
    },
    {
      name: 'Midnight',
      accent: 'bg-slate-800',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-slate-900 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-slate-950 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-indigo-500 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400',
        updateButtonCss: 'rounded-lg bg-violet-600 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-500',
        closeButtonCss: 'rounded-lg border border-slate-600 bg-slate-800 px-5 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-700',
        addButtonCss: 'rounded-lg bg-indigo-500 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-400',
        aiSuggestButtonCss: 'text-indigo-800 bg-indigo-50 border-indigo-200 hover:bg-indigo-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-indigo-700 bg-indigo-50 border-indigo-300 hover:bg-indigo-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-slate-700'
      }
    },
    {
      name: 'Violet',
      accent: 'bg-violet-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-violet-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-violet-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-violet-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800',
        updateButtonCss: 'rounded-lg bg-violet-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-950',
        closeButtonCss: 'rounded-lg border border-violet-300 bg-white px-5 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-50',
        addButtonCss: 'rounded-lg bg-violet-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-violet-800',
        aiSuggestButtonCss: 'text-violet-800 bg-violet-50 border-violet-200 hover:bg-violet-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-violet-700 bg-violet-50 border-violet-300 hover:bg-violet-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-violet-200 bg-violet-50'
      }
    },
    {
      name: 'Sunset',
      accent: 'bg-orange-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-orange-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-orange-600 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-orange-600 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700',
        updateButtonCss: 'rounded-lg bg-orange-800 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-900',
        closeButtonCss: 'rounded-lg border border-orange-300 bg-white px-5 py-1.5 text-sm font-medium text-orange-800 hover:bg-orange-50',
        addButtonCss: 'rounded-lg bg-orange-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-orange-700',
        aiSuggestButtonCss: 'text-orange-800 bg-orange-50 border-orange-200 hover:bg-orange-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-orange-700 bg-orange-50 border-orange-300 hover:bg-orange-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-orange-200 bg-orange-50'
      }
    },
    {
      name: 'Golden',
      accent: 'bg-amber-500',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-amber-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-amber-500 px-6 py-4 text-slate-950',
        formHeader: 'text-xl font-bold text-slate-950',
        saveButtonCss: 'rounded-lg bg-amber-500 px-5 py-1.5 text-sm font-semibold text-slate-950 shadow-sm hover:bg-amber-400',
        updateButtonCss: 'rounded-lg bg-amber-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-800',
        closeButtonCss: 'rounded-lg border border-amber-300 bg-white px-5 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-50',
        addButtonCss: 'rounded-lg bg-amber-500 px-4 py-1.5 text-sm font-semibold text-slate-950 shadow-md hover:bg-amber-400',
        aiSuggestButtonCss: 'text-amber-800 bg-amber-50 border-amber-200 hover:bg-amber-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-amber-800 bg-amber-50 border-amber-300 hover:bg-amber-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-amber-200 bg-amber-50'
      }
    },
    {
      name: 'Teal',
      accent: 'bg-teal-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-teal-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-teal-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-teal-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800',
        updateButtonCss: 'rounded-lg bg-teal-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-950',
        closeButtonCss: 'rounded-lg border border-teal-300 bg-white px-5 py-1.5 text-sm font-medium text-teal-800 hover:bg-teal-50',
        addButtonCss: 'rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-teal-800',
        aiSuggestButtonCss: 'text-teal-800 bg-teal-50 border-teal-200 hover:bg-teal-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-teal-700 bg-teal-50 border-teal-300 hover:bg-teal-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-teal-200 bg-teal-50'
      }
    },
    {
      name: 'Sky',
      accent: 'bg-sky-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-sky-50 shadow-xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-sky-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-sky-700 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-800',
        updateButtonCss: 'rounded-lg bg-sky-900 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-950',
        closeButtonCss: 'rounded-lg border border-sky-300 bg-white px-5 py-1.5 text-sm font-medium text-sky-800 hover:bg-sky-50',
        addButtonCss: 'rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-sky-800',
        aiSuggestButtonCss: 'text-sky-800 bg-sky-50 border-sky-200 hover:bg-sky-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-sky-700 bg-sky-50 border-sky-300 hover:bg-sky-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-sky-200 bg-sky-50'
      }
    },
    {
      name: 'Graphite',
      accent: 'bg-neutral-700',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-neutral-100 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-neutral-800 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-neutral-800 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-neutral-900',
        updateButtonCss: 'rounded-lg bg-neutral-950 px-5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-black',
        closeButtonCss: 'rounded-lg border border-neutral-300 bg-white px-5 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100',
        addButtonCss: 'rounded-lg bg-neutral-800 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-neutral-900',
        aiSuggestButtonCss: 'text-neutral-800 bg-neutral-50 border-neutral-200 hover:bg-neutral-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-neutral-700 bg-neutral-50 border-neutral-300 hover:bg-neutral-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-neutral-200'
      }
    },
    {
      name: 'Clean',
      accent: 'bg-white ring-1 ring-slate-300',
      styles: {
        mainForm: 'rounded-xl border-0 bg-white shadow-lg',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-xl border-b border-slate-200 bg-white px-6 py-4 text-slate-900',
        formHeader: 'text-xl font-semibold text-slate-900',
        saveButtonCss: 'rounded-md bg-slate-900 px-5 py-1.5 text-sm font-semibold text-white hover:bg-slate-700',
        updateButtonCss: 'rounded-md bg-indigo-600 px-5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700',
        closeButtonCss: 'rounded-md border border-slate-300 bg-white px-5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50',
        addButtonCss: 'rounded-md bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-700',
        aiSuggestButtonCss: 'text-slate-800 bg-slate-50 border-slate-200 hover:bg-slate-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-slate-700 bg-slate-50 border-slate-300 hover:bg-slate-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-slate-200 '
      }
    },
    {
      name: 'Aurora',
      accent: 'bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-sky-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-cyan-600 via-blue-600 to-violet-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-cyan-600 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-cyan-700',
        updateButtonCss: 'rounded-lg bg-violet-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-violet-800',
        closeButtonCss: 'rounded-lg border border-sky-300 bg-white px-5 py-1.5 text-sm font-medium text-sky-800 hover:bg-sky-50',
        addButtonCss: 'rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-blue-700',
        aiSuggestButtonCss: 'text-cyan-800 bg-cyan-50 border-cyan-200 hover:bg-cyan-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-cyan-700 bg-cyan-50 border-cyan-300 hover:bg-cyan-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-sky-200 bg-sky-50'
      }
    },
    {
      name: 'Berry',
      accent: 'bg-gradient-to-br from-pink-500 via-fuchsia-600 to-violet-700',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-fuchsia-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-pink-600 via-fuchsia-700 to-violet-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-fuchsia-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-fuchsia-800',
        updateButtonCss: 'rounded-lg bg-violet-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-violet-900',
        closeButtonCss: 'rounded-lg border border-fuchsia-300 bg-white px-5 py-1.5 text-sm font-medium text-fuchsia-800 hover:bg-fuchsia-50',
        addButtonCss: 'rounded-lg bg-pink-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-pink-700',
        aiSuggestButtonCss: 'text-fuchsia-800 bg-fuchsia-50 border-fuchsia-200 hover:bg-fuchsia-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-fuchsia-700 bg-fuchsia-50 border-fuchsia-300 hover:bg-fuchsia-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-fuchsia-200 bg-fuchsia-50'
      }
    },
    {
      name: 'Tropical',
      accent: 'bg-gradient-to-br from-lime-400 via-emerald-500 to-teal-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-emerald-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-lime-600 via-emerald-600 to-teal-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-emerald-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-emerald-800',
        updateButtonCss: 'rounded-lg bg-teal-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-teal-900',
        closeButtonCss: 'rounded-lg border border-emerald-300 bg-white px-5 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50',
        addButtonCss: 'rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-teal-800',
        aiSuggestButtonCss: 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-emerald-200 bg-emerald-50'
      }
    },
    {
      name: 'Royal',
      accent: 'bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-indigo-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-800 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-indigo-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-800',
        updateButtonCss: 'rounded-lg bg-blue-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-blue-900',
        closeButtonCss: 'rounded-lg border border-indigo-300 bg-white px-5 py-1.5 text-sm font-medium text-indigo-800 hover:bg-indigo-50',
        addButtonCss: 'rounded-lg bg-violet-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-violet-800',
        aiSuggestButtonCss: 'text-indigo-800 bg-indigo-50 border-indigo-200 hover:bg-indigo-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-indigo-700 bg-indigo-50 border-indigo-300 hover:bg-indigo-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-indigo-200 bg-indigo-50'
      }
    },
    {
      name: 'Coral',
      accent: 'bg-gradient-to-br from-rose-400 via-orange-500 to-amber-500',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-orange-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-rose-600 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-rose-700',
        updateButtonCss: 'rounded-lg bg-orange-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-orange-800',
        closeButtonCss: 'rounded-lg border border-orange-300 bg-white px-5 py-1.5 text-sm font-medium text-orange-800 hover:bg-orange-50',
        addButtonCss: 'rounded-lg bg-amber-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-amber-700',
        aiSuggestButtonCss: 'text-rose-800 bg-rose-50 border-rose-200 hover:bg-rose-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-rose-700 bg-rose-50 border-rose-300 hover:bg-rose-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-orange-200 bg-orange-50'
      }
    },
    {
      name: 'Glacier',
      accent: 'bg-gradient-to-br from-sky-200 via-cyan-400 to-teal-500',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-cyan-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-sky-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-sky-800',
        updateButtonCss: 'rounded-lg bg-teal-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-teal-900',
        closeButtonCss: 'rounded-lg border border-cyan-300 bg-white px-5 py-1.5 text-sm font-medium text-cyan-800 hover:bg-cyan-50',
        addButtonCss: 'rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-teal-700',
        aiSuggestButtonCss: 'text-sky-800 bg-sky-50 border-sky-200 hover:bg-sky-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-sky-700 bg-sky-50 border-sky-300 hover:bg-sky-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-cyan-200 bg-cyan-50'
      }
    },
    {
      name: 'Ruby',
      accent: 'bg-gradient-to-br from-red-500 via-rose-600 to-pink-700',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-rose-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-red-700 via-rose-700 to-pink-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-red-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-red-800',
        updateButtonCss: 'rounded-lg bg-rose-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-rose-900',
        closeButtonCss: 'rounded-lg border border-rose-300 bg-white px-5 py-1.5 text-sm font-medium text-rose-800 hover:bg-rose-50',
        addButtonCss: 'rounded-lg bg-pink-700 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-pink-800',
        aiSuggestButtonCss: 'text-red-800 bg-red-50 border-red-200 hover:bg-red-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-red-700 bg-red-50 border-red-300 hover:bg-red-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-rose-200 bg-rose-50'
      }
    },
    {
      name: 'Lime',
      accent: 'bg-gradient-to-br from-lime-400 via-green-500 to-emerald-600',
      styles: {
        mainForm: 'rounded-2xl border-0 bg-lime-50 shadow-2xl',
        formHeaderBackground: 'flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-lime-600 via-green-600 to-emerald-700 px-6 py-4 text-white',
        formHeader: 'text-xl font-bold text-white',
        saveButtonCss: 'rounded-lg bg-green-700 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-green-800',
        updateButtonCss: 'rounded-lg bg-emerald-800 px-5 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-emerald-900',
        closeButtonCss: 'rounded-lg border border-lime-300 bg-white px-5 py-1.5 text-sm font-medium text-lime-900 hover:bg-lime-50',
        addButtonCss: 'rounded-lg bg-lime-600 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-lime-700',
        aiSuggestButtonCss: 'text-green-800 bg-green-50 border-green-200 hover:bg-green-100 transition-colors',
        addNewRecordUsingQrButtonCss: 'text-green-700 bg-green-50 border-green-300 hover:bg-green-100 transition-colors',
        backgroundPanel: '-mx-5 -my-4 px-5 py-4 border-lime-200 bg-lime-50'
      }
    }
  ];

  readonly defaultTheme = this.themes[1];
  styles: FormStyles = { ...this.defaultTheme.styles };
  private savedStyles: FormStyles = { ...this.defaultTheme.styles };

  constructor(
    private formCssService: FormCSSService,
    private commonDataUpdateService: CommonDataUpdateService,
    private pageTitleService: PageTitleService,
    private notificationService: ToastrNotificationService,
    private cdr: ChangeDetectorRef
  ) { }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Form Themes');
    this.isLoadingForms = true;
    try {
      this.forms = await this.formCssService.GetAllFormList();
      const groups = groupDynamicForms(this.forms);
      this.groupNames = groups.names;
      this.formsByGroup = groups.formsByGroup;
      this.setAllGroupsExpanded(true);
    } catch (error) {
      console.error('Unable to load forms for CSS designer:', error);
      this.notificationService.showError('Unable to load forms. Please refresh and try again.');
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  get hasStyleChanges(): boolean {
    return FORM_STYLE_KEYS.some((key) => this.styles[key] !== this.savedStyles[key]);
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

  getFormInitials(form: any): string {
    const title = String(form?.clientFormName || form?.formCode || '').trim();
    return title.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'F';
  }

  get changedStyleCount(): number {
    return FORM_STYLE_KEYS.filter((key) => this.styles[key] !== this.savedStyles[key]).length;
  }

  get previewWidthClass(): string {
    switch (this.previewMode) {
      case 'tablet':
        return 'w-[768px] max-w-full';
      case 'mobile':
        return 'w-[390px] max-w-full';
      default:
        return 'w-full max-w-3xl';
    }
  }

  get previewModeLabel(): string {
    return this.previewModes.find((mode) => mode.value === this.previewMode)?.label ?? 'Desktop';
  }

  applyTheme(theme: StyleTheme): void {
    this.styles = { ...theme.styles };
  }

  selectForm(form: any): void {
    this.loadSelectedForm(String(form?.formCode ?? ''));
  }

  clearSelectedForm(): void {
    this.selectedForm = null;
    this.formSearchTerm = '';
    this.previewSections = [];
    this.previewForm = null;
  }

  isThemeActive(theme: StyleTheme): boolean {
    return FORM_STYLE_KEYS.every((key) => this.styles[key] === theme.styles[key]);
  }

  async loadSelectedForm(formCode: string): Promise<void> {
    this.selectedForm = this.forms.find((form: any) => String(form?.formCode) === String(formCode)) ?? null;
    this.previewSections = [];
    this.previewForm = null;
    if (!this.selectedForm) return;

    this.isLoadingDesign = true;
    try {
      const result = await this.formCssService.GetFormCSSControlAndLabelSettingsList(formCode);
      const cssRow = Array.isArray(result) ? result[0] : result;
      const styleValues = { ...this.defaultTheme.styles };
      FORM_STYLE_KEYS.forEach((key) => {
        const value = cssRow?.[key];
        if (typeof value === 'string' && value.trim()) styleValues[key] = value;
      });
      this.styles = { ...styleValues };
      this.savedStyles = { ...styleValues };

      const formJson = cssRow?.formJson ?? this.selectedForm.formJson;
      const schema = typeof formJson === 'string' ? JSON.parse(formJson) : formJson;
      this.formDescription = String(cssRow?.formDescription ?? schema?.description ?? '');
      this.previewSections = this.getPreviewSections(schema);
      const fields = this.previewSections.flatMap((section) => [
        ...(Array.isArray(section?.fields) ? section.fields : []),
        ...(Array.isArray(section?.children) ? section.children : [])
      ]);
      this.previewForm = this.createPreviewForm(fields);
    } catch (error) {
      console.error('Unable to load selected form CSS:', error);
      this.notificationService.showError('Unable to load this form or its CSS settings.');
      this.selectedForm = null;
    } finally {
      this.isLoadingDesign = false;
      this.cdr.detectChanges();
    }
  }

  async saveStyles(): Promise<void> {
    if (this.isSaving || !this.selectedForm) return;

    const changedStyles = FORM_STYLE_KEYS.filter((key) => this.styles[key] !== this.savedStyles[key]);
    if (!changedStyles.length) return;

    const recordId = String(this.selectedForm.recordId ?? this.selectedForm.recordID ?? this.selectedForm.record_id ?? '').trim();
    if (!recordId) {
      this.notificationService.showError('The selected form has no record ID; styles cannot be saved.');
      return;
    }

    this.isSaving = true;
    let savedCount = 0;
    let currentStyleKey: FormStyleKey | null = null;
    try {
      for (const key of changedStyles) {
        currentStyleKey = key;
        const result = await this.commonDataUpdateService.updateApplicationFormFieldSetting({
          TableName: 'FormCSS',
          Action: 'UPDATE',
          RecordId: recordId,
          JsonData: JSON.stringify({ columnName: key, UpdatedData: this.styles[key] })
        });
        const response = String(result?.apiData ?? result?.ApiData ?? result ?? '').trim();
        if (!/^success\b/i.test(response)) {
          throw new Error(response || `The server did not confirm saving ${key}.`);
        }
        this.savedStyles[key] = this.styles[key];
        savedCount++;
      }

      this.notificationService.showSuccess('Form styles saved successfully.');
    } catch (error) {
      console.error('Unable to save all selected form styles:', error);
      const message = this.getSaveErrorMessage(error);
      this.notificationService.showError(
        `${currentStyleKey ? `Unable to save ${currentStyleKey}: ` : ''}${message}` +
        (savedCount ? ` ${savedCount} style setting(s) were saved before the error.` : '')
      );
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  private getSaveErrorMessage(error: unknown): string {
    if (typeof error === 'string' && error.trim()) return error;
    if (error && typeof error === 'object') {
      const detail = error as {
        message?: unknown;
        error?: unknown;
        statusText?: unknown;
      };
      if (typeof detail.error === 'string' && detail.error.trim()) return detail.error;
      if (detail.error && typeof detail.error === 'object') {
        const body = detail.error as { message?: unknown; detail?: unknown; title?: unknown; apiData?: unknown };
        const bodyMessage = body.message ?? body.detail ?? body.title ?? body.apiData;
        if (typeof bodyMessage === 'string' && bodyMessage.trim()) return bodyMessage;
      }
      if (typeof detail.message === 'string' && detail.message.trim()) return detail.message;
      if (typeof detail.statusText === 'string' && detail.statusText.trim()) return detail.statusText;
    }
    return 'The server returned an unexpected response while saving the form styles.';
  }

  private getPreviewSections(schema: any): any[] {
    if (!schema || typeof schema !== 'object') return [];
    if (Array.isArray(schema.sections)) return schema.sections;
    if (Array.isArray(schema.fields)) {
      return [{ id: 'css-preview-section', type: 'section', label: schema.title || 'Form fields', fields: schema.fields }];
    }
    if (schema.type === 'section') return [schema];
    return [];
  }

  private createPreviewForm(fields: any[]): FormGroup {
    const controls: Record<string, FormControl | FormGroup | FormArray> = {};
    fields.forEach((field: any) => {
      const name = String(field?.name || field?.id || '').trim();
      if (!name || controls[name]) return;

      const type = String(field?.type || '').trim().toLowerCase();
      const childFields = [
        ...(Array.isArray(field?.fields) ? field.fields : []),
        ...(Array.isArray(field?.children) ? field.children : [])
      ];
      if (type === 'section') {
        controls[name] = this.createPreviewForm(childFields);
      } else if (type === 'repeater' || type === 'repeatable-section') {
        controls[name] = new FormArray([this.createPreviewForm(childFields)]);
      } else {
        controls[name] = new FormControl(type === 'checkbox' || type === 'toggle' ? false : '');
      }
    });
    return new FormGroup(controls);
  }

}
