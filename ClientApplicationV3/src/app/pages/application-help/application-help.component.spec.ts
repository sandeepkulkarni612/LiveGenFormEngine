import { TestBed } from '@angular/core/testing';
import { PageTitleService } from '../../services/PageTitle.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { FormHelpStepsService } from '../../services/FormHelpSteps.service';
import { ApplicationHelpComponent } from './application-help.component';

describe('ApplicationHelpComponent', () => {
  it('loads forms and previews and creates an ordered form help step', async () => {
    const formHelpStepsService = {
      getByForm: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({
        recordId: 'step-1',
        formCode: 'FORM-1',
        stepOrder: 1,
        title: 'Start here',
        contentHtml: '<p>Open the form.</p>',
        tips: ''
      }),
      update: vi.fn(),
      delete: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationHelpComponent],
      providers: [
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        {
          provide: FormCSSService,
          useValue: {
            GetAllFormList: vi.fn().mockResolvedValue([
              { formCode: 'FORM-1', clientFormName: 'Inspection Form' }
            ])
          }
        },
        { provide: FormHelpStepsService, useValue: formHelpStepsService }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationHelpComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.availableForms).toEqual([
      { formCode: 'FORM-1', formName: 'Inspection Form' }
    ]);
    const legacyHelpCards = fixture.nativeElement.querySelector('[data-testid="legacy-help-cards"]') as HTMLElement;
    expect(legacyHelpCards.style.display).toBe('none');

    component.selectedFormCode = 'FORM-1';
    await component.onSelectedFormChange();
    component.stepTitle = 'Start here';
    const editor = fixture.nativeElement.querySelector('[aria-label="Rich help step instructions"]') as HTMLDivElement;
    editor.innerHTML = '<p>Open the form.</p>';
    editor.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.stepContentHtml).toBe('<p>Open the form.</p>');

    const preview = fixture.nativeElement.querySelector('.bg-teal-50\\/50') as HTMLElement | null;
    expect(preview?.textContent).toContain('Open the form.');

    await component.saveStep();
    expect(formHelpStepsService.create).toHaveBeenCalledWith({
      formCode: 'FORM-1',
      stepOrder: 1,
      title: 'Start here',
      contentHtml: '<p>Open the form.</p>',
      tips: ''
    });

    component.stepTitle = 'Title only';
    component.stepContentHtml = '';
    const tipsInput = fixture.nativeElement.querySelector('[name="stepTips"]') as HTMLTextAreaElement;
    tipsInput.value = 'Check the required fields.';
    tipsInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.bg-teal-50\\/50')?.textContent)
      .toContain('Check the required fields.');
    await component.saveStep();
    expect(formHelpStepsService.create).toHaveBeenLastCalledWith({
      formCode: 'FORM-1',
      stepOrder: 1,
      title: 'Title only',
      contentHtml: '',
      tips: 'Check the required fields.'
    });

    fixture.destroy();
  });

  it('sorts loaded steps and chooses the next available order', async () => {
    const formHelpStepsService = {
      getByForm: vi.fn().mockResolvedValue([
        {
          recordId: 'step-2',
          formCode: 'FORM-1',
          stepOrder: 2,
          title: 'Second step',
          contentHtml: '',
          tips: '',
          createdAt: '',
          updatedAt: ''
        },
        {
          recordId: 'step-1',
          formCode: 'FORM-1',
          stepOrder: 1,
          title: 'First step',
          contentHtml: '',
          tips: '',
          createdAt: '',
          updatedAt: ''
        }
      ]),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationHelpComponent],
      providers: [
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        { provide: FormCSSService, useValue: { GetAllFormList: vi.fn().mockResolvedValue([]) } },
        { provide: FormHelpStepsService, useValue: formHelpStepsService }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationHelpComponent);
    const component = fixture.componentInstance;
    component.selectedFormCode = 'FORM-1';

    await component.onSelectedFormChange();

    expect(component.formHelpSteps.map(step => step.title)).toEqual(['First step', 'Second step']);
    expect(component.stepOrder).toBe(3);
    fixture.destroy();
  });

  it('shows a save error and clears the saving state when create fails', async () => {
    const formHelpStepsService = {
      getByForm: vi.fn(),
      create: vi.fn().mockRejectedValue(new Error('Request failed')),
      update: vi.fn(),
      delete: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationHelpComponent],
      providers: [
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        { provide: FormCSSService, useValue: { GetAllFormList: vi.fn().mockResolvedValue([]) } },
        { provide: FormHelpStepsService, useValue: formHelpStepsService }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationHelpComponent);
    const component = fixture.componentInstance;
    component.selectedFormCode = 'FORM-1';
    component.stepTitle = 'Start here';

    await component.saveStep();

    expect(component.formHelpError).toBe('Could not save this step. Please try again.');
    expect(component.isSavingStep).toBe(false);
    fixture.destroy();
  });

  it('asks for confirmation before deleting a help step', async () => {
    const step = {
      recordId: 'step-1',
      formCode: 'FORM-1',
      stepOrder: 1,
      title: 'Start here',
      contentHtml: '',
      tips: '',
      createdAt: '',
      updatedAt: ''
    };
    const formHelpStepsService = {
      getByForm: vi.fn().mockResolvedValue([step]),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined)
    };

    await TestBed.configureTestingModule({
      imports: [ApplicationHelpComponent],
      providers: [
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        { provide: FormCSSService, useValue: { GetAllFormList: vi.fn().mockResolvedValue([]) } },
        { provide: FormHelpStepsService, useValue: formHelpStepsService }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplicationHelpComponent);
    const component = fixture.componentInstance;
    component.selectedFormCode = 'FORM-1';
    component.formHelpSteps = [step];

    component.requestDeleteStep(step);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')?.textContent).toContain('Delete “Start here”?');
    expect(formHelpStepsService.delete).not.toHaveBeenCalled();

    component.cancelDeleteStep();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.pendingDeleteStep).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
    expect(formHelpStepsService.delete).not.toHaveBeenCalled();

    component.requestDeleteStep(step);
    await component.confirmDeleteStep();

    expect(formHelpStepsService.delete).toHaveBeenCalledWith('step-1');
    expect(component.pendingDeleteStep).toBeNull();
    expect(component.isDeletingStep).toBe(false);
    fixture.destroy();
  });
});
