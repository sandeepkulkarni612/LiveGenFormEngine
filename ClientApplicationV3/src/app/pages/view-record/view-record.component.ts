import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { EnvService } from '../../services/EnvService';
import { UtilityHelperService } from '../../utils/UtilityHelper.service';
import { RecordViewComponent } from '../../components/record-view/record-view.component';

const HIDDEN_KEYS = new Set(['id', 'is_active', 'is_delete', 'recordid', 'record_id', 'recordId', 'RecordId', 'RecordID', 'client_code', 'form_code', 'request_start_time', 'request_complete_time', 'updated_by', 'updated_date']);
const FILE_FIELD_TYPES = new Set(['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'webcamphoto']);
const MATRIX_FIELD_TYPE = 'matrix';
const SIGNATURE_FIELD_TYPE = 'signature';

@Component({
  selector: 'app-view-record',
  standalone: true,
  imports: [CommonModule, RecordViewComponent],
  template: `
    <div class="min-h-screen bg-gray-50 flex flex-col">

      <!-- Header -->
      <div class="bg-indigo-600 text-white px-4 py-3 flex items-center gap-3 shadow">
        <svg class="w-6 h-6 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
        </svg>
        <span class="font-semibold text-lg truncate">{{ formTitle || 'Record Details' }}</span>
      </div>

      <!-- Loading -->
      <div *ngIf="isLoading" class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <div class="inline-block w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3"></div>
          <p class="text-gray-500 text-sm">Loading record...</p>
        </div>
      </div>

      <!-- Error -->
      <div *ngIf="!isLoading && errorMessage" class="flex-1 flex items-center justify-center p-6">
        <div class="bg-red-50 border border-red-200 text-red-700 rounded-lg p-5 text-center max-w-sm w-full">
          <svg class="w-8 h-8 mx-auto mb-2 text-red-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <p class="font-medium">{{ errorMessage }}</p>
        </div>
      </div>

      <!-- Record Data -->
      <div *ngIf="!isLoading && !errorMessage && recordData" class="flex-1 p-4 max-w-6xl mx-auto w-full">
        <div class="bg-white p-6 py-4 rounded-xl shadow border border-gray-100 overflow-hidden">
          <app-record-view
            [embedded]="true"
            [show]="true"
            [record]="recordData"
            [formTitle]="formTitle"
            [formCode]="formCode"
            [recordId]="recordId"
            [gridLabelMap]="gridLabelMap"
            [displayedColumns]="displayedColumns"
            [fileUploadColumnNames]="fileUploadColumnNames"
            [fileUploadTypeMap]="fileUploadTypeMap"
            [fileLinksData]="fileLinksData"
            [matrixColumnNames]="matrixColumnNames"
            [signatureColumnNames]="signatureColumnNames"
            [matrixFieldConfigs]="matrixFieldConfigs">
          </app-record-view>
        </div>

        <p class="text-center text-xs text-gray-400 mt-4">
          {{ formTitle }} &bull; Record ID: {{ recordId }}
        </p>
      </div>

    </div>
  `
})
export class ViewRecordComponent implements OnInit {

  formCode = '';
  recordId = '';
  formTitle = '';
  dataSaveTableName = '';
  isLoading = true;
  errorMessage = '';
  recordData: any = null;
  displayedColumns: string[] = [];
  fieldLabels: Record<string, string> = {};
  fieldTypes: Record<string, string> = {};
  fieldOptionItems: Record<string, { text: string; value: string }[]> = {};
  gridLabelMap: Record<string, string> = {};
  fileUploadColumnNames: string[] = [];
  fileUploadTypeMap: Record<string, string> = {};
  fileLinksData: Record<string, { name: string; link: string; fromDate: string; toDate: string; fileComment: string; remarkNote: string }[]> = {};
  matrixColumnNames: string[] = [];
  signatureColumnNames: string[] = [];
  matrixFieldConfigs: Record<string, any> = {};

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.formCode = this.route.snapshot.queryParamMap.get('formCode') || '';
    this.recordId = this.route.snapshot.queryParamMap.get('recordId') || '';

    if (!this.formCode || !this.recordId) {
      this.errorMessage = 'Invalid link – form code or record ID is missing.';
      this.isLoading = false;
      return;
    }

    try {
      await this.loadFormSchema();
      await this.loadGridLabels();
      await this.loadRecord();
    } catch (err: any) {
      this.errorMessage = err?.message || 'Failed to load record. Please try again.';
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  private async loadFormSchema(): Promise<void> {
    let found: any = null;

    // Public/mobile QR flow may not have an auth context for ListOfAllFormNames;
    // fetch by form code first to avoid token-scoped failures.
    const formByCodeUrl = `${this.envService.siteUrl}/api/FormCSS/GetFormDesignCssService/${encodeURIComponent(this.formCode)}`;
    try {
      const byCodeData: any = await firstValueFrom(this.http.get<any[]>(formByCodeUrl));
      const byCodeList = Array.isArray(byCodeData) ? byCodeData : [];
      const byCodeCamelList = this.utilityHelperService.toCamelCaseKeys(byCodeList);
      found = byCodeCamelList[0] || null;
    } catch {
      // fallback below
    }

    if (!found) {
      const listUrl = `${this.envService.siteUrl}/api/FormCSS/ListOfAllFormNames`;
      const data: any = await firstValueFrom(this.http.get<any[]>(listUrl));
      const list = Array.isArray(data) ? data : [];
      const camelList = this.utilityHelperService.toCamelCaseKeys(list);
      found = camelList.find((f: any) =>
        String(f.formCode || '').toLowerCase() === this.formCode.toLowerCase()
      );
    }

    if (!found) {
      throw new Error(`Form "${this.formCode}" not found.`);
    }

    this.formTitle = found.clientFormName || found.formName || this.formCode;
    this.dataSaveTableName = found.clientFormName || this.formCode;

    try {
      const parsed = typeof found.formJson === 'string'
        ? JSON.parse(found.formJson)
        : found.formJson;
      this.extractFieldMeta(parsed);
    } catch {
      // best-effort
    }
  }

  private async loadGridLabels(): Promise<void> {
    try {
      const url = `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridColumnsList/${encodeURIComponent(this.formCode)}`;
      const data: any = await firstValueFrom(this.http.get<any[]>(url));
      const list = Array.isArray(data) ? data : [];
      const camelList = this.utilityHelperService.toCamelCaseKeys(list);
      camelList.forEach((col: any) => {
        const fieldName = col.fieldName || col.field_name;
        const gridLabel = col.gridLabel || col.grid_label;
        if (fieldName && gridLabel) {
          this.gridLabelMap[String(fieldName).toLowerCase()] = String(gridLabel);
        }
      });
    } catch {
      // best-effort – fall back to fieldLabels from formJson
    }
  }

  /** Resolves the display label for a field: grid label > field label > meta label > raw key. */
  private getLabel(key: string): string {
    return this.gridLabelMap[key.toLowerCase()]
      || this.fieldLabels[key]
      || key;
  }

  /** Walks the schema tree and populates field metadata used by the shared record-view component. */
  private extractFieldMeta(schema: any): void {
    if (!schema) return;

    this.fileUploadColumnNames = [];
    this.fileUploadTypeMap = {};
    this.matrixColumnNames = [];
    this.signatureColumnNames = [];
    this.matrixFieldConfigs = {};

    const visit = (node: any) => {
      if (!node) return;
      if (Array.isArray(node)) { node.forEach(visit); return; }
      if (typeof node !== 'object') return;

      if (node.name) {
        const key = String(node.name);
        const lowerKey = key.toLowerCase();
        if (node.label) this.fieldLabels[key] = String(node.label);
        if (node.type) this.fieldTypes[key] = String(node.type).toLowerCase();
        const t = String(node.type || '').replace(/\s+/g, '').toLowerCase();
        if ((t === 'buttongroup' || t === 'cardselect') && Array.isArray(node.optionItems)) {
          this.fieldOptionItems[key] = node.optionItems.map((o: any) => ({ text: String(o.text ?? ''), value: String(o.value ?? '') }));
        }
        if (FILE_FIELD_TYPES.has(t)) {
          if (!this.fileUploadColumnNames.includes(lowerKey)) {
            this.fileUploadColumnNames.push(lowerKey);
          }
          this.fileUploadTypeMap[lowerKey] = t;
        }
        if (t === MATRIX_FIELD_TYPE) {
          if (!this.matrixColumnNames.includes(lowerKey)) {
            this.matrixColumnNames.push(lowerKey);
          }
          this.matrixFieldConfigs[lowerKey] = {
            matrixRows: node.matrixRows,
            matrixCols: node.matrixCols,
            matrixRowHeaders: Array.isArray(node.matrixRowHeaders) ? node.matrixRowHeaders : [],
            matrixColHeaders: Array.isArray(node.matrixColHeaders) ? node.matrixColHeaders : [],
          };
        }
        if (t === SIGNATURE_FIELD_TYPE && !this.signatureColumnNames.includes(lowerKey)) {
          this.signatureColumnNames.push(lowerKey);
        }
      }
      ['fields', 'children', 'columns', 'rows', 'sections', 'tabs', 'items'].forEach(k => {
        if (Array.isArray(node[k])) node[k].forEach(visit);
      });
    };

    visit(schema);
  }

  private async loadRecord(): Promise<void> {
    const qrUrl = `${this.envService.siteUrl}/api/MobileDataOperation/GetByRecordForQr`;
    const legacyGetByRecordUrl = `${this.envService.siteUrl}/api/MobileDataOperation/GetByRecord`;
    const legacyMobileExecuteUrl = `${this.envService.siteUrl}/api/FormOperations/MobileExecuteOperation`;

    const payload = {
      TableName: this.dataSaveTableName,
      FormCode: this.formCode,
      RecordId: this.recordId,
      UserEmail: ''
    };

    let data: any;
    try {
      data = await firstValueFrom(this.http.get<any>(qrUrl, {
        params: {
          tableName: this.dataSaveTableName,
          formCode: this.formCode,
          recordId: this.recordId
        }
      }));
    } catch {
      try {
        data = await firstValueFrom(this.http.post<any>(qrUrl, payload));
      } catch {
        try {
          data = await firstValueFrom(this.http.post<any>(legacyGetByRecordUrl, payload));
        } catch {
          data = await firstValueFrom(this.http.post<any>(legacyMobileExecuteUrl, {
            TableName: this.dataSaveTableName,
            Action: 'GETBYRECORDID',
            RecordId: this.recordId,
            JsonData: null,
            ClientCode: null,
            FormCode: this.formCode,
            UserEmail: '',
            FromDate: null,
            ToDate: null
          }));
        }
      }
    }

    let record: any = null;
    try {
      if (data[0]?.apiData?.JsonData) {
        const parsed = typeof data[0].apiData.JsonData === 'string'
          ? JSON.parse(data[0].apiData.JsonData)
          : data[0].apiData.JsonData;
        record = Array.isArray(parsed) ? parsed[0] : parsed;
      } else if (Array.isArray(data) && data.length) {
        record = data[0]?.apiData?.[0] ?? data[0];
      }
    } catch {
      // best-effort
    }

    if (!record) {
      throw new Error('Record not found.');
    }

    const normalizedRecord: Record<string, any> = {};
    Object.entries(record)
      .filter(([key]) => !this.isHidden(key))
      .forEach(([key, value]) => {
        const rawValue = value != null ? String(value) : '';
        const fieldType = (this.fieldTypes[key] ?? '').replace(/\s+/g, '').toLowerCase();
        if ((fieldType === 'buttongroup' || fieldType === 'cardselect') && rawValue) {
          const opts = this.fieldOptionItems[key] ?? [];
          const match = opts.find(option => String(option.value) === rawValue);
          normalizedRecord[key] = match?.text || rawValue;
          return;
        }
        normalizedRecord[key] = rawValue;
      });

    this.recordData = normalizedRecord;
    this.displayedColumns = Object.keys(normalizedRecord);
    this.fileLinksData = {};

    // Fetch file details for file-type fields (parallel, best-effort)
    const formName = this.dataSaveTableName || this.formCode;
    await Promise.all(
      Object.keys(normalizedRecord)
        .filter(key => this.fileUploadColumnNames.includes(key.toLowerCase()))
        .map(async key => {
          try {
            const apiUrl = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName`
              + `/${encodeURIComponent(this.formCode)}`
              + `/${encodeURIComponent(formName)}`
              + `/${encodeURIComponent(this.recordId)}`
              + `/${encodeURIComponent(key)}`;
            const res: any = await firstValueFrom(this.http.get<any>(apiUrl));
            const list: any[] = Array.isArray(res?.apidata) ? res.apidata : [];
            this.fileLinksData[key.toLowerCase()] = list.map(f => this.mapFileEntry(f));
          } catch {
            // silent — leave files empty
          }
        })
    );

    this.cdr.detectChanges();
  }

  private isHidden(key: string): boolean {
    const lower = key.toLowerCase();
    return HIDDEN_KEYS.has(key) || lower === 'id' || lower === 'is_active' || lower === 'is_delete'
      || lower.startsWith('_');
  }

  private mapFileEntry(f: any): { name: string; link: string; fromDate: string; toDate: string; fileComment: string; remarkNote: string } {
    const name: string = f.OriginalFileName ?? f.originalFileName ?? f.AzureFileName ?? f.azureFileName ?? 'File';
    const link: string = f.DownloadLink ?? f.downloadLink ?? '';
    return {
      name,
      link,
      fileComment: f.FileComment ?? f.fileComment ?? '',
      fromDate: f.FromDate ?? f.fromDate ?? '',
      toDate: f.ToDate ?? f.toDate ?? '',
      remarkNote: f.RemarkNote ?? f.remarkNote ?? '',
    };
  }
}

