import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { DynamicFieldComponent } from './dynamic-field.component';

const optionItems = [
  { text: 'Option A', value: 'a' },
  { text: 'Option B', value: 'b' }
];

const fieldRenderCases: Array<{
  type: string;
  selector: string;
  text?: string;
  field?: Record<string, unknown>;
  value?: string | number | boolean;
}> = [
  { type: 'text', selector: 'input[type="text"]' },
  { type: 'email', selector: 'input[type="email"]' },
  { type: 'password', selector: 'input[type="password"]' },
  { type: 'url', selector: 'input[type="url"]' },
  { type: 'number', selector: 'input[type="number"]' },
  { type: 'tel', selector: 'input[type="tel"]' },
  { type: 'date', selector: 'input[type="date"]' },
  { type: 'time', selector: 'input[type="time"]' },
  { type: 'textarea', selector: 'textarea' },
  { type: 'select', selector: 'select', field: { optionItems } },
  { type: 'radio', selector: 'input[type="radio"]', field: { optionItems } },
  { type: 'checkbox', selector: 'input[type="checkbox"]' },
  { type: 'toggle', selector: 'input[type="checkbox"]' },
  { type: 'multiselect', selector: 'input[type="checkbox"]', field: { optionItems } },
  { type: 'range', selector: 'input[type="range"]' },
  { type: 'datetime', selector: 'input[type="datetime-local"]' },
  { type: 'file', selector: 'input[type="file"]' },
  { type: 'photowithcomment', selector: 'input[type="file"]' },
  { type: 'documentwithexpiration', selector: 'input[type="file"]' },
  { type: 'documentwithexpirationandremarknote', selector: 'input[type="file"]' },
  { type: 'gps', selector: 'button', text: 'Get Location' },
  { type: 'webcamphoto', selector: 'button', text: 'Open Camera' },
  { type: 'imageannotation', selector: 'input[type="file"]' },
  { type: 'hidden', selector: 'input[type="hidden"]' },
  { type: 'colorpicker', selector: 'input[type="color"]' },
  { type: 'currency', selector: 'input[type="number"]' },
  { type: 'otp', selector: 'input[maxlength="1"]', field: { otpLength: 4 } },
  { type: 'duration', selector: 'button', text: 'Start' },
  { type: 'daterange', selector: 'input[type="date"]' },
  { type: 'tags', selector: 'input[placeholder="Add a tag and press Enter"]' },
  { type: 'rating', selector: 'button' },
  { type: 'buttongroup', selector: 'button', text: 'Option A', field: { optionItems } },
  { type: 'cardselect', selector: 'button', text: 'Option A', field: { optionItems } },
  { type: 'autocomplete', selector: 'input[placeholder="Type to search..."]', field: { optionItems } },
  {
    type: 'cascadeselect',
    selector: 'select',
    field: { cascadeItems: [{ parent: 'North', text: 'One', value: 'one' }] }
  },
  { type: 'formula', selector: '.field-wrapper span', text: '5', field: { formulaExpression: '2 + 3' } },
  { type: 'counter', selector: '.field-wrapper span', text: 'REQ-001', field: { counterPrefix: 'REQ-' } },
  { type: 'qrcodedisplay', selector: 'img[alt="QR Code"]', value: 'sample-qr-value' },
  { type: 'heading', selector: 'h3', text: 'Section heading', field: { label: 'Section heading' } },
  { type: 'statusbadge', selector: 'button', text: 'Pending' },
  { type: 'matrix', selector: 'table' },
  { type: 'progressbar', selector: '.field-wrapper .h-3' },
  { type: 'voiceinput', selector: 'textarea' },
  { type: 'barcodescanner', selector: 'input[type="text"]' },
  { type: 'signature', selector: 'canvas#field_sig_canvas' }
];

describe('DynamicFieldComponent rendering', () => {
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

  it.each(fieldRenderCases)('renders the $type field control', ({ type, selector, text, field: fieldOptions, value }) => {
    const field = {
      name: 'field',
      type,
      label: 'Test field',
      ...(value === undefined ? {} : { value }),
      ...(fieldOptions || {})
    };
    const group = new FormGroup({ field: new FormControl(value ?? '') });
    const fixture = TestBed.createComponent(DynamicFieldComponent);
    fixture.componentRef.setInput('field', field);
    fixture.componentRef.setInput('group', group);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.field-wrapper')).not.toBeNull();
    expect(fixture.nativeElement.querySelector(selector)).not.toBeNull();
    if (text) expect(fixture.nativeElement.textContent).toContain(text);

    fixture.destroy();
  });
});
