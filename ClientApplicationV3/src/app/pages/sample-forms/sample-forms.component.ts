import { CommonModule, DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { DynamicSectionComponent } from '../form-builder/dynamic-section/dynamic-section.component';
import { SampleField, SampleForm, SampleFormsService } from '../../services/SampleForms.service';
import { PageTitleService } from '../../services/PageTitle.service';

@Component({
  selector: 'app-sample-forms',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, ReactiveFormsModule, DynamicSectionComponent],
  providers: [DatePipe],
  template: `
    <main class="min-h-full bg-slate-50 p-2 sm:p-3 lg:p-3">
      <div class="flex flex-col items-stretch gap-6 lg:h-[83vh] lg:flex-row">
        <aside class="flex h-[83vh] min-h-0 w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:w-1/3 lg:shrink-0">
          <div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 class="font-semibold text-xl text-slate-900">Sample Form list</h2>
            <span class="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {{ sampleForms.length }}
            </span>
          </div>
          <div class="border-b border-slate-200 p-3">
            <label class="sr-only" for="sample-form-search">Search sample forms</label>
            <div class="relative">
              <mat-icon class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 align-middle"
                style="width:18px;height:18px;font-size:18px;margin-top:10px;">search</mat-icon>
              <input
                id="sample-form-search"
                type="search"
                [(ngModel)]="searchQuery"
                placeholder="Search sample forms..."
                class="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100">
            </div>
          </div>
          <div class="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            <div *ngIf="isLoading" class="p-4 text-center text-sm text-slate-600">
              Loading sample forms...
            </div>
            <div *ngIf="errorMessage" role="alert" class="rounded-lg bg-red-50 p-4 text-sm text-red-800">
              {{ errorMessage }}
            </div>
            <div *ngIf="!isLoading && !errorMessage && sampleForms.length === 0"
              class="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
              No sample forms are available. Check that the sample form database seed script has been applied.
            </div>
            <div *ngIf="!isLoading && !errorMessage && sampleForms.length > 0 && filteredSampleForms.length === 0"
              class="p-4 text-center text-sm text-slate-500">
              No sample forms match “{{ searchQuery }}”.
            </div>
            <button
              *ngFor="let sample of filteredSampleForms"
              type="button"
              (click)="selectSample(sample)"
              [attr.aria-pressed]="selectedSample === sample"
              [class.border-indigo-500]="selectedSample === sample"
              [class.bg-indigo-50]="selectedSample === sample"
              class="group flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:bg-slate-50">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                <mat-icon>{{ sample.icon }}</mat-icon>
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate font-semibold text-slate-900">
                    <span class="mr-1 text-xs font-medium text-red-500">#{{ sample.sortOrder }}</span>{{ sample.name }}
                  </span>
                  <span class="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    {{ countFields(sample.schema.fields) }}
                  </span>
                </span>
                <span class="mt-1 block text-sm leading-5 text-slate-600">{{ sample.description }}</span>
              </span>
            </button>
          </div>
        </aside>

        <section *ngIf="selectedSample; else noSampleSelected" class="flex min-h-[90vh] min-w-0 w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl lg:h-full lg:min-h-0 lg:flex-1">
        <div class="flex flex-col gap-3 border-b px-5 py-2 sm:flex-row sm:items-center sm:justify-between">
          <h1 class="min-w-0 truncate text-xl font-semibold text-gray-800">
            {{ selectedSample.name }}
          </h1>
          <div class="flex flex-wrap justify-end gap-2">
            <button type="button" (click)="openCreateForm()"
              class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              <mat-icon class="text-base" style="width:18px;height:18px;font-size:18px;">edit</mat-icon>
              Open in Form Designer
            </button>
            <button type="button" (click)="openAiFormBuilder()"
              class="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white hover:bg-violet-700">
              <mat-icon class="text-base" style="width:18px;height:18px;font-size:18px;">auto_awesome</mat-icon>
              Open in AI Form Builder
            </button>
          </div>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <form [formGroup]="previewForm" class="space-y-2">
          <app-dynamic-section
            [section]="{ fields: selectedSample.schema.fields }"
            [group]="previewForm"
            [formCode]="selectedSample.formCode">
          </app-dynamic-section>
        </form>
        </div>
        </section>
        <ng-template #noSampleSelected>
          <section class="flex min-h-[80vh] w-full items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 lg:h-full lg:flex-1">
            <div>
              <mat-icon class="mb-2 text-4xl text-slate-300">description</mat-icon>
              <p class="font-medium">Select a sample form to preview it</p>
            </div>
          </section>
        </ng-template>
      </div>
    </main>
  `,
  styles: []
})
export class SampleFormsComponent implements OnInit, OnDestroy {
  sampleForms: SampleForm[] = [];
  selectedSample: SampleForm | null = null;
  searchQuery = '';
  previewForm = new FormGroup({});
  isLoading = true;
  errorMessage = '';

