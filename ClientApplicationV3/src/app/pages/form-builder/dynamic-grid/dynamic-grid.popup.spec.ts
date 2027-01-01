import { ChangeDetectorRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, of, Subject, throwError } from 'rxjs';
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

describe('DynamicGridComponent popups', () => {
  const parentId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const rowId1 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const rowId2 = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  let component: DynamicGridComponent;
  let get: ReturnType<typeof vi.fn>;
  let post: ReturnType<typeof vi.fn>;
  let showError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    get = vi.fn();
    post = vi.fn();
    showError = vi.fn();
    TestBed.configureTestingModule({
      imports: [DynamicGridComponent],
      providers: [
        DynamicGridComponent, FormBuilder, DatePipe,
        { provide: ActivatedRoute, useValue: { queryParams: EMPTY, params: EMPTY } },
        { provide: Router, useValue: {} },
        { provide: FormCSSService, useValue: {} },
        { provide: HttpClient, useValue: { get, post } },
        { provide: AuthService, useValue: { getJwtToken: () => ({}) } },
        { provide: EnvService, useValue: { siteUrl: '' } },
        { provide: ToastrNotificationService, useValue: { showInfo: vi.fn(), showError, showSuccess: vi.fn() } },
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
    component.schema = {
      fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'file', name: 'photo' }] }]
    };
    component['setNestedTextOverflowColumnsFromSchema'](component.schema);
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
    expect(component.uploadedDocumentList.map(doc => component.getDocumentRepeaterLevel(doc))).toEqual([
      'Not available',
      'Level 1: Row 1, Level 1: Row 3, Level 1: Row 2',
      'Level 1: Row 2'
    ]);
  });

  it('identifies nested repeater levels from the schema without counting other arrays', async () => {
    component.schema = {
      fields: [{ type: 'repeater', name: 'outer', fields: [
        { type: 'repeater', name: 'inner', fields: [{ type: 'file', name: 'photo' }] }
      ] }]
    };
    component['setNestedTextOverflowColumnsFromSchema'](component.schema);
    const row = {
      record_id: parentId,
      json_data: {
        outer: [{ inner: [{ photo: '' }, { photo: rowId1 }] }],
        unrelated: [{ photo: rowId1 }]
      }
    };
    get.mockImplementation((url: string) => of({ apiData: url.includes(rowId1) ? [{ RecordId: 'nested' }] : [] }));

    component.showUploadedDocuments(row, 'photo');
    await vi.waitFor(() => expect(component.isDocumentsLoading).toBe(false));

    expect(component.uploadedDocumentList).toHaveLength(1);
    expect(component.getDocumentRepeaterLevel(component.uploadedDocumentList[0])).toBe('Level 1: Row 1 / Level 2: Row 2');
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

  it.each([
    ['photowithcomment', ['Comment'], ['Inspection photo'], ['From', 'To', 'Remark']],
    ['documentwithexpiration', ['From', 'To'], ['03/16/2026', '04/16/2026'], ['Comment', 'Remark']],
    ['documentwithexpirationandremarknote', ['From', 'To', 'Remark'], ['03/16/2026', '04/16/2026', 'Review'], ['Comment']],
    ['file', [], [], ['Comment', 'From', 'To', 'Remark']]
  ])('shows the saved metadata for %s documents', (type, expectedHeaders, expectedValues, absentHeaders) => {
    const fixture = TestBed.createComponent(DynamicGridComponent);
    const grid = fixture.componentInstance;
    grid.formDesignCSS = { rowHover: '' };
    grid['setFileUploadColumnsFromSchema']({ fields: [{ type, name: 'upload' }] });
    grid.selectedDocumentColumn = 'Upload';
    grid.showDocumentsPopup = true;
    grid.uploadedDocumentList = [{
      OriginalFileName: 'example.png', FileComment: 'Inspection photo',
      fromDate: '2026-03-16T12:00:00', ToDate: '2026-04-16T12:00:00', RemarkNote: 'Review'
    }];
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const popup = Array.from(root.querySelectorAll('table')).find(table => table.textContent?.includes('File Name'));
    if (!popup) throw new Error('Document list table was not rendered.');
    const headers = Array.from(popup.querySelectorAll('th')).map(header => header.textContent?.trim());
    const text = popup.textContent || '';
    expectedHeaders.forEach(header => expect(headers).toContain(header));
    absentHeaders.forEach(header => expect(headers).not.toContain(header));
    expectedValues.forEach(value => expect(text).toContain(value));
    fixture.destroy();
  });

  it('renders repeater levels beside document comments and marks parent-linked files', async () => {
    const fixture = TestBed.createComponent(DynamicGridComponent);
    const grid = fixture.componentInstance;
    grid.formDesignCSS = { rowHover: '' };
    grid.formCode = 'FORM';
    grid.schema = { fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'photowithcomment', name: 'photo' }] }] };
    grid['setNestedTextOverflowColumnsFromSchema'](grid.schema);
    grid['setFileUploadColumnsFromSchema'](grid.schema);
    get.mockImplementation((url: string) => of({
      apiData: url.includes(parentId)
        ? [{ RecordId: 'old', OriginalFileName: 'old.png', FileComment: 'Old' }]
        : [{ RecordId: 'new', OriginalFileName: 'new.png', FileComment: 'New' }]
    }));

    grid.showUploadedDocuments({ record_id: parentId, json_data: { rows: [{ photo: rowId1 }] } }, 'photo');
    await vi.waitFor(() => expect(grid.isDocumentsLoading).toBe(false));
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const table = Array.from(root.querySelectorAll('table')).find(element => element.textContent?.includes('File Name'));
    if (!table) throw new Error('Document list table was not rendered.');
    expect(table.textContent).toContain('Repeater Level');
    const rows = table.querySelectorAll('tbody tr');
    expect(rows[0].textContent).toContain('Not available');
    expect(rows[0].textContent).toContain('Old');
    expect(rows[1].textContent).toContain('Level 1: Row 1');
    expect(rows[1].textContent).toContain('New');
    fixture.destroy();
  });

  it('filters repeater signatures by nested row level', async () => {
    component.schema = {
      fields: [{ type: 'repeater', name: 'rows', fields: [
        { type: 'signature', name: 'signature' }
      ] }]
    };
    component['setNestedTextOverflowColumnsFromSchema'](component.schema);
    const row = {
      record_id: parentId,
      json_data: {
        rows: [
          { signature: 'data:image/png;base64,FIRST' },
          { signature: 'data:image/png;base64,SECOND' }
        ]
      }
    };

    await component.openSignaturePopup('data:image/png;base64,FIRST', 'signature', parentId, row);

    expect(component.signatureRepeaterEntries.map(entry => entry.label)).toEqual([
      'Level 1: Row 1', 'Level 1: Row 2'
    ]);
    expect(component.signaturePopupData).toBe('data:image/png;base64,FIRST');
    component.selectSignatureRepeaterRow(1);
    expect(component.signaturePopupData).toBe('data:image/png;base64,SECOND');
  });

  it('renders a repeater-level filter in the signature popup', () => {
    const fixture = TestBed.createComponent(DynamicGridComponent);
    const grid = fixture.componentInstance;
    grid.formDesignCSS = { rowHover: '' };
    grid.showSignaturePopup = true;
    grid.signatureRepeaterEntries = [
      { label: 'Level 1: Row 1', value: 'data:image/png;base64,FIRST' },
      { label: 'Level 1: Row 2', value: 'data:image/png;base64,SECOND' }
    ];
    grid.signaturePopupData = 'data:image/png;base64,FIRST';
    fixture.detectChanges();

    const select = Array.from(fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>)
      .find(element => Array.from(element.options).some(option => option.textContent?.includes('Level 1')));
    expect(select).not.toBeNull();
    expect(Array.from(select!.options).map(option => option.textContent?.trim())).toEqual([
      'Level 1: Row 1', 'Level 1: Row 2'
    ]);
    select!.value = '1';
    select!.dispatchEvent(new Event('change'));
    expect(grid.signaturePopupData).toBe('data:image/png;base64,SECOND');
    fixture.destroy();
  });

  it('edits one repeater matrix while preserving the other rows and record data', async () => {
    const matrixField = { type: 'matrix', name: 'matrix', matrixRows: 1, matrixCols: 1 };
    const schema = { fields: [{ type: 'repeater', name: 'rows', fields: [matrixField] }] };
    component['setNestedTextOverflowColumnsFromSchema'](schema);
    component['setSpecialColumnsFromSchema'](schema);
    component.canUpdatePermission = true;
    const first = JSON.stringify({ colHeaders: ['First'], data: [['one']] });
    const second = JSON.stringify({ colHeaders: ['Second'], data: [['two']] });
    const nested = { title: 'unchanged', rows: [{ matrix: first, name: 'A' }, { matrix: second, name: 'B' }] };
    vi.spyOn(component, 'fetchRecord').mockResolvedValue({ json_data: nested });
    post.mockReturnValue(of([{ apiData: { Result: 'Success' } }]));
    const row = { record_id: parentId };

    await component.openMatrixPopup(row, 'matrix');
    expect(component.matrixRepeaterEntries.map(entry => entry.label)).toEqual(['Matrix Table 1', 'Matrix Table 2']);
    expect(component.matrixPopupData).toEqual([['one']]);
    component.selectMatrixRepeaterRow(1);
    expect(component.matrixPopupData).toEqual([['two']]);
    component.onMatrixPopupCellChange('changed', 0, 0);
    await component.saveMatrixPopup();

    const payload = post.mock.calls[0][1];
    const updated = JSON.parse(payload.FullJsonData);
    expect(JSON.parse(payload.ExpectedFullJsonData)).toEqual(nested);
    expect(updated.title).toBe('unchanged');
    expect(updated.rows[0]).toEqual({ matrix: first, name: 'A' });
    expect(updated.rows[1].name).toBe('B');
    expect(JSON.parse(updated.rows[1].matrix).data).toEqual([['changed']]);
    expect(component.showMatrixPopup).toBe(false);
  });

  it('uses the matrix field label instead of Matrix Table text', () => {
    const fixture = TestBed.createComponent(DynamicGridComponent);
    const grid = fixture.componentInstance;
    grid.formDesignCSS = { rowHover: '' };
    grid.showMatrixPopup = true;
    grid.matrixPopupColumnLabel = 'Inspection Matrix';
    grid.matrixPopupData = [['value']];
    grid.matrixPopupColHeaders = ['Column'];
    grid.matrixPopupRowHeaders = ['Row'];
    grid.matrixRepeaterEntries = [{ label: 'Level 1: Row 1', path: ['rows', 0, 'matrix'], value: '[]' }];
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('Inspection Matrix');
    expect(text).not.toContain('Matrix Table');
    fixture.destroy();
  });

  it('formats checkbox pipe values as Yes and No', () => {
    component.gridPipeMap['active'] = 'Yes / No';

    expect(component.getGridDefaultCellDisplayValue({ active: true }, 'active')).toBe('Yes');
    expect(component.getGridDefaultCellDisplayValue({ active: false }, 'active')).toBe('No');
    expect(component.getGridDefaultCellDisplayValue({ active: 'true' }, 'active')).toBe('Yes');
  });

  it('shows dropdown option text instead of stored IDs', () => {
    component['setSpecialColumnsFromSchema']({
      fields: [{ type: 'select', name: 'status', optionItems: [
        { text: 'In Progress', value: 'in-progress' },
        { text: 'Completed', value: 'completed' }
      ] }]
    });

    expect(component.getGridDefaultCellDisplayValue({ status: 'in-progress' }, 'status')).toBe('In Progress');
    expect(component.getGridDefaultCellDisplayValue({ status: 'completed' }, 'status')).toBe('Completed');
  });

  it.each([
    ['repeater', 'repeaterPreviewColumnLabel', 'Repeater Data Preview'],
    ['multiselect', 'multiselectPopupColumnLabel', 'Select Options'],
    ['tags', 'tagsPopupColumnLabel', 'Tags'],
    ['gps', 'gpsPopupColumnLabel', 'GPS Location'],
    ['signature', 'signaturePopupColumnLabel', 'Signature']
  ])('uses the field label in the %s popup header', (kind, property, hardcodedTitle) => {
    const fixture = TestBed.createComponent(DynamicGridComponent);
    const grid = fixture.componentInstance;
    grid.formDesignCSS = { rowHover: '' };
    (grid as any)[property] = 'Custom Field Label';
    if (kind === 'repeater') grid.showRepeaterPreviewPopup = true;
    if (kind === 'multiselect') grid.showMultiselectPopup = true;
    if (kind === 'tags') grid.showTagsPopup = true;
    if (kind === 'gps') grid.showGpsPopup = true;
    if (kind === 'signature') grid.showSignaturePopup = true;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('Custom Field Label');
    expect(text).not.toContain(hardcodedTitle);
    fixture.destroy();
  });

  it('does not open a repeater matrix with invalid saved data', async () => {
    const schema = { fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'matrix', name: 'matrix' }] }] };
    component['setNestedTextOverflowColumnsFromSchema'](schema);
    component['setSpecialColumnsFromSchema'](schema);
    vi.spyOn(component, 'fetchRecord').mockResolvedValue({ json_data: { rows: [{ matrix: 'invalid' }] } });

    await component.openMatrixPopup({ record_id: parentId }, 'matrix');

    expect(component.showMatrixPopup).toBe(false);
    expect(showError).toHaveBeenCalledWith('The saved repeater matrix data is invalid.');
    expect(post).not.toHaveBeenCalled();
  });

  it('does not show a pending approval as a saved matrix', async () => {
    const schema = { fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'matrix', name: 'matrix', matrixRows: 1, matrixCols: 1 }] }] };
    component['setNestedTextOverflowColumnsFromSchema'](schema);
    component['setSpecialColumnsFromSchema'](schema);
    component.canUpdatePermission = true;
    const nested = { rows: [{ matrix: JSON.stringify({ data: [['old']] }) }] };
    vi.spyOn(component, 'fetchRecord').mockResolvedValue({ json_data: nested });
    post.mockReturnValue(of([{ apiData: { Result: 'Success', ApprovalPending: true } }]));
    const row = { record_id: parentId, matrix: 'original' };

    await component.openMatrixPopup(row, 'matrix');
    component.onMatrixPopupCellChange('new', 0, 0);
    await component.saveMatrixPopup();

    expect(row.matrix).toBe('original');
    expect(TestBed.inject(ToastrNotificationService).showInfo).toHaveBeenCalledWith('Matrix update submitted for approval.');
  });

  it('keeps the editor open if a concurrent update prevents saving', async () => {
    const schema = { fields: [{ type: 'repeater', name: 'rows', fields: [{ type: 'matrix', name: 'matrix', matrixRows: 1, matrixCols: 1 }] }] };
    component['setNestedTextOverflowColumnsFromSchema'](schema);
    component['setSpecialColumnsFromSchema'](schema);
    component.canUpdatePermission = true;
    vi.spyOn(component, 'fetchRecord').mockResolvedValue({ json_data: { rows: [{ matrix: '' }] } });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    post.mockReturnValue(throwError(() => new Error('conflict')));

    await component.openMatrixPopup({ record_id: parentId }, 'matrix');
    await component.saveMatrixPopup();

    expect(component.showMatrixPopup).toBe(true);
    expect(showError).toHaveBeenCalledWith('Failed to save matrix. The record may have changed; reload it and try again.');
  });

  it('keeps the existing flat matrix save behavior outside repeaters', async () => {
    const field = { type: 'matrix', name: 'matrix', matrixRows: 1, matrixCols: 1 };
    component['setSpecialColumnsFromSchema']({ fields: [field] });
    component.canUpdatePermission = true;
    post.mockReturnValue(of([{ apiData: { Result: 'Success' } }]));
    const matrix = JSON.stringify({ colHeaders: ['Column'], data: [['original']] });

    await component.openMatrixPopup({ record_id: parentId, matrix }, 'matrix');
    component.onMatrixPopupCellChange('edited', 0, 0);
    await component.saveMatrixPopup();

    const payload = post.mock.calls[0][1];
    expect(payload.FullJsonData).toBeUndefined();
    expect(JSON.parse(JSON.parse(payload.JsonData)[0].value).data).toEqual([['edited']]);
  });
});
