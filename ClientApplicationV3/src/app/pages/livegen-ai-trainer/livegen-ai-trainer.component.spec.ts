import { of } from 'rxjs';
import { DatePipe } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { AIService } from '../../services/AI.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { LivegenAITrainerComponent, serializeTrainingPairs } from './livegen-ai-trainer.component';

describe('LivegenAITrainerComponent', () => {
  const prompt = { id: 'form-prompt-001', prompt: 'Create a contact form.' };
  const schema = {
    title: 'Contact Form',
    fields: [{ type: 'text', name: 'fullName', label: 'Full name' }]
  };

  it('loads the 100 prompts from the JSONL asset and renders a generated schema', async () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
      id: `form-prompt-${String(index + 1).padStart(3, '0')}`,
      prompt: `Prompt ${index + 1}`
    }));
    const content = entries.map(entry => JSON.stringify(entry)).join('\n');
    const generateForm = vi.fn(async () => schema);

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of(content) } },
        { provide: AIService, useValue: { generateForm } },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess: () => undefined, showError: () => undefined } }
      ]
    }).compileComponents();

    const component = TestBed.createComponent(LivegenAITrainerComponent).componentInstance;
    await component.loadPrompts();
    await component.generate();

    expect(component.prompts).toHaveLength(100);
    expect(generateForm).toHaveBeenCalledWith(entries[0].prompt);
    expect(component.generatedSchema?.['title']).toBe('Contact Form');
    expect(component.previewSections[0].fields).toEqual(schema.fields);
  });

  it('renders controls nested inside generated sections', async () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
      id: `form-prompt-${String(index + 1).padStart(3, '0')}`,
      prompt: `Prompt ${index + 1}`
    }));
    const content = entries.map(entry => JSON.stringify(entry)).join('\n');
    const nestedSchema = {
      title: 'Personal Details',
      fields: [{
        type: 'SECTION',
        name: 'personalDetails',
        label: 'Personal Details',
        fields: [{
          type: 'TEXT',
          name: 'fullName',
          label: 'Full name'
        }]
      }]
    };

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of(content) } },
        {
          provide: AIService,
          useValue: {
            generateForm: async () => nestedSchema,
            getTrainerState: async () => ({ currentIndex: 0, reviewedPairs: [] })
          }
        },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess: () => undefined, showError: () => undefined } },
        DatePipe
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LivegenAITrainerComponent);
    const component = fixture.componentInstance;
    await component.loadPrompts();
    await component.generate();
    fixture.detectChanges();

    expect(component.previewSections[0].fields[0].type).toBe('section');
    expect(component.previewSections[0].fields[0].fields[0].type).toBe('text');
    expect(fixture.nativeElement.querySelector('input[type="text"]')).not.toBeNull();
  });

  it('saves only approved prompt/schema pairs and emits the training JSONL shape', async () => {
    const content = Array.from({ length: 100 }, (_, index) =>
      JSON.stringify({
        id: `form-prompt-${String(index + 1).padStart(3, '0')}`,
        prompt: index === 0 ? prompt.prompt : `Prompt ${index + 1}`
      })
    ).join('\n');
    const saveTrainerReviewedPair = vi.fn(
      async (pair: { id: string; prompt: string; schema: Record<string, any> }) => pair
    );

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of(content) } },
        { provide: AIService, useValue: { generateForm: async () => schema, saveTrainerReviewedPair } },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess: () => undefined, showError: () => undefined } }
      ]
    }).compileComponents();

    const component = TestBed.createComponent(LivegenAITrainerComponent).componentInstance;
    await component.loadPrompts();
    component.generatedPromptId = prompt.id;
    component.generatedSchema = schema;

    await component.saveAsCorrect();

    expect(component.reviewedPairs).toEqual([{ ...prompt, schema }]);
    expect(serializeTrainingPairs(component.reviewedPairs)).toBe(
      `${JSON.stringify({ ...prompt, schema })}\n`
    );
    expect(saveTrainerReviewedPair).toHaveBeenCalledWith({ ...prompt, schema }, 1);
    expect(component.currentIndex).toBe(1);
  });

  it('restores database progress and saves the next prompt position', async () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
      id: `form-prompt-${String(index + 1).padStart(3, '0')}`,
      prompt: `Prompt ${index + 1}`
    }));
    const content = entries.map(entry => JSON.stringify(entry)).join('\n');
    const savedPair = { ...prompt, schema };
    const getTrainerState = vi.fn(async () => ({
      currentIndex: 7,
      reviewedPairs: [savedPair]
    }));
    const saveTrainerProgress = vi.fn(async () => undefined);

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of(content) } },
        { provide: AIService, useValue: { getTrainerState, saveTrainerProgress } },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess: () => undefined, showError: () => undefined } }
      ]
    }).compileComponents();

    const component = TestBed.createComponent(LivegenAITrainerComponent).componentInstance;
    component.ngOnInit();
    await vi.waitFor(() => expect(component.isLoadingState).toBe(false));

    expect(component.currentIndex).toBe(7);
    expect(component.reviewedPairs).toEqual([savedPair]);
    await component.selectPrompt(8);
    expect(saveTrainerProgress).toHaveBeenCalledWith(8);
    expect(component.currentIndex).toBe(8);
  });

  it('does not save a schema that belongs to a different prompt', async () => {
    const content = Array.from({ length: 100 }, (_, index) =>
      JSON.stringify({ id: `form-prompt-${index + 1}`, prompt: `Prompt ${index + 1}` })
    ).join('\n');
    const showSuccess = vi.fn();

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of(content) } },
        { provide: AIService, useValue: { generateForm: async () => schema } },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess, showError: () => undefined } }
      ]
    }).compileComponents();

    const component = TestBed.createComponent(LivegenAITrainerComponent).componentInstance;
    await component.loadPrompts();
    component.generatedPromptId = 'another-prompt';
    component.generatedSchema = schema;

    await component.saveAsCorrect();

    expect(component.reviewedPairs).toEqual([]);
    expect(showSuccess).not.toHaveBeenCalled();
  });

  it('updates the visible response timer while generation is pending and records its duration', async () => {
    let resolveGeneration!: (value: typeof schema) => void;
    const generateForm = vi.fn(() => new Promise<typeof schema>(resolve => {
      resolveGeneration = resolve;
    }));

    await TestBed.configureTestingModule({
      imports: [LivegenAITrainerComponent],
      providers: [
        { provide: HttpClient, useValue: { get: () => of('') } },
        { provide: AIService, useValue: { generateForm } },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: ToastrNotificationService, useValue: { showSuccess: () => undefined, showError: () => undefined } }
      ]
    }).compileComponents();

    const component = TestBed.createComponent(LivegenAITrainerComponent).componentInstance;
    component.prompts = [prompt];
    vi.useFakeTimers();
    const generation = component.generate();

    await vi.advanceTimersByTimeAsync(2100);
    expect(component.responseElapsedSeconds).toBeGreaterThanOrEqual(2);
    expect(component.formatResponseTime(component.responseElapsedSeconds)).toBe('00:02');

    resolveGeneration(schema);
    await generation;
    expect(component.responseDurationSeconds).toBeGreaterThanOrEqual(2);
    expect(component.isGenerating).toBe(false);
    vi.useRealTimers();
  });
});
