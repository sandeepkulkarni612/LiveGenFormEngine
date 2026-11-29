import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormGroup } from '@angular/forms';
import { EnvService } from '../../services/EnvService';
import { UtilityHelperService } from '../../utils/UtilityHelper.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { MobileFormComponent } from './mobile-form.component';
import { of } from 'rxjs';

describe('MobileFormComponent', () => {
  it('shows assigned jobs and actions immediately after QR verification', async () => {
    let routeQuery: Record<string, string> = { formCode: 'FORM' };
    let routeFragment = '';
    const routeSnapshot = {
      queryParamMap: {
        get: (name: string) => routeQuery[name] ?? null
      },
      get fragment() {
        return routeFragment;
      }
    };
    const httpPost = vi.fn((url: string, _payload?: any, _options?: any) => {
      if (url.includes('CompleteMyAssignedMobileJob')) {
        return of(null);
      }
      if (url.includes('InsertCheckBoxList')) {
        return of({ success: true });
      }
      return of([{ apiData: { Result: 'Success', ResultGuid: 'submitted-record' } }]);
    });

    const httpGet = vi.fn((url: string) => {
      if (url.includes('GenerateSecrateKeyToken')) {
        return of({
          IsValid: true,
          SecretToken: 'verified-token',
          QrSecrateKey: 'ABCD-EFGH-IJKL'
        });
      }
      if (url.includes('GetFormDesignCssService')) {
        return of([{
          clientFormName: 'Test form',
          formJson: {
            fields: [
              {
                type: 'section',
                name: 'customer',
                fields: [
                  { type: 'text', name: 'customername' },
                  {
                    type: 'multiselect',
                    name: 'categories',
                    optionItems: [{ value: 'priority' }, { value: 'standard' }]
                  }
                ]
              },
              {
                type: 'repeater',
                name: 'items',
                fields: [
                  { type: 'text', name: 'itemname' },
                  { type: 'number', name: 'quantity' }
                ]
              }
            ]
          }
        }]);
      }
      if (url.includes('GetListOfAllMobileUsers')) {
        return of({ apiData: [] });
      }
      if (url.includes('GetMyAssignedMobileJobs')) {
        return of({
          apiData: [
            { FormCode: 'FORM', FormName: 'Current form job' },
            { FormCode: 'OTHER-FORM', FormName: 'Other form job' },
            { formCode: ' form ', FormName: 'Case-insensitive current form job' }
          ]
        });
      }
      return of([]);
    });

    await TestBed.configureTestingModule({
      imports: [MobileFormComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: routeSnapshot }
        },
        {
          provide: HttpClient,
          useValue: {
            get: httpGet,
            post: httpPost
          }
        },
        { provide: EnvService, useValue: { siteUrl: '' } },
        {
          provide: ToastrNotificationService,
          useValue: {
            showError: vi.fn(),
            showInfo: vi.fn(),
            showSuccess: vi.fn(),
            showWarning: vi.fn()
          }
        },
        { provide: UtilityHelperService, useValue: { toCamelCaseKeys: (value: unknown) => value } }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(MobileFormComponent);
    const component = fixture.componentInstance;
    await component.ngOnInit();

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('My Job List');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    const secretKeyInput = fixture.nativeElement.querySelector('input[type="text"]') as HTMLInputElement;
    expect(secretKeyInput).not.toBeNull();
    expect(secretKeyInput.getAttribute('inputmode')).toBe('text');

    component.licenseCodeInput = 'ABCDEFGHIJKL';
    await component.verifyLicenseCode();
    fixture.detectChanges();
    expect(component.licenseCodeVerified).toBe(true);
    expect(component.licenseCode).toBe('ABCD-EFGH-IJKL');
    expect(component.showMyJobList).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Jobs assigned to you');
    expect(component.myJobs.map(job => job.FormName)).toEqual([
      'Current form job',
      'Case-insensitive current form job'
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('Other form job');
    expect(fixture.nativeElement.textContent).toContain('Add New');
    expect(fixture.nativeElement.textContent).toContain('Exit');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const addNewButton = Array.from(buttons)
      .find(button => button.textContent?.trim() === 'Add New');
    if (!addNewButton) {
      throw new Error('Add New button was not rendered.');
    }
    addNewButton.click();
    fixture.detectChanges();
    expect(component.showMyJobList).toBe(false);
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();

    const formButtons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const cancelButton = Array.from(formButtons)
      .find(button => button.textContent?.trim() === 'Cancel');
    if (!cancelButton) {
      throw new Error('Cancel button was not rendered.');
    }
    cancelButton.click();
    fixture.detectChanges();
    expect(component.showMyJobList).toBe(true);
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    const jobListButtons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const addNewAgainButton = Array.from(jobListButtons)
      .find(button => button.textContent?.trim() === 'Add New');
    if (!addNewAgainButton) {
      throw new Error('Add New button was not rendered after cancelling.');
    }
    addNewAgainButton.click();
    fixture.detectChanges();

    component.currentMobileJobRecordId = 'assigned-job-record';
    component.myJobs = [
      { RecordId: 'assigned-job-record' },
      { RecordId: 'another-job-record' }
    ];
    component.form.get('customername')?.setValue('Maya');
    component.form.get('categories_priority')?.setValue(true);
    const itemsRepeater = component.flatFields.find(field => field.name === 'items');
    if (!itemsRepeater) {
      throw new Error('Items repeater was not loaded.');
    }
    component.setRepeaterCellValue(itemsRepeater, 0, 'itemname', 'Notebook');
    component.setRepeaterCellValue(itemsRepeater, 0, 'quantity', 3);
    await component.submitForm();
    fixture.detectChanges();
    expect(component.submitted).toBe(true);
    expect(component.form.pristine).toBe(true);
    const saveCall = httpPost.mock.calls.find(([url]) => url.includes('MobileExecuteOperation'));
    if (!saveCall || !saveCall[1]) {
      throw new Error('Mobile form save request was not sent.');
    }
    const savePayload = saveCall[1] as Record<string, any>;
    expect(JSON.parse(savePayload['JsonData'])).toEqual(expect.arrayContaining([
      { key: 'customername', value: 'Maya' },
      { key: 'quantity', value: 3 }
    ]));
    expect(JSON.parse(savePayload['JsonData']).some((item: any) => item.key === 'categories')).toBe(false);
    expect(JSON.parse(savePayload['JsonData']).some((item: any) => item.key === 'items')).toBe(false);
    expect(JSON.parse(savePayload['FullJsonData'])).toEqual({
      customer: { customername: 'Maya', categories: ['priority'] },
      items: [{ itemname: 'Notebook', quantity: 3 }]
    });
    expect(savePayload['WorkflowMultiselectValues']).toEqual({ categories: ['priority'] });
    expect(httpPost).toHaveBeenCalledWith(
      expect.stringContaining('/api/CheckBoxList/InsertCheckBoxList'),
      expect.objectContaining({
        RecordId: 'submitted-record',
        CheckBoxListColumnName: 'categories',
        selectedItemList: 'priority'
      }),
      expect.objectContaining({ headers: expect.anything() })
    );
    expect(httpPost).toHaveBeenCalledWith(
      expect.stringContaining('/CompleteMyAssignedMobileJob/assigned-job-record'),
      {},
      expect.objectContaining({ headers: expect.anything() })
    );
    expect(component.myJobs).toEqual([{ RecordId: 'another-job-record' }]);
    expect(component.currentMobileJobRecordId).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Form Submitted!');
    const submittedScreenButtons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const submittedScreenJobListButton = Array.from(submittedScreenButtons)
      .find(button => button.textContent?.trim() === 'My Job List');
    expect(submittedScreenJobListButton).toBeDefined();

    await component.loadMyJobList();
    fixture.detectChanges();
    expect(component.submitted).toBe(false);
    expect(component.showMyJobList).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Jobs assigned to you');

    const formLoaders = component as unknown as {
      loadFormSchema: () => Promise<void>;
      prefillRecord: () => Promise<void>;
      loadExistingFiles: () => Promise<void>;
    };
    vi.spyOn(formLoaders, 'loadFormSchema').mockResolvedValue();
    vi.spyOn(formLoaders, 'prefillRecord').mockResolvedValue();
    vi.spyOn(formLoaders, 'loadExistingFiles').mockResolvedValue();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await component.openAssignedJob({
      RecordId: 'second-assigned-job',
      FormCode: 'FORM',
      RecordIdForTableJoin: 'second-record'
    });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(component.currentMobileJobRecordId).toBe('second-assigned-job');
    confirmSpy.mockRestore();

    fixture.destroy();

    routeQuery = { allJobs: 'true' };
    routeFragment = 'qrSecrateKey=ABCDEFGHIJKL';
    const allJobsFixture = TestBed.createComponent(MobileFormComponent);
    const allJobsComponent = allJobsFixture.componentInstance;
    await allJobsComponent.ngOnInit();
    allJobsFixture.detectChanges();

    expect(allJobsComponent.licenseCodeVerified).toBe(true);
    expect(allJobsComponent.showMyJobList).toBe(true);
    expect(allJobsComponent.allAssignedJobsMode).toBe(true);
    expect(allJobsComponent.formCode).toBe('');
    expect(allJobsComponent.myJobs.map(job => job.FormName)).toEqual([
      'Current form job',
      'Other form job',
      'Case-insensitive current form job'
    ]);
    expect(allJobsFixture.nativeElement.textContent).not.toContain('Add New');

    allJobsFixture.destroy();
  });

  it('restores the current form if loading an assigned job fails', async () => {
    await TestBed.configureTestingModule({
      imports: [MobileFormComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
        { provide: HttpClient, useValue: {} },
        { provide: EnvService, useValue: { siteUrl: '' } },
        { provide: UtilityHelperService, useValue: {} }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(MobileFormComponent);
    const component = fixture.componentInstance;
    const previousSchema = { formTitle: 'Current form' };
    const previousForm = new FormGroup({});
    const previousFiles = { attachment: [{ name: 'existing.pdf' }] };
    component.formCode = 'CURRENT';
    component.recordId = 'current-record';
    component.schema = previousSchema;
    component.form = previousForm;
    component.formTitle = 'Current form';
    component.existingFiles = previousFiles;
    component.errorMessage = 'Existing form message';
    component.submitAttempted = true;

    const formLoaders = component as unknown as {
      loadFormSchema: () => Promise<void>;
      prefillRecord: () => Promise<void>;
    };
    vi.spyOn(formLoaders, 'loadFormSchema').mockImplementation(async () => {
      component.schema = { formTitle: 'Assigned form' };
      component.form = new FormGroup({});
    });
    vi.spyOn(formLoaders, 'prefillRecord').mockRejectedValue(new Error('Record lookup failed'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await component.openAssignedJob({
      RecordId: 'assigned-job-record',
      FormCode: 'ASSIGNED',
      RecordIdForTableJoin: 'assigned-record'
    });

    expect(component.formCode).toBe('CURRENT');
    expect(component.recordId).toBe('current-record');
    expect(component.schema).toBe(previousSchema);
    expect(component.form).toBe(previousForm);
    expect(component.formTitle).toBe('Current form');
    expect(component.existingFiles).toBe(previousFiles);
    expect(component.errorMessage).toBe('Existing form message');
    expect(component.submitAttempted).toBe(true);
    expect(component.showMyJobList).toBe(true);
    expect(component.isLoading).toBe(false);
    expect(component.jobOpenError).toContain('Could not open this job form');

    fixture.destroy();
  });
});
