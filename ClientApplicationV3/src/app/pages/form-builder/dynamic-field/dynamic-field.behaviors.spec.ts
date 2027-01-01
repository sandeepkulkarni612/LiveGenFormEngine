import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { DynamicFieldComponent } from './dynamic-field.component';
import { LanguageService } from '../../../services/Language.service';

describe('DynamicFieldComponent behaviors', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicFieldComponent],
      providers: [
        DatePipe,
        { provide: HttpClient, useValue: { get: vi.fn(() => of([])), post: vi.fn(() => of('success')) } },
        { provide: AuthService, useValue: { getJwtToken: vi.fn(() => ({})) } },
        { provide: EnvService, useValue: { siteUrl: '' } },
        {
          provide: ToastrNotificationService,
          useValue: { showError: vi.fn(), showInfo: vi.fn(), showSuccess: vi.fn(), showWarning: vi.fn() }
        }
      ]
    }).compileComponents();
  });

  function createField(type: string, value: unknown = '', extra: Record<string, unknown> = {}) {
    const field = { name: 'field', label: 'Test field', type, ...extra };
    const group = new FormGroup<any>({ field: new FormControl(value) });
    const fixture = TestBed.createComponent(DynamicFieldComponent);
    fixture.componentRef.setInput('field', field);
    fixture.componentRef.setInput('group', group);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, field, group };
  }

  it('updates the form value when a select field changes', () => {
    const { fixture, group } = createField('select', '', {
      optionItems: [{ text: 'First', value: 'first' }, { text: 'Second', value: 'second' }]
    });

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'second';
    select.dispatchEvent(new Event('change'));

    expect(group.get('field')?.value).toBe('second');
    fixture.destroy();
  });

  it('uses a stored field translation for the active language', () => {
    const language = TestBed.inject(LanguageService);
    language.currentLanguage.set('hi');
    const { fixture, component, field } = createField('text', '', {
      label: 'Customer Name',
      labelTranslations: { hi: 'ग्राहक का नाम' }
    });

    expect(component.translatedText(field, 'label')).toBe('ग्राहक का नाम');
    fixture.destroy();
  });

  it('uses automatic dynamic translation for an existing field label', () => {
    const language = TestBed.inject(LanguageService);
    language.currentLanguage.set('hi');
    language.dynamicTranslations.set({ 'hi|Customer Name': 'ग्राहक का नाम' });
    const { fixture, component, field } = createField('text', '', { label: 'Customer Name' });

    expect(component.translatedText(field, 'label')).toBe('ग्राहक का नाम');
    fixture.destroy();
  });

  it('sanitizes OTP input and writes the composed value to the form', () => {
    const { fixture, group } = createField('otp', '', { otpLength: 4 });
    const secondDigit = fixture.nativeElement.querySelector('#field_otp_1') as HTMLInputElement;
    secondDigit.value = 'x7';
    secondDigit.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(secondDigit.value).toBe('7');
    expect(group.get('field')?.value).toBe('7');
    fixture.destroy();
  });

  it('combines the date-range controls into the stored form value', () => {
    const { fixture, component, group } = createField('daterange');
    group.get('field_from')?.setValue('2026-01-10');
    group.get('field_to')?.setValue('2026-01-15');

    component.onDateRangeChange('field');

    expect(group.get('field')?.value).toBe('2026-01-10|2026-01-15');
    expect(group.get('field')?.dirty).toBe(true);
    fixture.destroy();
  });

  it('trims, deduplicates, and removes tags while syncing the form value', () => {
    const { fixture, component, group } = createField('tags', 'alpha');
    component.tagInputValues['field'] = ' beta ';
    component.addTag('field');
    expect(group.get('field')?.value).toBe('alpha,beta');

    component.tagInputValues['field'] = 'alpha';
    component.addTag('field');
    expect(group.get('field')?.value).toBe('alpha,beta');

    component.removeTag('field', 0);
    expect(group.get('field')?.value).toBe('beta');
    fixture.destroy();
  });

  it('calculates currency prices with profit, tax, and discount', () => {
    const { fixture, component, group } = createField('currency', 0);
    group.get('field_initial_price')?.setValue(100);
    group.get('field_profit_percent')?.setValue(10);
    group.get('field_gst_percent')?.setValue(5);
    group.get('field_discount_percent')?.setValue(10);

    component.calculateCurrencyPrices('field');

    expect(group.get('field_selling_price')?.value).toBe(110);
    expect(group.get('field_total')?.value).toBe(115.5);
    expect(group.get('field')?.value).toBe(103.95);
    fixture.destroy();
  });

  it('adds and removes matrix rows and columns while preserving the serialized data', () => {
    const { fixture, component, field, group } = createField('matrix', '', {
      matrixRows: 1,
      matrixCols: 1
    });

    component.addMatrixRow(field);
    component.addMatrixColumn(field);

    const matrix = JSON.parse(String(group.get('field')?.value));
    expect(matrix.data).toHaveLength(2);
    expect(matrix.data[0]).toHaveLength(2);

    component.removeMatrixRow(field);
    component.removeMatrixColumn(field);
    expect(JSON.parse(String(group.get('field')?.value)).data).toEqual([['']]);
    fixture.destroy();
  });

  it('evaluates formulas without executing arbitrary code', () => {
    const { fixture, component, field, group } = createField('formula', '', {
      formulaExpression: 'qty * (price + 2) - -1',
      formulaFields: ['qty', 'price']
    });
    group.addControl('qty', new FormControl(3));
    group.addControl('price', new FormControl(4));

    expect(component.getFormulaValue(field)).toBe('19');
    expect(group.get('field')?.value).toBe('19');

    const unsafe = { ...field, formulaExpression: 'constructor.constructor("return 1")()' };
    expect(component.getFormulaValue(unsafe)).toBe('-');
    expect(component.getFormulaValue({ ...field, formulaExpression: '1 / 0' })).toBe('-');
    fixture.destroy();
  });

  it('only substitutes whole formula field names', () => {
    const { fixture, component, field, group } = createField('formula', '', {
      formulaExpression: 'a + ab',
      formulaFields: ['a', 'ab']
    });
    group.addControl('a', new FormControl(1));
    group.addControl('ab', new FormControl(10));

    expect(component.getFormulaValue(field)).toBe('11');
    fixture.destroy();
  });

  it('creates the time sub-control for datetime fields', () => {
    const { fixture, group } = createField('datetime');

    expect(group.get('field_time')).not.toBeNull();
    fixture.destroy();
  });

  it('returns a stable empty parent list when a cascade field has no items', () => {
    const { fixture, component, field } = createField('cascadeselect');

    expect(component.getCascadeParentOptions(field)).toBe(component.getCascadeParentOptions(field));
    expect(component.getCascadeParentOptions(null)).toEqual([]);
    fixture.destroy();
  });

  it('reports download failures and resolves instead of throwing', async () => {
    const { fixture, component } = createField('file');
    const http = TestBed.inject(HttpClient) as unknown as { get: ReturnType<typeof vi.fn> };
    const toastr = TestBed.inject(ToastrNotificationService) as unknown as { showError: ReturnType<typeof vi.fn> };
    http.get.mockReturnValueOnce(throwError(() => new Error('Network failure')));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(component.downloadFile({ recordId: 'file-1' }, 0, 'field')).resolves.toBeUndefined();

    expect(toastr.showError).toHaveBeenCalledWith('Failed to download file');
    fixture.destroy();
  });

  it('removes pending uploads locally and deletes stored files from the server', async () => {
    const { fixture, component, group } = createField('file', 'a.pdf');
    const http = TestBed.inject(HttpClient) as unknown as { get: ReturnType<typeof vi.fn> };
    http.get.mockClear();
    component.uploadedFiles['field'] = [new File(['a'], 'a.pdf')];

    await component.removeFile('field', 0, 'field');

    expect(component.uploadedFiles['field']).toEqual([]);
    expect(group.get('field')?.value).toBeNull();
    expect(http.get).not.toHaveBeenCalled();

    http.get.mockReturnValueOnce(of([{ resultStatus: 'success' }]));
    const storedFile = { recordId: 'record-1' };
    component.filteredFileList['field'] = [storedFile];
    await component.removeFile(storedFile, 0, 'field');

    expect(http.get).toHaveBeenCalledWith(
      expect.stringContaining('/DeleteDataByRecordId/record-1/'),
      expect.anything()
    );
    expect(component.filteredFileList['field']).toEqual([]);
    fixture.destroy();
  });

  it('sets the selected rating value', () => {
    const { fixture, component, group } = createField('rating');

    component.setRating('field', 4);

    expect(group.get('field')?.value).toBe(4);
    expect(group.get('field')?.touched).toBe(true);
    fixture.destroy();
  });

  it('sets the selected cascade children for the chosen parent', () => {
    const { fixture, component, field, group } = createField('cascadeselect', '', {
      cascadeItems: [
        { parent: 'North', text: 'North One', value: 'north-1' },
        { parent: 'South', text: 'South One', value: 'south-1' }
      ]
    });
    group.get('field_parent')?.setValue('North');

    component.onCascadeParentChange(field);

    expect(component.cascadeChildOptions['field']).toEqual([{ text: 'North One', value: 'north-1' }]);
    expect(group.get('field')?.value).toBe('');
    fixture.destroy();
  });

  it('keeps the duration timer state and resets the stored duration', () => {
    const { fixture, component, group } = createField('duration');

    component.startDuration('field');
    expect(component.isDurationRunning('field')).toBe(true);

    component.stopDuration('field');
    component.resetDuration('field');

    expect(component.isDurationRunning('field')).toBe(false);
    expect(group.get('field')?.value).toBe('00:00:00');
    fixture.destroy();
  });
});
