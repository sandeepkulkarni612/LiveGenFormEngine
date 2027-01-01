import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormCSSService } from '../../services/FormCSS.service';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { ReportTheamsComponent } from './report-theams.component';

describe('ReportTheamsComponent saved style template', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportTheamsComponent],
      providers: [
        { provide: FormCSSService, useValue: { GetAllFormList: vi.fn() } },
        { provide: CommonDataUpdateService, useValue: {} },
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        { provide: ToastrNotificationService, useValue: { showError: vi.fn(), showSuccess: vi.fn() } },
        { provide: ChangeDetectorRef, useValue: { detectChanges: vi.fn() } }
      ]
    }).compileComponents();
  });

  it('adds a custom saved style to the report template list', () => {
    const component = TestBed.createComponent(ReportTheamsComponent).componentInstance;
    component['savedStyles'] = {
      ...component.styles,
      reportHeaderBackground: '#123456',
      reportTitleColor: '#654321'
    };

    expect(component.reportTemplates.at(-1)?.name).toBe('Saved Style');
    expect(component.reportTemplates.at(-1)?.styles.reportHeaderBackground).toBe('#123456');
  });

  it('does not duplicate a saved style that matches a predefined template', () => {
    const component = TestBed.createComponent(ReportTheamsComponent).componentInstance;
    component['savedStyles'] = { ...component.themes[0].styles };

    expect(component.reportTemplates).toHaveLength(component.themes.length);
  });
});
