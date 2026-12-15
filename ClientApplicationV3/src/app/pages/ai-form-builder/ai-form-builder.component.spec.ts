import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AIService } from '../../services/AI.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { SampleFormsService } from '../../services/SampleForms.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { AIFormBuilderComponent } from './ai-form-builder.component';

describe('AIFormBuilderComponent', () => {
  it('keeps the existing form available when a reprompt fails', async () => {
    const schema = {
      title: 'Service Request',
      fields: [{ type: 'text', name: 'requestTitle', label: 'Request title' }]
    };
    let submittedSchema: unknown;
    await TestBed.configureTestingModule({
      imports: [AIFormBuilderComponent],
      providers: [
        {
          provide: AIService,
          useValue: {
            generateForm: async (_description: string, existingSchema?: unknown) => {
              submittedSchema = existingSchema;
              throw { error: { error: 'The requested change could not be applied.' } };
            }
          }
        },
        { provide: Router, useValue: {} },
        {
          provide: ToastrNotificationService,
          useValue: { showError: () => undefined, showSuccess: () => undefined }
        },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: SampleFormsService, useValue: {} }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(AIFormBuilderComponent);
    const component = fixture.componentInstance;
    component.generatedSchema = schema;
    component.description = 'Add a priority field';

    await component.generate();

    expect(submittedSchema).toBe(schema);
    expect(component.generatedSchema).toBe(schema);
    expect(component.errorMessage).toContain('The requested change could not be applied.');
    expect(component.isGenerating).toBe(false);
  });

  it('keeps canonical root fields when previewing, opening the designer, and saving a sample', async () => {
    let savedSample: any;
    const schema = {
      title: 'Patient Intake',
      description: 'Patient information',
      type: 'section',
      layout: 'vertical',
      fields: [{
        type: 'section',
        name: 'personalDetails',
        label: 'Personal Details',
        fields: [
          {
            type: 'select',
            name: 'gender',
            label: 'Gender',
            optionItems: [
              { text: 'Male', value: 'male' },
              { text: 'Female', value: 'female' }
            ]
          },
          { type: 'gps', name: 'location', label: 'GPS location' },
          { type: 'signature', name: 'customerSignature', label: 'Customer signature' },
          { type: 'tags', name: 'interests', label: 'Interests' }
        ]
      }]
    };
    const navigate = vi.fn();
    await TestBed.configureTestingModule({
      imports: [AIFormBuilderComponent],
      providers: [
        { provide: AIService, useValue: { generateForm: async () => schema } },
        { provide: Router, useValue: { navigate } },
        {
          provide: ToastrNotificationService,
          useValue: { showError: () => undefined, showSuccess: () => undefined }
        },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        {
          provide: SampleFormsService,
          useValue: { create: async (sample: any) => { savedSample = sample; } }
        }
      ]
    }).compileComponents();
    const component = TestBed.createComponent(AIFormBuilderComponent).componentInstance;
    component.description = 'A patient intake form';

    await component.generate();

    expect(component.generatedSchema.fields[0].name).toBe('personalDetails');
    expect(component.generatedSchema.sections).toBeUndefined();
    expect(component.previewSections[0].fields).toBe(component.generatedSchema.fields);
    expect(component.totalFields).toBe(4);
    expect(component.generatedSchema.fields[0].fields.map((field: any) => field.type))
      .toEqual(['select', 'gps', 'signature', 'tags']);

    component.openInDesigner();
    const designerSchema = JSON.parse(sessionStorage.getItem('ai_generated_schema')!);
    expect(designerSchema.fields).toEqual(schema.fields);
    expect(designerSchema.sections).toBeUndefined();

    await component.addToSampleForms();
    expect(savedSample.schema.fields).toEqual(schema.fields);
    expect(savedSample.name).toBe('Patient Intake');
    expect(savedSample.description).toBe('A patient intake form');
    sessionStorage.removeItem('ai_generated_schema');
  });

  it('converts legacy root sections into canonical nested fields', async () => {
    const legacySchema = {
      formTitle: 'Legacy Form',
      sections: [{
        id: 'contact',
        type: 'section',
        label: 'Contact',
        fields: [{ type: 'text', name: 'email', label: 'Email' }]
      }]
    };
    await TestBed.configureTestingModule({
      imports: [AIFormBuilderComponent],
      providers: [
        { provide: AIService, useValue: { generateForm: async () => legacySchema } },
        { provide: Router, useValue: {} },
        {
          provide: ToastrNotificationService,
          useValue: { showError: () => undefined, showSuccess: () => undefined }
        },
        { provide: PageTitleService, useValue: { setTitle: () => undefined } },
        { provide: SampleFormsService, useValue: {} }
      ]
    }).compileComponents();
    const component = TestBed.createComponent(AIFormBuilderComponent).componentInstance;
    component.description = 'Legacy form';

    await component.generate();

    expect(component.generatedSchema.title).toBe('Legacy Form');
    expect(component.generatedSchema.sections).toBeUndefined();
    expect(component.generatedSchema.fields[0].fields[0].name).toBe('email');
  });
});
