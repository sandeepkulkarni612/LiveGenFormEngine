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
      formTitle: 'Service Request',
      sections: [{
        id: 'section_1',
        type: 'section',
        label: 'Request',
        fields: [{ type: 'text', name: 'requestTitle', label: 'Request title' }]
      }]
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
});
