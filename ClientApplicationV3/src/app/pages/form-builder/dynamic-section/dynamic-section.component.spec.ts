import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { DynamicSectionComponent } from './dynamic-section.component';

describe('DynamicSectionComponent repeaters', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicSectionComponent],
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

  it('adds a blank repeater row and prevents removing the last remaining row', () => {
    const rows = new FormArray([
      new FormGroup({ itemName: new FormControl('Existing item') })
    ]);
    const fixture = TestBed.createComponent(DynamicSectionComponent);
    fixture.componentRef.setInput('section', {
      name: 'items',
      type: 'repeater',
      label: 'Items',
      fields: [{ name: 'itemName', type: 'text', label: 'Item name' }]
    });
    fixture.componentRef.setInput('group', rows);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(buttons[1].disabled).toBe(true);

    buttons[0].click();
    fixture.detectChanges();
    expect(rows.length).toBe(2);
    expect(rows.at(1).value).toEqual({ itemName: '' });

    const removeButtons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(removeButtons[1].disabled).toBe(false);
    removeButtons[1].click();
    fixture.detectChanges();
    expect(rows.length).toBe(1);

    fixture.destroy();
  });
});
