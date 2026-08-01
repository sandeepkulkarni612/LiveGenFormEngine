import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AIService } from '../../services/AI.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { PageTitleService } from '../../services/PageTitle.service';

@Component({
  selector: 'app-ai-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-form-builder.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AIFormBuilderComponent implements OnInit, OnDestroy {
  description = '';
  isGenerating = false;
  generatedSchema: any = null;
  errorMessage = '';
  showJson = false;

  // Form identity carried from the designer so we can navigate back to the same form
  sourceFormCode = '';
  sourceFormRecordId = '';

  progressSteps = [
    { label: 'Analyzing your description',   icon: '🔍', done: false, active: false },
    { label: 'Designing form sections',       icon: '📐', done: false, active: false },
    { label: 'Generating form fields',        icon: '⚙️', done: false, active: false },
    { label: 'Applying types & validation',   icon: '✅', done: false, active: false },
  ];
  private stepTimer: any;

  examples = [
    'A job application form with full name, email, phone, date of birth, education, work experience, skills and resume upload',
    'A patient intake form with personal details, medical history, current medications and emergency contact',
    'An event registration form with name, email, ticket type dropdown, dietary preference and payment method',
    'A product feedback survey with rating, category, description and contact details',
    'A field service job card with job ID (hidden), service date, start/end time, priority dropdown, customer section (name, email, references repeater, asset section with warranty details nested section), site inspection section (GPS location, site condition notes, equipment list with maintenance schedule and usage statistics including repair history), and customer approval section (signature, feedback comments, job closure checkbox with invoice details)',
    'A site inspection form with GPS location capture, inspector name, inspection date and time, equipment list with running hours and last maintenance date, condition notes textarea, photo upload, warranty status checkbox, and technician signature with job closure confirmation',
    'A field maintenance report with job ID hidden field, technician details section (name, email, phone), asset section (asset ID, warranty checkbox, repair history repeater with repair date and description), site condition section (GPS location, notes), and approval section (customer signature, feedback, invoice amount and date)',
    'A delivery confirmation form with order ID hidden field, delivery date and time, customer section (name, email, contact number), items delivered repeater (item name, quantity, condition), GPS location capture, delivery notes textarea, recipient signature, and job closure checkbox',
  ];

  private readonly STATE_KEY = 'ai_builder_state';

  constructor(
    private aiService: AIService,
    private router: Router,
    private toastr: ToastrNotificationService,
    private pageTitleService: PageTitleService,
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
  }

  private resetSteps() {
    this.progressSteps.forEach(s => { s.done = false; s.active = false; });
  }

  /**
   * Convert testchildrens.json-style flat fields array into sections[].
   * Section-type fields at the root level become top-level sections.
   * Regular fields before the first section are grouped into a "General" prefix section.
   */
  private flatFieldsToSections(schema: any): any {
    const fields: any[] = schema.fields ?? [];
    const sectionFields = fields.filter((f: any) => f.type === 'section' || f.type === 'repeater');
    const regularFields = fields.filter((f: any) => f.type !== 'section' && f.type !== 'repeater');

    if (sectionFields.length === 0) {
      // No section-type fields — wrap all in a single section
      schema.sections = [{ id: 'section_1', type: 'section', label: 'Form Fields', fields }];
    } else {
      schema.sections = [];
      if (regularFields.length > 0) {
        schema.sections.push({ id: 'section_general', type: 'section', label: 'General', fields: regularFields });
      }
      sectionFields.forEach((sf: any, i: number) => {
        schema.sections.push({
          id:     sf.name || `section_${i + 1}`,
          type:   'section',
          label:  sf.label,
          fields: sf.fields ?? []
        });
      });
    }
    delete schema.fields;
    return schema;
  }

  /**
   * Normalise AI-generated optionItems so the form engine always receives
   * { text, value } instead of { label, value } that the AI may produce.
   * Recurses into nested section/repeater fields.
   */
  private normalizeSchema(schema: any): any {
    if (!schema) return schema;
    if (!schema.sections && schema.fields) {
      schema = this.flatFieldsToSections(schema);
    }
    if (!schema?.sections) return schema;
    schema.sections.forEach((section: any) => {
      this.normalizeFieldsRecursive(section.fields ?? []);
    });
    return schema;
  }

  private normalizeFieldsRecursive(fields: any[]): void {
    fields.forEach((field: any) => {
      if (Array.isArray(field.optionItems)) {
        field.optionItems = field.optionItems.map((opt: any) => ({
          text:  opt.text  ?? opt.label ?? String(opt.value ?? ''),
          value: opt.value ?? opt.text  ?? opt.label ?? ''
        }));
      }
      if (Array.isArray(field.fields)) {
        this.normalizeFieldsRecursive(field.fields);
      }
    });
  }

  async generate(): Promise<void> {
    if (!this.description.trim()) return;
    // Capture existing schema BEFORE resetting so we can send it to the backend
    const existingSchema = this.generatedSchema ?? undefined;
    this.isGenerating = true;
    this.errorMessage = '';
    this.generatedSchema = null;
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
      if (!schema.sections && schema.fields) {
        schema = this.flatFieldsToSections(schema);
      }
      schema = this.normalizeSchema(schema);
      clearInterval(this.stepTimer);
      this.progressSteps.forEach(s => { s.active = false; s.done = true; });
      this.generatedSchema = schema;
      sessionStorage.setItem(this.STATE_KEY, JSON.stringify({
        schema,
        description:   this.description,
        formCode:      this.sourceFormCode    || undefined,
        formRecordId:  this.sourceFormRecordId || undefined,
      }));
      this.toastr.showSuccess('Form generated successfully!');
      this.cdr.markForCheck();
    } catch (err: any) {
      clearInterval(this.stepTimer);
      this.resetSteps();
      this.errorMessage = err?.error?.error ?? 'Failed to generate form. Please try again.';
      this.toastr.showError(this.errorMessage);
      this.cdr.markForCheck();
    } finally {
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
    this.router.navigate(['/dashboard/form-designer'], { queryParams: { source: 'ai' } });
  }

  clearSchema(): void {
    this.generatedSchema = null;
    this.description = '';
    this.showJson = false;
    this.errorMessage = '';
    this.resetSteps();
    sessionStorage.removeItem(this.STATE_KEY);
    this.cdr.markForCheck();
  }

  toggleJsonView(): void {
    this.showJson = !this.showJson;
    this.cdr.markForCheck();
  }

  get totalFields(): number {
    if (!this.generatedSchema?.sections) return 0;
    const countFields = (fields: any[]): number =>
      fields.reduce((sum: number, f: any) =>
        sum + (f.type === 'section' || f.type === 'repeater'
          ? countFields(f.fields ?? [])
          : 1), 0);
    return this.generatedSchema.sections.reduce(
      (sum: number, s: any) => sum + countFields(s.fields ?? []), 0
    );
  }

  /** Returns true for field types that should span both columns */
  isFullWidth(field: any): boolean {
    return ['textarea', 'file', 'radio', 'multiselect', 'range'].includes(field.type?.toLowerCase());
  }

  /** Returns the HTML input type for native input elements */
  inputType(type: string): string {
    const map: Record<string, string> = {
      text: 'text', email: 'email', tel: 'tel', number: 'number',
      url: 'url', password: 'password', date: 'date', time: 'time', datetime: 'datetime-local'
    };
    return map[type?.toLowerCase()] ?? 'text';
  }

  isNativeInput(type: string): boolean {
    return ['text','email','tel','number','url','password','date','time','datetime'].includes(type?.toLowerCase());
  }

  fieldTypeClass(type: string): string {
    const map: Record<string, string> = {
      text:        'bg-blue-50 text-blue-700',
      email:       'bg-purple-50 text-purple-700',
      tel:         'bg-green-50 text-green-700',
      number:      'bg-yellow-50 text-yellow-700',
      password:    'bg-slate-100 text-slate-700',
      url:         'bg-sky-50 text-sky-700',
      date:        'bg-orange-50 text-orange-700',
      time:        'bg-amber-50 text-amber-700',
      datetime:    'bg-lime-50 text-lime-700',
      select:      'bg-pink-50 text-pink-700',
      multiselect: 'bg-fuchsia-50 text-fuchsia-700',
      radio:       'bg-indigo-50 text-indigo-700',
      checkbox:    'bg-teal-50 text-teal-700',
      textarea:    'bg-gray-100 text-gray-700',
      toggle:      'bg-cyan-50 text-cyan-700',
      file:        'bg-rose-50 text-rose-700',
      range:       'bg-violet-50 text-violet-700',
      hidden:      'bg-gray-50 text-gray-400',
      gps:         'bg-emerald-50 text-emerald-700',
      signature:   'bg-amber-50 text-amber-700',
      section:     'bg-violet-100 text-violet-700',
      repeater:    'bg-indigo-50 text-indigo-700',
    };
    return map[type?.toLowerCase()] ?? 'bg-gray-100 text-gray-600';
  }
}