  constructor(
    private readonly sampleFormsService: SampleFormsService,
    private readonly changeDetector: ChangeDetectorRef,
    private readonly pageTitle: PageTitleService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.loadSampleForms();
  }

  ngOnDestroy(): void {
    this.pageTitle.clearTitle();
  }

  get filteredSampleForms(): SampleForm[] {
    const query = this.searchQuery.trim().toLocaleLowerCase();
    if (!query) return this.sampleForms;

    return this.sampleForms.filter(sample =>
      sample.name.toLocaleLowerCase().includes(query) ||
      sample.description.toLocaleLowerCase().includes(query)
    );
  }

  private async loadSampleForms(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      this.sampleForms = await this.sampleFormsService.getAll();
      if (this.sampleForms.length > 0) {
        this.selectSample(this.sampleForms[0]);
      }
    } catch (error) {
      console.error('Failed to load sample forms from the database:', error);
      this.errorMessage = 'Unable to load sample forms from the database. Please try again later.';
    } finally {
      this.isLoading = false;
      this.changeDetector.markForCheck();
    }
  }

  selectSample(sample: SampleForm): void {
    this.selectedSample = sample;
    this.previewForm = this.createFormGroup(sample.schema.fields);
    this.pageTitle.setTitle(sample.name);
  }

  openCreateForm(): void {
    if (!this.selectedSample) return;

    sessionStorage.setItem('ai_generated_schema', JSON.stringify({
      formTitle: this.selectedSample.name,
      description: this.selectedSample.description,
      fields: this.selectedSample.schema.fields
    }));
    void this.router.navigate(['/dashboard/create-form']);
  }

  openAiFormBuilder(): void {
    if (!this.selectedSample) return;

    sessionStorage.setItem('ai_builder_state', JSON.stringify({
      schema: {
        formTitle: this.selectedSample.name,
        fields: this.selectedSample.schema.fields
      },
      description: `Use "${this.selectedSample.name}" as the starting form. Describe any changes you want to make.`,
    }));
    void this.router.navigate(['/dashboard/ai-form-builder']);
  }

  countFields(fields: SampleField[]): number {
    return fields.reduce((count, field) => {
      if (field.type === 'section' || field.type === 'repeater') {
        return count + this.countFields(field.fields ?? []);
      }
      return count + 1;
    }, 0);
  }

  private createFormGroup(fields: SampleField[]): FormGroup {
    const controls: Record<string, AbstractControl> = {};

    fields.forEach(field => {
      if (field.type === 'section') {
        controls[field.name] = this.createFormGroup(field.fields ?? []);
      } else if (field.type === 'repeater') {
        controls[field.name] = new FormArray([this.createFormGroup(field.fields ?? [])]);
      } else {
        const initialValue = field.type === 'checkbox' || field.type === 'toggle' ? false : '';
        controls[field.name] = new FormControl(
          initialValue,
          field.isRequired ? Validators.required : null
        );
      }
    });

    return new FormGroup(controls);
  }
}
