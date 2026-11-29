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
});
