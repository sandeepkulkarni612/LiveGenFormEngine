import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';

export interface FileItem {
  name: string;
  link: string;
  fromDate: string;
  toDate: string;
  fileComment: string;
  remarkNote: string;
}

export interface RecordViewField {
  label: string;
  key: string;
  value: any;
}

export interface FileViewField {
  label: string;
  key: string;
  files: FileItem[];
  schemaType: string;
}

export interface MatrixViewField {
  label: string;
  key: string;
  data: string[][];
  colHeaders: string[];
  rowHeaders: string[];
}

export interface NestedViewField {
  label: string;
  key: string;
  value: any;
}

@Component({
  selector: 'app-record-view',
  standalone: true,
  imports: [CommonModule, DragDropModule, MatIconModule],
  providers: [DatePipe],
  templateUrl: './record-view.component.html',
})
export class RecordViewComponent implements OnChanges {
  @Input() show = false;
  /** When true, renders only the body content (no modal overlay/header/footer) for embedding inside another panel */
  @Input() embedded = false;
  @Input() record: any = null;
  @Input() formTitle = '';
  @Input() formCode = '';
  @Input() recordId: any = null;
  @Input() gridLabelMap: { [fieldName: string]: string } = {};
  @Input() displayedColumns: string[] = [];
  @Input() schema: any = null;
  @Input() formDesignCSS: any = null;
  /** Lowercase column names that are file-upload type */
  @Input() fileUploadColumnNames: string[] = [];
  /** Maps lowercase col name → schema type ('photowithcomment', 'documentwithexpiration', etc.) */
  @Input() fileUploadTypeMap: { [col: string]: string } = {};
  /** Maps lowercase col name → fetched file items */
  @Input() fileLinksData: { [colLower: string]: FileItem[] } = {};
  /** Lowercase column names that are matrix type */
  @Input() matrixColumnNames: string[] = [];
  /** Lowercase column names that are signature type */
  @Input() signatureColumnNames: string[] = [];
  /** Config per matrix column: rowHeaders, colHeaders, matrixRows, matrixCols */
  @Input() matrixFieldConfigs: { [col: string]: any } = {};

  @Output() closed = new EventEmitter<void>();

  activeTab: 'details' | 'matrix' = 'details';
  regularFields: RecordViewField[] = [];
  nestedFields: NestedViewField[] = [];
  fileFields: FileViewField[] = [];
  signatureFields: RecordViewField[] = [];
  matrixFields: MatrixViewField[] = [];
  private schemaFieldOrder = new Map<string, number>();
  private schemaFieldLabels = new Map<string, string>();
  private nestedSchemaFieldKeys = new Set<string>();

  /**
   * System / metadata field names (normalized: lowercase, no underscores).
   * These are hidden from the record view popup.
   */
  private readonly systemFieldKeys = new Set([
    'id', 'recordid', 'updatedate', 'updateddate', 'updatedat', 'updatedby',
    'itemlevel', 'parentlevel', 'tasklevel',
    'clientid', 'clientcode',
    'formname', 'formcode', 'formversion',
    'useremail', 'userfirstname', 'userlastname',
    'latitude', 'longitude',
    'requeststarttime', 'processtime', 'requestcompletetime',
    'isactive', 'isdelete',
    'jsondata', 'fulljsondata',
  ]);

