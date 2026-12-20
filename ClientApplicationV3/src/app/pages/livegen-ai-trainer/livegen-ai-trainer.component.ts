import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { AIService, AITrainerReviewedPair } from '../../services/AI.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { DynamicSectionComponent } from '../form-builder/dynamic-section/dynamic-section.component';

interface TrainerPrompt {
  id: string;
  prompt: string;
}

export function serializeTrainingPairs(pairs: AITrainerReviewedPair[]): string {
  return pairs.map(pair => JSON.stringify(pair)).join('\n') + (pairs.length ? '\n' : '');
}

@Component({
  selector: 'app-livegen-ai-trainer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, DynamicSectionComponent],
  templateUrl: './livegen-ai-trainer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LivegenAITrainerComponent implements OnInit, OnDestroy {
  prompts: TrainerPrompt[] = [];
  currentIndex = 0;
  generatedPromptId = '';
  generatedSchema: Record<string, any> | null = null;
  previewSections: any[] = [];
  previewForm = new FormGroup({});
  reviewedPairs: AITrainerReviewedPair[] = [];
  isLoadingPrompts = true;
  isLoadingState = true;
  isSavingProgress = false;
  isSavingReview = false;
  isGenerating = false;
  responseElapsedSeconds = 0;
  responseDurationSeconds: number | null = null;
  errorMessage = '';

  private responseTimer: ReturnType<typeof setInterval> | undefined;
  private responseStartedAt: number | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly aiService: AIService,
    private readonly pageTitleService: PageTitleService,
    private readonly toastr: ToastrNotificationService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Livegen AI Trainer');
    void this.initializeTrainer();
  }

  ngOnDestroy(): void {
    this.stopResponseTimer();
  }

  formatResponseTime(totalSeconds: number): string {
    const elapsed = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  async loadPrompts(): Promise<void> {
    this.isLoadingPrompts = true;
    this.errorMessage = '';
    try {
      const url = new URL('livegen-form-prompts.jsonl', document.baseURI).toString();
      const content = await firstValueFrom(this.http.get(url, { responseType: 'text' }));
      const prompts = content.split(/\r?\n/)
        .filter(line => line.trim().length > 0)
        .map((line, index) => {
          let entry: any;
          try {
            entry = JSON.parse(line);
          } catch (error) {
            throw new Error(`Prompt line ${index + 1} is not valid JSON: ${String(error)}`);
          }
          if (typeof entry.id !== 'string' || !entry.id.trim() ||
              typeof entry.prompt !== 'string' || !entry.prompt.trim()) {
            throw new Error(`Prompt line ${index + 1} must contain a non-empty id and prompt.`);
          }
          return { id: entry.id, prompt: entry.prompt } as TrainerPrompt;
        });

      if (prompts.length !== 100 || new Set(prompts.map(prompt => prompt.id)).size !== 100) {
        throw new Error(`Expected exactly 100 prompts with unique IDs; found ${prompts.length}.`);
      }

      this.prompts = prompts;
      this.currentIndex = Math.min(this.currentIndex, prompts.length - 1);
    } catch (error: any) {
      this.errorMessage = error?.message || 'Could not load the 100 training prompts.';
      console.error('Failed to load Livegen AI Trainer prompts:', error);
    } finally {
      this.isLoadingPrompts = false;
      this.cdr.markForCheck();
    }
  }

  private async initializeTrainer(): Promise<void> {
    await this.loadPrompts();
    await this.loadTrainerState();
    this.currentIndex = Math.min(this.currentIndex, Math.max(0, this.prompts.length - 1));
    this.cdr.markForCheck();
  }

  private async loadTrainerState(): Promise<void> {
    this.isLoadingState = true;
    try {
      const state = await this.aiService.getTrainerState();
      if (!Number.isInteger(state.currentIndex) || state.currentIndex < 0 ||
          !Array.isArray(state.reviewedPairs)) {
        throw new Error('The saved trainer state has an unexpected format.');
      }
      this.currentIndex = state.currentIndex;
      this.reviewedPairs = state.reviewedPairs;
    } catch (error: any) {
      this.appendError(error?.error?.detail || error?.message ||
        'Could not load saved trainer progress from the database.');
      console.error('Failed to load Livegen AI Trainer state:', error);
    } finally {
      this.isLoadingState = false;
      this.cdr.markForCheck();
    }
  }

  async generate(): Promise<void> {
    const prompt = this.currentPrompt;
    if (!prompt || this.isGenerating) return;

    this.isGenerating = true;
    this.errorMessage = '';
    this.generatedSchema = null;
    this.generatedPromptId = '';
    this.previewSections = [];
    this.previewForm = new FormGroup({});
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
    this.cdr.markForCheck();

    try {
      const schema = this.normalizeSchema(await this.aiService.generateForm(prompt.prompt));
      if (!schema || !Array.isArray(schema['fields']) || schema['fields'].length === 0) {
        throw new Error('The model response did not contain a form fields array.');
      }
      this.generatedSchema = schema;
      this.generatedPromptId = prompt.id;
      this.previewSections = this.createPreviewSections(schema);
      this.previewForm = this.createPreviewForm(schema);
      this.toastr.showSuccess('Form generated. Review the JSON and rendered form.');
    } catch (error: any) {
      const responseError = error?.error;
      const details = Array.isArray(responseError?.details) ? responseError.details.join(' ') : '';
      this.errorMessage = [
        responseError?.error || responseError?.title || error?.message || 'Form generation failed.',
        details
      ].filter(Boolean).join(' ');
      console.error('Livegen AI Trainer generation failed:', error);
      this.toastr.showError(this.errorMessage);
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

  private stopResponseTimer(): void {
    if (this.responseTimer !== undefined) {
      clearInterval(this.responseTimer);
      this.responseTimer = undefined;
    }
  }

  async selectPrompt(index: number): Promise<void> {
    if (this.isGenerating || this.isSavingProgress || this.isSavingReview ||
        index < 0 || index >= this.prompts.length) return;
    this.showPrompt(index);
    this.isSavingProgress = true;
    try {
      await this.aiService.saveTrainerProgress(index);
    } catch (error: any) {
      this.appendError(error?.error?.detail || error?.message ||
        'Could not save your current prompt position to the database.');
      console.error('Failed to save Livegen AI Trainer progress:', error);
    } finally {
      this.isSavingProgress = false;
    }
    this.cdr.markForCheck();
  }

  private showPrompt(index: number): void {
    this.currentIndex = index;
    this.generatedPromptId = '';
    this.generatedSchema = null;
    this.previewSections = [];
    this.previewForm = new FormGroup({});
    this.errorMessage = '';
    this.cdr.markForCheck();
  }

  previousPrompt(): Promise<void> {
    return this.selectPrompt(this.currentIndex - 1);
  }

  nextPrompt(): Promise<void> {
    return this.selectPrompt(this.currentIndex + 1);
  }

  async saveAsCorrect(): Promise<void> {
    const prompt = this.currentPrompt;
    if (!prompt || !this.generatedSchema || this.generatedPromptId !== prompt.id ||
        this.isSavingReview) return;

    const pair: AITrainerReviewedPair = {
      id: prompt.id,
      prompt: prompt.prompt,
      schema: this.generatedSchema
    };
    const savedIndex = this.currentIndex;
    const nextIndex = Math.min(savedIndex + 1, this.prompts.length - 1);
    this.isSavingReview = true;
    try {
      const savedPair = await this.aiService.saveTrainerReviewedPair(pair, nextIndex);
      const existingIndex = this.reviewedPairs.findIndex(saved => saved.id === savedPair.id);
      const updatedPairs = [...this.reviewedPairs];
      if (existingIndex >= 0) updatedPairs[existingIndex] = savedPair;
      else updatedPairs.push(savedPair);
      this.reviewedPairs = updatedPairs;
      if (nextIndex !== savedIndex) this.showPrompt(nextIndex);
      this.toastr.showSuccess(
        nextIndex === savedIndex
          ? 'Reviewed example and progress saved to the database.'
          : 'Reviewed example saved. Moving to the next prompt.'
      );
    } catch (error: any) {
      console.error('Failed to save reviewed training pair:', error);
      const message = error?.error?.detail || error?.error?.title ||
        'Could not save this reviewed example to the database.';
      this.appendError(message);
      this.toastr.showError(message);
    } finally {
      this.isSavingReview = false;
    }
    this.cdr.markForCheck();
  }

  downloadReviewedPairs(): void {
    if (!this.reviewedPairs.length) return;
    const promptOrder = new Map(this.prompts.map((prompt, index) => [prompt.id, index]));
    const orderedPairs = [...this.reviewedPairs].sort(
      (left, right) => (promptOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER)
        - (promptOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER)
    );
    const blob = new Blob([serializeTrainingPairs(orderedPairs)], { type: 'application/x-ndjson' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'training-pairs.jsonl';
    link.click();
    URL.revokeObjectURL(objectUrl);
  }

  get currentPrompt(): TrainerPrompt | null {
    return this.prompts[this.currentIndex] ?? null;
  }

  get currentPairSaved(): boolean {
    return !!this.currentPrompt && this.reviewedPairs.some(pair => pair.id === this.currentPrompt?.id);
  }

  get reviewedCount(): number {
    return this.reviewedPairs.filter(pair => this.prompts.some(prompt => prompt.id === pair.id)).length;
  }

  get totalFields(): number {
    const count = (fields: any[]): number => fields.reduce((total, field) => {
      const children = [...(field.fields ?? []), ...(field.children ?? [])];
      return total + (children.length ? count(children) : 1);
    }, 0);
    return count(this.generatedSchema?.['fields'] ?? []);
  }

  private appendError(message: string): void {
    this.errorMessage = [this.errorMessage, message].filter(Boolean).join(' ');
  }

  private normalizeSchema(schema: any): Record<string, any> {
    if (!schema || typeof schema !== 'object') {
      throw new Error('The model returned an invalid form schema.');
    }
    const fields = Array.isArray(schema.fields)
      ? schema.fields
      : Array.isArray(schema.sections)
        ? schema.sections
        : [];
    const normalized = {
      ...schema,
      title: schema.title || schema.formTitle || 'Untitled Form',
      fields: this.normalizeFieldsRecursive(fields)
    };
    delete normalized.formTitle;
    delete normalized.sections;
    return normalized;
  }

  private normalizeFieldsRecursive(fields: any[]): any[] {
    return fields.map(field => {
      const normalized = { ...field };
      if (typeof field.type === 'string') {
        normalized.type = field.type.trim().toLowerCase();
      }
      if (Array.isArray(field.optionItems)) {
        normalized.optionItems = field.optionItems.map((option: any) => ({
          ...option,
          text: option.text ?? option.label ?? String(option.value ?? ''),
          value: option.value ?? option.text ?? option.label ?? ''
        }));
      }
      if (!Array.isArray(normalized.fields) && Array.isArray(normalized.children)) {
        normalized.fields = normalized.children;
        delete normalized.children;
      }
      if (Array.isArray(normalized.fields)) {
        normalized.fields = this.normalizeFieldsRecursive(normalized.fields);
      }
      return normalized;
    });
  }

  private createPreviewSections(schema: Record<string, any>): any[] {
    return [{
      id: 'ai-trainer-preview-root',
      name: 'aiTrainerPreviewRoot',
      type: 'section',
      label: schema['title'] || 'Form',
      fields: schema['fields']
    }];
  }

  private createPreviewForm(schema: Record<string, any>): FormGroup {
    return this.createFormGroup(schema['fields'] ?? []);
  }

  private createFormGroup(fields: any[]): FormGroup {
    const controls: Record<string, AbstractControl> = {};
    for (const field of fields) {
      const name = field.name || field.id;
      if (!name) continue;
      const type = String(field.type ?? '').toLowerCase();
      if (type === 'section') {
        controls[name] = this.createFormGroup([...(field.fields ?? []), ...(field.children ?? [])]);
      } else if (type === 'repeater' || type === 'repeatable-section') {
        controls[name] = new FormArray([
          this.createFormGroup([...(field.fields ?? []), ...(field.children ?? [])])
        ]);
      } else {
        controls[name] = new FormControl(
          type === 'checkbox' || type === 'toggle' ? false : '',
          field.isRequired ? Validators.required : null
        );
      }
    }
    return new FormGroup(controls);
  }
}
