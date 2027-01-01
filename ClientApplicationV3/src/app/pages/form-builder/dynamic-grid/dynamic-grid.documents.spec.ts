import { ChangeDetectorRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { FormCSSService } from '../../../services/FormCSS.service';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { PageTitleService } from '../../../services/PageTitle.service';
import { MobileUsersService } from '../../../services/MobileUsers.service';
import { FormGridSettingService } from '../../../services/FormGridSetting.service';
import { AIService } from '../../../services/AI.service';
import { RoleService } from '../../../services/Role.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { DynamicGridComponent } from './dynamic-grid.component';

describe('DynamicGridComponent document popup', () => {
  const parentId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const rowId1 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const rowId2 = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  let component: DynamicGridComponent;
  let get: ReturnType<typeof vi.fn>;
  let showError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    get = vi.fn();
    showError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        DynamicGridComponent, FormBuilder, DatePipe,
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: {} },
        { provide: FormCSSService, useValue: {} },
        { provide: HttpClient, useValue: { get } },
        { provide: AuthService, useValue: { getJwtToken: () => ({}) } },
        { provide: EnvService, useValue: { siteUrl: '' } },
        { provide: ToastrNotificationService, useValue: { showInfo: vi.fn(), showError } },
        { provide: ChangeDetectorRef, useValue: { detectChanges: vi.fn(), markForCheck: vi.fn() } },
        { provide: PageTitleService, useValue: { clearTitle: vi.fn() } },
        { provide: MobileUsersService, useValue: {} },
        { provide: FormGridSettingService, useValue: {} },
        { provide: DomSanitizer, useValue: {} },
        { provide: AIService, useValue: {} },
        { provide: RoleService, useValue: {} },
        { provide: CommonDataUpdateService, useValue: {} }
      ]
    });
    component = TestBed.inject(DynamicGridComponent);
    component.formCode = 'FORM';
    component['setNestedTextOverflowColumnsFromSchema']({
      fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'file', name: 'photo' }] }]
    });
  });

  it('loads documents from each saved row and the parent without duplicates', async () => {
    const row = {
      record_id: parentId,
      json_data: { rows: [{ photo: rowId1 }, { photo: rowId2 }, { photo: rowId1 }, { photo: '' }] }
    };
    get.mockImplementation((url: string) => {
      if (url.includes(parentId)) return of({ apiData: [{ RecordId: 'old' }] });
      if (url.includes(rowId1)) return of({ apiData: [{ RecordId: 'first' }] });
      return of({ apiData: [{ RecordId: 'second' }, { RecordId: 'first' }] });
    });

    expect(component.hasRepeaterFileReference(row, 'photo')).toBe(true);
    component.showUploadedDocuments(row, 'photo');
    await vi.waitFor(() => expect(component.isDocumentsLoading).toBe(false));

    expect(get).toHaveBeenCalledTimes(3);
    expect(component.uploadedDocumentList.map(doc => doc.RecordId)).toEqual(['old', 'first', 'second']);
  });

  it('fetches nested rows when the grid does not contain them', async () => {
    vi.spyOn(component, 'fetchRecord').mockResolvedValue({ json_data: { rows: [{ photo: rowId1 }] } });
    get.mockReturnValue(of({ apiData: [] }));

    component.showUploadedDocuments({ record_id: parentId }, 'photo');
    await vi.waitFor(() => expect(component.isDocumentsLoading).toBe(false));

    expect(component.fetchRecord).toHaveBeenCalledWith(parentId);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('ignores a late response from a closed popup', async () => {
    const pending = new Subject<{ apiData: { RecordId: string }[] }>();
    get.mockReturnValue(pending);
    component.showUploadedDocuments({ record_id: parentId }, 'other');
    component.closeDocumentsPopup();
    pending.next({ apiData: [{ RecordId: 'late' }] });
    pending.complete();
    await Promise.resolve();

    expect(component.uploadedDocumentList).toEqual([]);
    expect(component.showDocumentsPopup).toBe(false);
  });

  it('reports a document lookup failure instead of showing an empty success', async () => {
    get.mockReturnValue(throwError(() => new Error('network')));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    component.showUploadedDocuments({ record_id: parentId }, 'other');
    await vi.waitFor(() => expect(component.isDocumentsLoading).toBe(false));

    expect(showError).toHaveBeenCalledWith('Failed to load uploaded documents.');
  });
});
