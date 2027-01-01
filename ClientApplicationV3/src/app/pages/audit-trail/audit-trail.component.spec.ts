import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { FormCSSService } from '../../services/FormCSS.service';
import { FormGridSettingService } from '../../services/FormGridSetting.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { AuditTrailComponent } from './audit-trail.component';

describe('AuditTrailComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditTrailComponent],
      providers: [
        { provide: HttpClient, useValue: {} },
        { provide: AuthService, useValue: { getJwtToken: () => ({}) } },
        { provide: EnvService, useValue: { siteUrl: '' } },
        { provide: FormCSSService, useValue: { GetAllFormList: vi.fn() } },
        { provide: FormGridSettingService, useValue: { GetFormGridDataSettingsList: vi.fn().mockResolvedValue([]) } },
        { provide: PageTitleService, useValue: { setTitle: vi.fn() } },
        { provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } }
      ]
    }).compileComponents();
  });

  it('opens field changes in a popup and closes it', async () => {
    const fixture = TestBed.createComponent(AuditTrailComponent);
    const component = fixture.componentInstance;
    vi.spyOn(component, 'ngOnInit').mockResolvedValue(undefined);
    fixture.detectChanges();

    await component.selectEvent({
      eventId: 'event-1',
      formCode: 'FORM',
      formRecordId: 'record-1',
      action: 'update',
      actorEmail: 'user@example.com',
      source: 'web',
      occurredAt: '2026-12-28T10:00:00Z',
      beforeSnapshot: { name: 'Before' },
      afterSnapshot: { name: 'After' }
    });
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Before');
    expect(dialog.textContent).toContain('After');

    (dialog.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