  constructor(private datePipe: DatePipe) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['show'] && this.show) {
      this.activeTab = 'details';
    }

    if (changes['schema'] || changes['record']) {
      this.buildSchemaFieldMetadata();
    }

    if (!this.record) return;

    const matrixChanged = !!(changes['record'] || changes['displayedColumns'] || changes['schema'] ||
      changes['gridLabelMap'] || changes['matrixColumnNames'] || changes['matrixFieldConfigs']);
    const fileChanged = !!(changes['fileLinksData'] || changes['fileUploadTypeMap'] ||
      changes['fileUploadColumnNames'] || changes['record'] || changes['displayedColumns'] ||
      changes['schema'] || changes['gridLabelMap'] || changes['signatureColumnNames']);

    if (matrixChanged) {
      this.buildMatrixFields();
    }
    if (fileChanged) {
      this.buildNonMatrixFields();
    }
  }

  private normalize(key: string): string {
    return key.toLowerCase().replace(/_/g, '').replace(/\s/g, '');
  }

  private buildSchemaFieldMetadata(): void {
    this.schemaFieldOrder.clear();
    this.schemaFieldLabels.clear();
    this.nestedSchemaFieldKeys.clear();
    let position = 0;

    const nestedControlTypes = new Set(['section', 'repeater', 'container', 'repeatable-section']);

    const registerKey = (key: string, label: any, isNestedChild: boolean): void => {
      const normalizedKey = this.normalize(key);
      if (!this.schemaFieldOrder.has(normalizedKey)) {
        this.schemaFieldOrder.set(normalizedKey, position++);
      }
      if (label) {
        this.schemaFieldLabels.set(normalizedKey, String(label));
      }
      if (isNestedChild) {
        this.nestedSchemaFieldKeys.add(normalizedKey);
      }
    };

    const visit = (node: any, insideNestedControl = false): void => {
      if (!node || typeof node !== 'object') return;

      const fields = Array.isArray(node.fields) ? node.fields : [];
      for (const field of fields) {
        const key = String(field?.name || field?.id || '').trim();
        if (key) {
          registerKey(key, field?.label, insideNestedControl);
        }

        const fieldType = String(field?.type || '').replace(/\s+/g, '').toLowerCase();
        visit(field, insideNestedControl || nestedControlTypes.has(fieldType));
      }

      const sections = Array.isArray(node.sections) ? node.sections : [];
      sections.forEach((section: any) => visit(section, insideNestedControl));

      const children = Array.isArray(node.children) ? node.children : [];
      for (const child of children) {
        const childKey = String(child?.name || child?.id || '').trim();
        if (childKey) {
          registerKey(childKey, child?.label || child?.title, insideNestedControl);
        }
        visit(child, true);
      }
    };

    visit(this.schema);
  }

  private orderKeys(keys: string[]): string[] {
    const displayedOrder = new Map(
      this.displayedColumns.map((key, index) => [this.normalize(key), index])
    );

    return keys
      .map((key, originalIndex) => ({ key, originalIndex }))
      .sort((a, b) => {
        const aNormalized = this.normalize(a.key);
        const bNormalized = this.normalize(b.key);
        const aSchema = this.schemaFieldOrder.get(aNormalized);
        const bSchema = this.schemaFieldOrder.get(bNormalized);

        if (aSchema !== undefined || bSchema !== undefined) {
          if (aSchema === undefined) return 1;
          if (bSchema === undefined) return -1;
          return aSchema - bSchema;
        }

        const aDisplayed = displayedOrder.get(aNormalized);
        const bDisplayed = displayedOrder.get(bNormalized);
        if (aDisplayed !== undefined || bDisplayed !== undefined) {
          if (aDisplayed === undefined) return 1;
          if (bDisplayed === undefined) return -1;
          return aDisplayed - bDisplayed;
        }

        return a.originalIndex - b.originalIndex;
      })
      .map(item => item.key);
  }

  private isSystemField(key: string): boolean {
    return key.startsWith('_') || this.systemFieldKeys.has(this.normalize(key));
  }

  private isFileUpload(key: string): boolean {
    const lower = key.toLowerCase();
    return this.fileUploadColumnNames.some(c => c === lower);
  }

  private isMatrix(key: string): boolean {
    const lower = key.toLowerCase();
    return this.matrixColumnNames.some(c => c === lower);
  }

  private isSignature(key: string): boolean {
    const lower = key.toLowerCase();
    return this.signatureColumnNames.some(c => c === lower);
  }

  private isPlainObject(value: any): boolean {
    return !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);
  }

  private isNestedValue(value: any): boolean {
    return Array.isArray(value) || this.isPlainObject(value);
  }

  getNestedValueKind(value: any): 'primitive' | 'array' | 'object' {
    if (Array.isArray(value)) return 'array';
    if (this.isPlainObject(value)) return 'object';
    return 'primitive';
  }

  getNestedDepthClasses(level: number): string {
    const styles = [
      'border-violet-400 bg-violet-50/40',
      'border-blue-400 bg-blue-50/40',
      'border-emerald-400 bg-emerald-50/40',
      'border-amber-400 bg-amber-50/40',
      'border-rose-400 bg-rose-50/40',
      'border-cyan-400 bg-cyan-50/40',
      'border-indigo-400 bg-indigo-50/40',
      'border-teal-400 bg-teal-50/40',
      'border-orange-400 bg-orange-50/40',
      'border-pink-400 bg-pink-50/40',
      'border-lime-400 bg-lime-50/40',
      'border-sky-400 bg-sky-50/40',
      'border-fuchsia-400 bg-fuchsia-50/40',
      'border-purple-400 bg-purple-50/40',
      'border-red-400 bg-red-50/40',
      'border-green-400 bg-green-50/40',
      'border-yellow-400 bg-yellow-50/40',
      'border-stone-400 bg-stone-50/40',
      'border-neutral-400 bg-neutral-50/40',
      'border-slate-400 bg-slate-50/40',
      'border-zinc-400 bg-zinc-50/40',
      'border-gray-400 bg-gray-50/40',
      'border-red-300 bg-red-100/40',
      'border-blue-300 bg-blue-100/40',
      'border-emerald-300 bg-emerald-100/40'
    ];

    return styles[Math.max(0, level) % styles.length];
  }

  getNestedHeadingClass(level: number): string {
    const colors = [
      'text-violet-700', 'text-blue-700', 'text-emerald-700', 'text-amber-700',
      'text-rose-700', 'text-cyan-700', 'text-indigo-700', 'text-teal-700',
      'text-orange-700', 'text-pink-700', 'text-lime-700', 'text-sky-700',
      'text-fuchsia-700', 'text-purple-700', 'text-red-700', 'text-green-700',
      'text-yellow-700', 'text-stone-700', 'text-neutral-700', 'text-slate-700',
      'text-zinc-700', 'text-gray-700', 'text-red-600', 'text-blue-600',
      'text-emerald-600'
    ];

    return colors[Math.max(0, level) % colors.length];
  }

  private getRuntimeNestedFieldKeys(record: any): Set<string> {
    const nestedKeys = new Set<string>();

    const collect = (value: any): void => {
      if (Array.isArray(value)) {
        value.forEach(collect);
        return;
      }

      if (!this.isPlainObject(value)) return;

      for (const key of Object.keys(value)) {
        nestedKeys.add(this.normalize(key));
        collect(value[key]);
      }
    };

    for (const value of Object.values(record || {})) {
      if (this.isNestedValue(value)) {
        collect(value);
      }
    }

    return nestedKeys;
  }

  /** Rebuilds only regular + file fields. Safe to call when fileLinksData updates — does NOT touch matrixFields. */
  private buildNonMatrixFields(): void {
    if (!this.record) { this.regularFields = []; this.nestedFields = []; this.fileFields = []; this.signatureFields = []; return; }
    const runtimeNestedFieldKeys = this.getRuntimeNestedFieldKeys(this.record);
    const allKeys = this.orderKeys(
      Object.keys(this.record).filter(k => !this.isSystemField(k) && !this.isMatrix(k))
    );
    this.regularFields = [];
    this.nestedFields = [];
    this.fileFields = [];
    this.signatureFields = [];
    for (const key of allKeys) {
      const value = this.record[key];
      const normalizedKey = this.normalize(key);
      const isDuplicateNestedField = !this.isNestedValue(value) &&
        (this.nestedSchemaFieldKeys.has(normalizedKey) || runtimeNestedFieldKeys.has(normalizedKey));
      if (isDuplicateNestedField) {
        continue;
      }

      if (this.isFileUpload(key)) {
        const colLower = key.toLowerCase();
        const files = this.fileLinksData[colLower] || [];
        const schemaType = this.fileUploadTypeMap[colLower] || 'file';
        this.fileFields.push({ label: this.getLabel(key), key, files, schemaType });
      } else if (this.isSignature(key)) {
        this.signatureFields.push({ label: this.getLabel(key), key, value });
      } else if (this.isBase64Value(value)) {
        continue;
      } else if (this.isNestedValue(value)) {
        this.nestedFields.push({ label: this.getLabel(key), key, value });
      } else {
        this.regularFields.push({ label: this.getLabel(key), key, value });
      }
    }
  }

  getNestedEntries(value: any): Array<{ key: string; label: string; value: any }> {
    if (!this.isPlainObject(value)) return [];

    return this.orderKeys(
      Object.keys(value)
        .filter(key => !this.isSystemField(key) && !this.isMatrix(key) && !this.isBase64Value(value[key]))
    )
      .map(key => ({
        key,
        label: this.getLabel(key),
        value: value[key],
      }));
  }

  getVisibleNestedArrayItems(value: any): Array<{ index: number; value: any }> {
    if (!Array.isArray(value)) return [];

    return value
      .map((item, index) => ({ index, value: item }))
      .filter(item => !this.isBase64Value(item.value));
  }

  isBase64Value(value: any): boolean {
    if (typeof value !== 'string') return false;

    const text = value.trim();
    if (/^data:[^;,]+(?:;[^;,]+)*;base64,/i.test(text)) return true;

    const compact = text.replace(/\s/g, '');
    return compact.length >= 256 && compact.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(compact);
  }

  nestedValueSummary(value: any): string {
    if (Array.isArray(value)) {
      return `Array (${value.length})`;
    }

    if (this.isPlainObject(value)) {
      return `Object (${Object.keys(value).length})`;
    }

    return this.formatValue(value);
  }

  isNestedPrimitive(value: any): boolean {
    return !this.isNestedValue(value);
  }

  /** Rebuilds only matrix fields. Only called when record / matrix config changes — NOT on file link updates. */
  private buildMatrixFields(): void {
    if (!this.record) { this.matrixFields = []; return; }
    const allKeys = Object.keys(this.record).filter(k => !this.isSystemField(k) && this.isMatrix(k));
    this.matrixFields = allKeys.map(key => this.buildMatrixField(key));
  }

  private buildMatrixField(key: string): MatrixViewField {
    const config = this.matrixFieldConfigs[key.toLowerCase()] || {};
    const rows = config.matrixRows || 3;
    const cols = config.matrixCols || 3;
    let data: string[][];
    let savedColHeaders: string[] | null = null;
    try {
      const stored = JSON.parse(this.record[key] || 'null');
      if (stored && !Array.isArray(stored) && Array.isArray(stored.data)) {
        data = stored.data;
        savedColHeaders = Array.isArray(stored.colHeaders) ? stored.colHeaders : null;
      } else {
        data = Array.isArray(stored) ? stored : Array.from({ length: rows }, () => Array(cols).fill(''));
      }
    } catch {
      data = Array.from({ length: rows }, () => Array(cols).fill(''));
    }
    while (data.length < rows) data.push(Array(cols).fill(''));
    data.forEach(r => { while (r.length < cols) r.push(''); });

    const actualCols = data[0]?.length || cols;
    const actualRows = data.length || rows;
    const colHeaders = Array.from({ length: actualCols }, (_, i) =>
      savedColHeaders?.[i] ?? config.matrixColHeaders?.[i] ?? `Col ${i + 1}`);
    const rowHeaders = Array.from({ length: actualRows }, (_, i) =>
      config.matrixRowHeaders?.[i] ?? `Row ${i + 1}`);

    return { label: this.getLabel(key), key, data, colHeaders, rowHeaders };
  }

  private getLabel(key: string): string {
    return this.schemaFieldLabels.get(this.normalize(key)) ||
      this.gridLabelMap[key.toLowerCase()] ||
      this.gridLabelMap[key] ||
      this.formatKey(key);
  }

  private formatKey(key: string): string {
    return key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, c => c.toUpperCase());
  }

  // ── Schema type helpers ──────────────────────────────────────
  isExpiryType(schemaType: string): boolean {
    return schemaType === 'documentwithexpiration' || schemaType === 'documentwithexpirationandremarknote';
  }

  isCommentType(schemaType: string): boolean {
    return schemaType === 'photowithcomment';
  }

  isRemarkType(schemaType: string): boolean {
    return schemaType === 'documentwithexpirationandremarknote';
  }

  formatDate(dateStr: string): string {
    if (!dateStr || dateStr === 'undefined' || dateStr === 'null') return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return this.datePipe.transform(d, 'MM/dd/yyyy') || dateStr;
    } catch { return dateStr; }
  }

  // ── Getters ──────────────────────────────────────────────────
  get hasMatrixTab(): boolean {
    return this.matrixFields.length > 0;
  }

  get totalDetailFields(): number {
    return this.regularFields.length + this.nestedFields.length + this.fileFields.length + this.signatureFields.length;
  }

  // ── Value helpers ────────────────────────────────────────────
  formatValue(value: any): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'string') {
      const formattedTemporal = this.formatTemporalValue(value);
      if (formattedTemporal) return formattedTemporal;
    }
    if (typeof value === 'object') {
      try { return JSON.stringify(value); } catch { return String(value); }
    }
    return String(value);
  }

  private formatTemporalValue(raw: string): string | null {
    const value = String(raw || '').trim();
    if (!value) return null;

    // Time-only value: normalize to 12-hour clock with uppercase AM/PM.
    const timeMatch = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?$/);
    if (timeMatch) {
      const hour = Number(timeMatch[1]);
      const minute = Number(timeMatch[2]);
      if (hour <= 23 && minute <= 59) {
        const period = (timeMatch[4] || '').toUpperCase();
        let normalizedHour = hour;
        let normalizedPeriod = period;

        if (!normalizedPeriod) {
          normalizedPeriod = normalizedHour >= 12 ? 'PM' : 'AM';
        }

        if (normalizedHour === 0) normalizedHour = 12;
        else if (normalizedHour > 12) normalizedHour -= 12;

        return `${String(normalizedHour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${normalizedPeriod}`;
      }
    }

    // Date-time value: render with AM/PM.
    const looksLikeDateTime =
      /^\d{4}-\d{2}-\d{2}[T\s]\d{1,2}:\d{2}/.test(value) ||
      /^\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}[,\s]+\d{1,2}:\d{2}/.test(value);

    if (looksLikeDateTime) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        const formatted = this.datePipe.transform(d, 'dd/MM/yyyy hh:mm a');
        if (formatted) return formatted.replace(/\bam\b/gi, 'AM').replace(/\bpm\b/gi, 'PM');
      }
    }

    // Date-only value: render in dd/MM/yyyy.
    const looksLikeDateOnly =
      /^\d{4}-\d{2}-\d{2}$/.test(value) ||
      /^\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}$/.test(value);

    if (looksLikeDateOnly) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        const formatted = this.datePipe.transform(d, 'dd/MM/yyyy');
        if (formatted) return formatted;
      }
    }

    return null;
  }

  isEmptyValue(value: any): boolean {
    return value === null || value === undefined || value === '';
  }

  formatMatrixCellValue(value: any): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') {
      const normalized = value.trim();
      if (!normalized || normalized === '—' || normalized === 'â€”') return '';
      return normalized;
    }
    return String(value);
  }

  isImageValue(value: any): boolean {
    if (typeof value !== 'string') return false;
    return value.startsWith('data:image') || /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(value);
  }

  isUrlValue(value: any): boolean {
    if (typeof value !== 'string') return false;
    return value.startsWith('http://') || value.startsWith('https://');
  }

  /** Derives the ViewFile URL from a DownloadFile URL (inline Content-Disposition — browser preview). */
  getViewLink(downloadLink: string): string {
    return downloadLink.replace('/DownloadFile/', '/ViewFile/');
  }

  /** Copies the file download link to clipboard. */
  copyFileLink(link: string): void {
    navigator.clipboard.writeText(link).catch(() => {});
  }

  /** trackBy for matrix *ngFor — prevents DOM recreation (and scroll reset) when array is rebuilt */
  trackByKey(_index: number, item: MatrixViewField): string {
    return item.key;
  }

  setTab(tab: 'details' | 'matrix'): void {
    this.activeTab = tab;
  }

  close(): void {
    this.closed.emit();
  }
}
