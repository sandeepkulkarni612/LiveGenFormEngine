import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnInit, SecurityContext, ViewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { FormCSSService } from '../../services/FormCSS.service';
import { FormHelpStep, FormHelpStepsService } from '../../services/FormHelpSteps.service';
import { PageTitleService } from '../../services/PageTitle.service';

interface HelpGuide {
  id: string;
  title: string;
  icon: string;
  summary: string;
  steps: string[];
  tips: string[];
  category: string;
}

@Component({
  selector: 'app-application-help',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="h-[calc(89vh-30px)] overflow-auto rounded-xl px-2 shadow">
      <!-- <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
           <div>
            <div class="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-700">
              <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">help_center</mat-icon>
              Form Coach
            </div>
            <h1 class="mt-1 text-2xl font-bold text-slate-900">How-To Guides and SOPs</h1>
            <p class="mt-1 text-sm text-slate-600">Step-by-step platform usage instructions for teams and admins.</p>
          </div>

          <div class="flex items-center gap-2">
            <select
              [(ngModel)]="selectedCategory"
              class="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-teal-400 focus:outline-none">
              <option value="ALL">All Categories</option>
              <option *ngFor="let category of categories" [value]="category">{{ category }}</option>
            </select>
            <input
              [(ngModel)]="searchText"
              type="text"
              placeholder="Search help..."
              class="h-9 w-52 rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-400 focus:outline-none" />
          </div>
        </div>
      </section> -->

      <section class="mt-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">Form Coach</h2>
            <p class="mt-1 text-sm text-slate-600">Create and maintain step-by-step coaching guides for each form.</p>
          </div>
          <label class="block w-full sm:max-w-sm">
            <span class="mb-1 block text-xs font-medium text-slate-600">Select form</span>
            <select [(ngModel)]="selectedFormCode" (ngModelChange)="onSelectedFormChange()"
              [disabled]="isLoadingForms"
              class="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-teal-500 focus:outline-none">
              <option value="">{{ isLoadingForms ? 'Loading forms...' : 'Choose a form' }}</option>
              <option *ngFor="let form of availableForms" [value]="form.formCode">{{ form.formName }}</option>
            </select>
          </label>
        </div>

        <p *ngIf="formHelpError" class="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {{ formHelpError }}
        </p>

        <div *ngIf="selectedFormCode" class="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <div class="mb-3 flex items-center justify-between gap-2">
              <h3 class="font-semibold text-slate-800">Steps for {{ selectedFormName }}</h3>
              <button type="button" (click)="startNewStep()" [disabled]="isSavingStep"
                class="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">
                <mat-icon class="!h-4 !w-4 !text-base">add</mat-icon>
                Add Step
              </button>
            </div>

            <div *ngIf="isLoadingSteps" class="rounded-lg border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">
              Loading form help...
            </div>
            <div *ngIf="!isLoadingSteps && formHelpSteps.length === 0"
              class="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No steps yet. Add the first instruction for this form.
            </div>

            <article *ngFor="let step of formHelpSteps; let index = index"
              class="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 items-start gap-3">
                  <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800">
                    {{ step.stepOrder }}
                  </span>
                  <div class="min-w-0">
                    <h4 class="font-semibold text-slate-800">{{ step.title }}</h4>
                    <div *ngIf="step.contentHtml.trim()" class="prose prose-sm mt-2 max-w-none text-slate-700" [innerHTML]="step.contentHtml"></div>
                    <div *ngIf="step.tips.trim()" class="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <div class="text-xs font-semibold uppercase tracking-wide text-amber-700">Tips</div>
                      <p class="mt-1 whitespace-pre-line text-sm text-amber-900">{{ step.tips }}</p>
                    </div>
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-1">
                  <button type="button" (click)="editStep(step)" [disabled]="isSavingStep"
                    class="rounded p-1.5 text-blue-700 hover:bg-blue-50" title="Edit step" aria-label="Edit step">
                    <mat-icon class="!h-5 !w-5 !text-xl">edit</mat-icon>
                  </button>
                  <button type="button" (click)="requestDeleteStep(step)" [disabled]="isSavingStep || isDeletingStep"
                    class="rounded p-1.5 text-red-600 hover:bg-red-50" title="Delete step" aria-label="Delete step">
                    <mat-icon class="!h-5 !w-5 !text-xl">delete</mat-icon>
                  </button>
                </div>
              </div>
            </article>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4">
            <h3 class="mb-3 font-semibold text-slate-800">{{ editingStepId ? 'Edit help step' : 'Create help step' }}</h3>
            <form (ngSubmit)="saveStep()" class="space-y-3">
              <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
                <label class="block">
                  <span class="mb-1 block text-xs font-medium text-slate-600">Step title</span>
                  <input [(ngModel)]="stepTitle" name="stepTitle" maxlength="200" required
                    class="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-500 focus:outline-none" />
                </label>
                <label class="block">
                  <span class="mb-1 block text-xs font-medium text-slate-600">Order</span>
                  <input [(ngModel)]="stepOrder" name="stepOrder" type="number" min="1" step="1" required
                    class="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-500 focus:outline-none" />
                </label>
              </div>

              <div>
                <span class="mb-1 block text-xs font-medium text-slate-600">Rich instructions (optional)</span>
                <div class="flex flex-wrap gap-1 rounded-t-lg border border-slate-300 bg-slate-50 p-2">
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="formatStepContent('bold')"
                    class="rounded border border-slate-200 bg-white px-2 py-1 text-sm font-bold hover:bg-slate-100" aria-label="Bold">B</button>
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="formatStepContent('italic')"
                    class="rounded border border-slate-200 bg-white px-2 py-1 text-sm italic hover:bg-slate-100" aria-label="Italic">I</button>
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="formatStepContent('insertUnorderedList')"
                    class="rounded border border-slate-200 bg-white px-2 py-1 text-xs hover:bg-slate-100">Bullets</button>
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="formatStepContent('insertOrderedList')"
                    class="rounded border border-slate-200 bg-white px-2 py-1 text-xs hover:bg-slate-100">Numbered list</button>
                </div>
                <div #stepEditor contenteditable="true" role="textbox" aria-multiline="true"
                  (paste)="sanitizePastedContent($event)"
                  (input)="captureStepContent($event)"
                  class="min-h-32 rounded-b-lg border border-t-0 border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-200"
                  aria-label="Rich help step instructions"></div>
              </div>

              <label class="block">
                <span class="mb-1 block text-xs font-medium text-slate-600">Tips (optional)</span>
                <textarea [(ngModel)]="stepTips" name="stepTips" maxlength="20000" rows="3"
                  placeholder="Add helpful reminders for this step"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"></textarea>
              </label>

              <div class="grid gap-2 sm:grid-cols-2">
                <div class="flex gap-2">
                  <input [(ngModel)]="imageUrl" name="imageUrl" type="url" placeholder="Image URL"
                    class="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-none" />
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="insertMedia('image')"
                    class="rounded-lg border border-teal-200 bg-teal-50 px-2 text-xs font-medium text-teal-800 hover:bg-teal-100">Add image</button>
                </div>
                <div class="flex gap-2">
                  <input [(ngModel)]="videoUrl" name="videoUrl" type="url" placeholder="Video file URL"
                    class="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-none" />
                  <button type="button" (mousedown)="$event.preventDefault()" (click)="insertMedia('video')"
                    class="rounded-lg border border-teal-200 bg-teal-50 px-2 text-xs font-medium text-teal-800 hover:bg-teal-100">Add video</button>
                </div>
              </div>
              <p class="text-xs text-slate-500">Use direct image links and browser-playable video links. A live preview is shown below.</p>
              <p *ngIf="editorError" class="text-sm text-red-600">{{ editorError }}</p>

              <div class="rounded-lg border border-teal-200 bg-teal-50/50 p-3">
                <div class="mb-2 text-xs font-semibold uppercase tracking-wide text-teal-800">Preview</div>
                <div *ngIf="stepContentHtml.trim(); else emptyPreview"
                  class="prose prose-sm max-w-none text-slate-800" [innerHTML]="stepContentHtml"></div>
                <ng-template #emptyPreview>
                  <p class="text-sm text-slate-500">Your formatted instructions and media will preview here.</p>
                </ng-template>
                <div *ngIf="stepTips.trim()" class="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div class="text-xs font-semibold uppercase tracking-wide text-amber-700">Tips</div>
                  <p class="mt-1 whitespace-pre-line text-sm text-amber-900">{{ stepTips }}</p>
                </div>
              </div>

              <div class="flex flex-wrap gap-2">
                <button type="submit" [disabled]="isSavingStep || !selectedFormCode"
                  class="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">
                  {{ isSavingStep ? 'Saving...' : (editingStepId ? 'Save changes' : 'Create step') }}
                </button>
                <button *ngIf="editingStepId" type="button" (click)="startNewStep()"
                  class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  Cancel edit
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <div *ngIf="pendingDeleteStep" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
        (click)="cancelDeleteStep()">
        <section role="alertdialog" aria-modal="true" aria-labelledby="deleteHelpStepTitle"
          class="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          (click)="$event.stopPropagation()">
          <h2 id="deleteHelpStepTitle" class="text-lg font-semibold text-slate-900">Delete help step?</h2>
          <p class="mt-2 text-sm text-slate-600">Delete “{{ pendingDeleteStep.title }}”? This action cannot be undone.</p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" (click)="cancelDeleteStep()" [disabled]="isDeletingStep"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Cancel
            </button>
            <button type="button" (click)="confirmDeleteStep()" [disabled]="isDeletingStep"
              class="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              {{ isDeletingStep ? 'Deleting...' : 'Delete step' }}
            </button>
          </div>
        </section>
      </div>

      <section data-testid="legacy-help-cards" [style.display]="'none'" class="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <article *ngFor="let guide of filteredGuides" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex items-start gap-3">
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <mat-icon>{{ guide.icon }}</mat-icon>
            </div>
            <div class="min-w-0">
              <div class="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                {{ guide.category }}
              </div>
              <h2 class="mt-2 text-base font-semibold text-slate-900">{{ guide.title }}</h2>
              <p class="mt-1 text-sm text-slate-600">{{ guide.summary }}</p>
            </div>
          </div>

          <div class="mt-4">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Steps</div>
            <ol class="mt-2 space-y-2 text-sm text-slate-700">
              <li *ngFor="let step of guide.steps; let idx = index" class="flex gap-2">
                <span class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700">{{ idx + 1 }}</span>
                <span>{{ step }}</span>
              </li>
            </ol>
          </div>

          <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <div class="text-xs font-semibold uppercase tracking-wide text-amber-700">Tips</div>
            <ul class="mt-2 space-y-1 text-sm text-amber-900">
              <li *ngFor="let tip of guide.tips" class="flex gap-2">
                <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;" class="mt-0.5 text-amber-600">lightbulb</mat-icon>
                <span>{{ tip }}</span>
              </li>
            </ul>
          </div>
        </article>

        <div *ngIf="filteredGuides.length === 0" class="col-span-full rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          No help guides found.
        </div>
      </section>
    </div>
  `
})
export class ApplicationHelpComponent implements OnInit {
  searchText = '';
  selectedCategory = 'ALL';
  availableForms: Array<{ formCode: string; formName: string }> = [];
  selectedFormCode = '';
  formHelpSteps: FormHelpStep[] = [];
  stepTitle = '';
  stepOrder = 1;
  stepContentHtml = '';
  stepTips = '';
  imageUrl = '';
  videoUrl = '';
  editingStepId = '';
  isLoadingForms = false;
  isLoadingSteps = false;
  isSavingStep = false;
  isDeletingStep = false;
  pendingDeleteStep: FormHelpStep | null = null;
  formHelpError = '';
  editorError = '';

  @ViewChild('stepEditor') private stepEditor?: ElementRef<HTMLDivElement>;

  readonly guides: HelpGuide[] = [
    {
      id: 'create-form',
      title: 'How to Create a Form',
      icon: 'post_add',
      category: 'Forms',
      summary: 'Create forms quickly using drag and drop controls and validation rules.',
      steps: [
        'Go to AI Form Builder or Create Form from sidebar.',
        'Add fields like text input, dropdown, date, and checkbox.',
        'Set required flags, labels, and default values.',
        'Save and verify the form from form grid.'
      ],
      tips: [
        'Keep field names readable for report exports.',
        'Test required-field behavior before publishing to users.'
      ]
    },
    {
      id: 'grid-columns',
      title: 'How to Show or Hide Grid Columns',
      icon: 'view_column',
      category: 'Grid Settings',
      summary: 'Control form grid visibility by enabling only useful columns.',
      steps: [
        'Open target form and go to Grid Settings.',
        'Find the columns list and toggle visible/hidden state.',
        'Save settings and refresh the grid page.',
        'Confirm only required columns are shown to users.'
      ],
      tips: [
        'Hide technical/internal columns from business users.',
        'Too many visible columns reduce readability on small screens.'
      ]
    },
    {
      id: 'mobile-user',
      title: 'How to Add a Mobile User',
      icon: 'phone_android',
      category: 'Mobile Users',
      summary: 'Register users for mobile app access and assign relevant permissions.',
      steps: [
        'Open Mobile User Registration in settings.',
        'Fill user details like name, mobile, email, and role.',
        'Assign forms or scope to the user profile.',
        'Save user and share login details securely.'
      ],
      tips: [
        'Verify role permissions before activation.',
        'Run one mobile login test after creating the account.'
      ]
    },
    {
      id: 'schedule-manager',
      title: 'How to Use Schedule Manager',
      icon: 'event',
      category: 'Schedule Manager',
      summary: 'Create recurring or one-time events and manage reminders clearly.',
      steps: [
        'Open Schedule Manager from sidebar tools.',
        'Pick a date and create event with title and timings.',
        'Use repeat options for daily/weekly/monthly/yearly reminders.',
        'Review upcoming panel and update/delete when needed.'
      ],
      tips: [
        'Use all-day only when exact time is not required.',
        'Set clear colors to classify event types quickly.'
      ]
    }
  ];

  constructor(
    private pageTitleService: PageTitleService,
    private formCSSService: FormCSSService,
    private formHelpStepsService: FormHelpStepsService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Form Coach');
    this.isLoadingForms = true;
    try {
      const response: any = await this.formCSSService.GetAllFormList();
      const forms = Array.isArray(response)
        ? response
        : Array.isArray(response?.apiData) ? response.apiData : [];
      this.availableForms = forms
        .map((form: any) => ({
          formCode: String(form?.formCode ?? form?.FormCode ?? '').trim(),
          formName: String(form?.clientFormName ?? form?.ClientFormName ?? form?.formName ?? form?.FormName ?? '').trim()
        }))
        .filter((form: { formCode: string; formName: string }) => form.formCode)
        .sort((left: { formCode: string; formName: string }, right: { formCode: string; formName: string }) =>
          left.formName.localeCompare(right.formName));
    } catch (error) {
      console.error('Could not load forms for Form Coach:', error);
      this.formHelpError = 'Could not load the form list. Please refresh and try again.';
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  get selectedFormName(): string {
    return this.availableForms.find(form => form.formCode === this.selectedFormCode)?.formName
      || this.selectedFormCode;
  }

  async onSelectedFormChange(): Promise<void> {
    this.startNewStep();
    this.formHelpSteps = [];
    this.formHelpError = '';
    if (!this.selectedFormCode) return;

    this.isLoadingSteps = true;
    try {
      this.formHelpSteps = await this.formHelpStepsService.getByForm(this.selectedFormCode);
      this.formHelpSteps.sort((left, right) => left.stepOrder - right.stepOrder);
      this.stepOrder = this.getNextStepOrder();
    } catch (error) {
      console.error('Could not load form help steps:', error);
      this.formHelpError = 'Could not load help steps for this form. Please try again.';
    } finally {
      this.isLoadingSteps = false;
      this.cdr.detectChanges();
    }
  }

  startNewStep(): void {
    this.editingStepId = '';
    this.stepTitle = '';
    this.stepOrder = this.getNextStepOrder();
    this.stepContentHtml = '';
    this.stepTips = '';
    this.imageUrl = '';
    this.videoUrl = '';
    this.editorError = '';
    this.cdr.detectChanges();
    if (this.stepEditor) this.stepEditor.nativeElement.innerHTML = '';
  }

  editStep(step: FormHelpStep): void {
    this.editingStepId = step.recordId;
    this.stepTitle = step.title;
    this.stepOrder = step.stepOrder;
    this.stepContentHtml = this.sanitizer.sanitize(SecurityContext.HTML, step.contentHtml) || '';
    this.stepTips = step.tips || '';
    this.imageUrl = '';
    this.videoUrl = '';
    this.editorError = '';
    this.cdr.detectChanges();
    if (this.stepEditor) this.stepEditor.nativeElement.innerHTML = this.stepContentHtml;
  }

  captureStepContent(event: Event): void {
    this.stepContentHtml = (event.currentTarget as HTMLDivElement).innerHTML;
    this.editorError = '';
  }

  formatStepContent(command: 'bold' | 'italic' | 'insertUnorderedList' | 'insertOrderedList'): void {
    this.stepEditor?.nativeElement.focus();
    document.execCommand(command, false);
    if (this.stepEditor) this.stepContentHtml = this.stepEditor.nativeElement.innerHTML;
  }

  sanitizePastedContent(event: ClipboardEvent): void {
    event.preventDefault();
    const rawHtml = event.clipboardData?.getData('text/html');
    const plainText = event.clipboardData?.getData('text/plain') || '';
    const safeHtml = rawHtml
      ? this.sanitizer.sanitize(SecurityContext.HTML, rawHtml) || ''
      : this.escapeHtml(plainText).replace(/\r?\n/g, '<br>');
    document.execCommand('insertHTML', false, safeHtml);
    if (this.stepEditor) this.stepContentHtml = this.stepEditor.nativeElement.innerHTML;
  }

  insertMedia(type: 'image' | 'video'): void {
    const inputUrl = type === 'image' ? this.imageUrl : this.videoUrl;
    const safeUrl = this.getSafeMediaUrl(inputUrl);
    if (!safeUrl) {
      this.editorError = `Enter a valid HTTP or HTTPS ${type} URL.`;
      return;
    }

    const escapedUrl = this.escapeHtml(safeUrl);
    const html = type === 'image'
      ? `<img src="${escapedUrl}" alt="Help illustration" style="max-width:100%;height:auto">`
      : `<video controls src="${escapedUrl}" style="max-width:100%;height:auto"></video>`;
    this.stepEditor?.nativeElement.focus();
    document.execCommand('insertHTML', false, html);
    if (this.stepEditor) this.stepContentHtml = this.stepEditor.nativeElement.innerHTML;
    if (type === 'image') this.imageUrl = '';
    else this.videoUrl = '';
    this.editorError = '';
  }

  async saveStep(): Promise<void> {
    const title = this.stepTitle.trim();
    const contentHtml = this.stepContentHtml.trim();
    const order = Number(this.stepOrder);
    if (!this.selectedFormCode || !title || !Number.isInteger(order) || order < 1) {
      this.editorError = 'Enter a title and a valid step order before saving.';
      return;
    }

    this.editorError = '';
    this.formHelpError = '';
    this.isSavingStep = true;
    try {
      const request = { stepOrder: order, title, contentHtml, tips: this.stepTips.trim() };
      if (this.editingStepId) {
        await this.formHelpStepsService.update(this.editingStepId, request);
      } else {
        await this.formHelpStepsService.create({ ...request, formCode: this.selectedFormCode });
      }
      await this.onSelectedFormChange();
      this.startNewStep();
    } catch (error) {
      console.error('Could not save form help step:', error);
      this.formHelpError = 'Could not save this step. Please try again.';
    } finally {
      this.isSavingStep = false;
      this.cdr.detectChanges();
    }
  }

  requestDeleteStep(step: FormHelpStep): void {
    this.pendingDeleteStep = step;
  }

  cancelDeleteStep(): void {
    if (this.isDeletingStep) return;
    this.pendingDeleteStep = null;
  }

  async confirmDeleteStep(): Promise<void> {
    const step = this.pendingDeleteStep;
    if (!step || this.isDeletingStep) return;
    this.formHelpError = '';
    this.isDeletingStep = true;
    try {
      await this.formHelpStepsService.delete(step.recordId);
      if (this.editingStepId === step.recordId) this.startNewStep();
      this.pendingDeleteStep = null;
      await this.onSelectedFormChange();
    } catch (error) {
      console.error('Could not delete form help step:', error);
      this.formHelpError = 'Could not delete this step. Please try again.';
    } finally {
      this.isDeletingStep = false;
      this.cdr.detectChanges();
    }
  }

  private getNextStepOrder(): number {
    return this.formHelpSteps.reduce((highest, step) => Math.max(highest, step.stepOrder), 0) + 1;
  }

  private getSafeMediaUrl(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const url = new URL(trimmed, document.baseURI);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
      return null;
    }
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character] || character);
  }

  get categories(): string[] {
    return Array.from(new Set(this.guides.map((guide) => guide.category))).sort((a, b) => a.localeCompare(b));
  }

  get filteredGuides(): HelpGuide[] {
    const q = this.searchText.trim().toLowerCase();
    return this.guides.filter((guide) => {
      const matchCategory = this.selectedCategory === 'ALL' || guide.category === this.selectedCategory;
      if (!matchCategory) {
        return false;
      }

      if (!q) {
        return true;
      }

      const haystack = `${guide.title} ${guide.summary} ${guide.steps.join(' ')} ${guide.tips.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }
}
