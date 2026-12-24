import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { AbstractControl, FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AIService } from '../../services/AI.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { DynamicSectionComponent } from '../form-builder/dynamic-section/dynamic-section.component';
import { SampleFormsService } from '../../services/SampleForms.service';
import { ConfirmPageExitPopupComponent } from '../../components/confirm-page-exit-popup.component';

@Component({
  selector: 'app-ai-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, DynamicSectionComponent, ConfirmPageExitPopupComponent],
  providers: [DatePipe],
  templateUrl: './ai-form-builder.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AIFormBuilderComponent implements OnInit, OnDestroy {
  description = '';
  isGenerating = false;
  responseElapsedSeconds = 0;
  responseDurationSeconds: number | null = null;
  isSavingSample = false;
  sampleSaved = false;
  generatedSchema: any = null;
  previewSections: any[] = [];
  previewForm = new FormGroup({});
  errorMessage = '';
  showJson = false;

  // Form identity carried from the designer so we can navigate back to the same form
  sourceFormCode = '';
  sourceFormRecordId = '';
  showLeaveConfirmationPopup = false;
  leaveConfirmationMessage = '';
  private leaveConfirmationResolver: ((confirmed: boolean) => void) | null = null;

  progressSteps = [
    { label: 'Analyzing your description',   icon: 'search', done: false, active: false },
    { label: 'Designing form sections',      icon: 'view_quilt', done: false, active: false },
    { label: 'Generating form fields',       icon: 'tune', done: false, active: false },
    { label: 'Applying types & validation',  icon: 'task_alt', done: false, active: false },
  ];
  private stepTimer: any;
  private responseTimer: ReturnType<typeof setInterval> | undefined;
  private responseStartedAt: number | null = null;
  private skipExitConfirmationOnce = false;

  examples = [
    'A job application form with full name, email, phone, date of birth, education, work experience, skills and resume upload',
    'A patient intake form with personal details, medical history, current medications and emergency contact',
    'An event registration form with name, email, ticket type dropdown, dietary preference and payment method',
    'A product feedback survey with rating, category, description and contact details',
    'A field service job card with job ID (hidden), service date, start/end time, priority dropdown, customer section (name, email, references repeater, asset section with warranty details nested section), site inspection section (GPS location, site condition notes, equipment list with maintenance schedule and usage statistics including repair history), and customer approval section (signature, feedback comments, job closure checkbox with invoice details)',
    'A site inspection form with GPS location capture, inspector name, inspection date and time, equipment list with running hours and last maintenance date, condition notes textarea, photo upload, warranty status checkbox, and technician signature with job closure confirmation',
    'A field maintenance report with job ID hidden field, technician details section (name, email, phone), asset section (asset ID, warranty checkbox, repair history repeater with repair date and description), site condition section (GPS location, notes), and approval section (customer signature, feedback, invoice amount and date)',
    'A delivery confirmation form with order ID hidden field, delivery date and time, customer section (name, email, contact number), items delivered repeater (item name, quantity, condition), GPS location capture, delivery notes textarea, recipient signature, and job closure checkbox',
    'An employee onboarding form with personal details, department and role dropdowns, joining date, laptop requirement toggle, document upload for ID proof, and manager approval section',
    'A leave request form with employee name, employee ID, leave type dropdown, start date, end date, reason textarea, attachment upload, and reporting manager approval',
    'A travel reimbursement form with employee details, trip dates, destination, expense category dropdown, amount number field, receipt upload repeater, and finance approval section',
    'A customer support ticket form with customer details, issue category dropdown, priority radio buttons, issue description, screenshot upload, and SLA acknowledgement checkbox',
    'A purchase request form with requester details, item list repeater (item name, quantity, estimated cost), vendor preference, business justification, and multi-level approval',
    'An incident report form with incident date and time, location, severity dropdown, people involved repeater, incident description, immediate action taken, and supervisor sign-off',
    'A vehicle inspection checklist with vehicle details, odometer reading, fuel level, tyre condition checkboxes, damages photo upload, remarks textarea, and driver signature',
    'A training feedback form with participant name, training topic, trainer rating scale, content quality rating, key learnings textarea, and improvement suggestions',
    'A vendor registration form with company details, contact person, GST and PAN fields, bank details section, service categories multiselect, and KYC document uploads',
    'A warehouse stock audit form with audit date, warehouse location, item scan section, expected vs actual quantity fields, variance reason dropdown, and auditor approval',
  ];

  private readonly STATE_KEY = 'ai_builder_state';

  constructor(
    private aiService: AIService,
    private router: Router,
    private toastr: ToastrNotificationService,
    private pageTitleService: PageTitleService,
    private sampleFormsService: SampleFormsService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('AI Form Builder');
    try {
      const saved = sessionStorage.getItem(this.STATE_KEY);
      if (saved) {
        const state = JSON.parse(saved);
        if (state.schema) {
          this.generatedSchema = this.normalizeSchema(state.schema);
          this.previewSections = this.createPreviewSections(this.generatedSchema);
          this.previewForm = this.createPreviewForm(this.generatedSchema);
          this.progressSteps.forEach(s => { s.done = true; s.active = false; });
        }
        if (state.description)     this.description       = state.description;
        if (state.formCode)        this.sourceFormCode    = state.formCode;
        if (state.formRecordId)    this.sourceFormRecordId = state.formRecordId;
      }
    } catch { /* ignore corrupt state */ }
    this.cdr.markForCheck();
  }

  ngOnDestroy() {
    clearInterval(this.stepTimer);
    this.stopResponseTimer();
  }

  canLeavePage(): boolean | Promise<boolean> {
    if (this.skipExitConfirmationOnce) {
      this.skipExitConfirmationOnce = false;
      return true;
    }

    const hasFormData = !!this.generatedSchema || !!this.description.trim() || !!this.sourceFormCode;
    if (!hasFormData) return true;

    const formName = String(
      this.generatedSchema?.title ||
      this.generatedSchema?.formTitle ||
      this.sourceFormCode ||
      'AI form'
    ).trim();
    this.leaveConfirmationMessage = `You are leaving "${formName}". Are you sure you want to leave this form?`;
    this.showLeaveConfirmationPopup = true;
    return new Promise<boolean>((resolve) => {
      this.leaveConfirmationResolver = resolve;
      this.cdr.markForCheck();
    });
  }

  resolveLeaveConfirmation(confirmed: boolean): void {
    this.showLeaveConfirmationPopup = false;
    const resolve = this.leaveConfirmationResolver;
    this.leaveConfirmationResolver = null;
    resolve?.(confirmed);
  }

  private resetSteps() {
    this.progressSteps.forEach(s => { s.done = false; s.active = false; });
  }

  formatResponseTime(totalSeconds: number): string {
    const elapsed = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private stopResponseTimer(): void {
    if (this.responseTimer !== undefined) {
      clearInterval(this.responseTimer);
      this.responseTimer = undefined;
    }
  }

  /** Normalize legacy AI schemas to the Designer/runtime root fields shape. */
  private normalizeSchema(schema: any): any {
    if (!schema || typeof schema !== 'object') return schema;

    const fields = Array.isArray(schema.fields)
      ? schema.fields
      : Array.isArray(schema.sections)
        ? schema.sections
        : [];
    const normalized: Record<string, any> = {
      ...schema,
      title: schema.title || schema.formTitle || 'Untitled Form',
      fields: this.normalizeFieldsRecursive(fields)
    };
    delete normalized['formTitle'];
    delete normalized['sections'];
    return normalized;
  }

  private normalizeFieldsRecursive(fields: any[]): any[] {
    return fields.map((field: any) => {
      const normalizedType = String(field?.type ?? 'text').trim().toLowerCase();
      const canonicalType = normalizedType === 'repeatable-section' ? 'repeater' : normalizedType;
      const normalized: any = {
        ...field,
        type: canonicalType
      };
      if (Array.isArray(field.optionItems)) {
        normalized.optionItems = field.optionItems.map((opt: any) => ({
          ...opt,
          text:  opt.text  ?? opt.label ?? String(opt.value ?? ''),
          value: opt.value ?? opt.text  ?? opt.label ?? ''
        }));
      }
      if (!Array.isArray(normalized.fields) && Array.isArray(normalized.children)) {
        normalized.fields = normalized.children;
        delete normalized.children;
      }
      if (Array.isArray(normalized.fields)) {
        normalized.fields = this.normalizeFieldsRecursive(normalized.fields);
      } else if (canonicalType === 'section' || canonicalType === 'repeater') {
        normalized.fields = [];
      }
      if (Array.isArray(normalized.children)) {
        normalized.children = this.normalizeFieldsRecursive(normalized.children);
      }
      return normalized;
    });
  }

  private createPreviewSections(schema: any): any[] {
    return [{
      id: 'ai-preview-root',
      name: 'aiPreviewRoot',
      type: 'section',
      label: schema?.title || 'Form',
      fields: schema?.fields ?? []
    }];
  }

  async generate(): Promise<void> {
    if (!this.description.trim()) return;
    // Capture existing schema BEFORE resetting so we can send it to the backend
    const existingSchema = this.generatedSchema ?? undefined;
    this.isGenerating = true;
    this.stopResponseTimer();
    this.responseStartedAt = Date.now();
    this.responseElapsedSeconds = 0;
    this.responseDurationSeconds = null;
    this.responseTimer = setInterval(() => {
      if (this.responseStartedAt !== null) {
        this.responseElapsedSeconds = Math.floor((Date.now() - this.responseStartedAt) / 1000);
        this.cdr.markForCheck();
      }
    }, 1000);
    this.errorMessage = '';
    this.resetSteps();

    // Animate steps every 900 ms while waiting for API
    let step = 0;
    this.progressSteps[0].active = true;
    this.stepTimer = setInterval(() => {
      if (step < this.progressSteps.length - 1) {
        this.progressSteps[step].active = false;
        this.progressSteps[step].done = true;
        step++;
        this.progressSteps[step].active = true;
        this.cdr.markForCheck();
      }
    }, 900);

    try {
      let schema = await this.aiService.generateForm(this.description, existingSchema);
      schema = this.normalizeSchema(schema);
      clearInterval(this.stepTimer);
      this.progressSteps.forEach(s => { s.active = false; s.done = true; });
      this.generatedSchema = schema;
      this.previewSections = this.createPreviewSections(schema);
      this.previewForm = this.createPreviewForm(schema);
      this.sampleSaved = false;
      sessionStorage.setItem(this.STATE_KEY, JSON.stringify({
        schema,
        description:   this.description,
        formCode:      this.sourceFormCode    || undefined,
        formRecordId:  this.sourceFormRecordId || undefined,
      }));
      // Clear prompt in modify mode so clicking Apply Changes again doesn't replay the same edit
      if (existingSchema) {
        this.description = '';
      }
      this.toastr.showSuccess('Form generated successfully!');
      this.cdr.markForCheck();
    } catch (err: any) {
      clearInterval(this.stepTimer);
      this.resetSteps();
      const responseError = err?.error;
      const details = Array.isArray(responseError?.details)
        ? responseError.details.join(' ')
        : '';
      this.errorMessage = [responseError?.error ?? 'Failed to generate form. Please try again.', details]
        .filter(Boolean)
        .join(' ');
      console.error('AI form generation failed:', {
        status: err?.status,
        message: this.errorMessage
      });
      this.toastr.showError(this.errorMessage);
      this.cdr.markForCheck();
    } finally {
      this.stopResponseTimer();
      if (this.responseStartedAt !== null) {
        this.responseElapsedSeconds = Math.floor((Date.now() - this.responseStartedAt) / 1000);
        this.responseDurationSeconds = this.responseElapsedSeconds;
        this.responseStartedAt = null;
      }
      this.isGenerating = false;
      this.cdr.markForCheck();
    }
  }

  openInDesigner(): void {
    if (!this.generatedSchema) return;
    sessionStorage.setItem('ai_generated_schema', JSON.stringify({
      ...this.generatedSchema,
      formCode:     this.sourceFormCode     || undefined,
      formRecordId: this.sourceFormRecordId || undefined,
    }));
    this.skipExitConfirmationOnce = true;
    this.router.navigate(['/dashboard/form-designer'], { queryParams: { source: 'ai' } });
  }

  clearSchema(): void {
    this.generatedSchema = null;
    this.previewSections = [];
    this.previewForm = new FormGroup({});
    this.sampleSaved = false;
    this.description = '';
    this.showJson = false;
    this.errorMessage = '';
    this.responseElapsedSeconds = 0;
    this.responseDurationSeconds = null;
    this.resetSteps();
    sessionStorage.removeItem(this.STATE_KEY);
    this.cdr.markForCheck();
  }

  async addToSampleForms(): Promise<void> {
    if (!this.generatedSchema || this.isSavingSample || this.sampleSaved) return;

    const fields = this.generatedSchema.fields ?? [];
    this.isSavingSample = true;
    this.cdr.markForCheck();

    try {
      await this.sampleFormsService.create({
        name: String(this.generatedSchema.title || this.generatedSchema.formTitle || '').trim() || 'AI Generated Form',
        description: this.description.trim() || 'AI-generated sample form.',
        icon: 'auto_awesome',
        schema: { fields }
      });
      this.sampleSaved = true;
      this.toastr.showSuccess('Form added to Sample Forms.');
    } catch (error: any) {
      console.error('Failed to add generated form to Sample Forms:', error);
      const message = error?.error?.detail
        ?? error?.error?.title
        ?? 'Unable to add this form to Sample Forms. Please try again.';
      this.toastr.showError(message);
    } finally {
      this.isSavingSample = false;
      this.cdr.markForCheck();
    }
  }

  toggleJsonView(): void {
    this.showJson = !this.showJson;
    this.cdr.markForCheck();
  }

  get totalFields(): number {
    if (!this.generatedSchema?.fields) return 0;
    const countFields = (fields: any[]): number =>
      fields.reduce((sum: number, f: any) =>
        sum + (f.type === 'section' || f.type === 'repeater' || f.type === 'repeatable-section'
          ? countFields([...(f.fields ?? []), ...(f.children ?? [])])
          : 1), 0);
    return countFields(this.generatedSchema.fields);
  }

  private createPreviewForm(schema: any): FormGroup {
    return this.createFormGroup(schema?.fields ?? []);
  }

  private createFormGroup(fields: any[]): FormGroup {
    const controls: Record<string, AbstractControl> = {};

    fields.forEach(field => {
      const fieldType = String(field.type ?? '').toLowerCase();
      const fieldName = field.name || field.id;
      if (!fieldName) return;

      if (fieldType === 'section') {
        controls[fieldName] = this.createFormGroup([
          ...(field.fields ?? []),
          ...(field.children ?? [])
        ]);
      } else if (fieldType === 'repeater' || fieldType === 'repeatable-section') {
        controls[fieldName] = new FormArray([
          this.createFormGroup([
            ...(field.fields ?? []),
            ...(field.children ?? [])
          ])
        ]);
      } else {
        const initialValue = fieldType === 'checkbox' || fieldType === 'toggle' ? false : '';
        controls[fieldName] = new FormControl(
          initialValue,
          field.isRequired ? Validators.required : null
        );
      }
    });

    return new FormGroup(controls);
  }

}
