import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { FormCSSService } from '../../../services/FormCSS.service';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { DynamicSectionComponent } from '../dynamic-section/dynamic-section.component';

@Component({
  selector: 'app-dynamic-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DynamicSectionComponent],
  providers: [DatePipe],
  templateUrl: './dynamic-grid.component.html',
})
export class DynamicGridComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Form metadata
  formCode = '';
  formTitle = '';
  schema: any = null;
  dataSaveTableName = '';

  // Reactive form (for add/edit modal)
  form!: FormGroup;
  isFormLoading = false;

  // Grid data
  tableData: any[] = [];
  filteredData: any[] = [];
  displayedColumns: string[] = [];
  isLoading = false;

  // Filters
  searchQuery = '';
  fromDate = '';
  toDate = '';
  exportType = 'Current Records';

  // Pagination
  currentPage = 1;
  pageSize = 10;
  pageSizeOptions = [5, 10, 25, 50, 100];

  // Select all toggle
  selectAll = false;

  // Active row action menu id
  activeMenuRowId: any = null;

  // Modal state
  showModal = false;
  modalMode: 'add' | 'edit' | 'copy' = 'add';
  editRecordId: any = null;

  // QR modal
  showQrModal = false;
  qrRecordData: any = null;

  // Delete confirm
  showDeleteConfirm = false;
  deleteRecordId: any = null;

  constructor(
    private route: ActivatedRoute,
    private formcss: FormCSSService,
    private fb: FormBuilder,
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private datePipe: DatePipe,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const now = new Date();
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    this.toDate = this.datePipe.transform(now, 'yyyy-MM-dd') || '';
    this.fromDate = this.datePipe.transform(oneYearAgo, 'yyyy-MM-dd') || '';

    this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.formCode = params['code'] || '';
      if (this.formCode) {
        this.loadFormSchema();
        this.loadGridData();
      }
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Schema loading
  // ──────────────────────────────────────────────────────────────
  async loadFormSchema() {
    try {
      const apiFormsData = await this.formcss.GetAllFormList();
      if (Array.isArray(apiFormsData)) {
        const foundForm = apiFormsData.find((x: any) => x.formCode === this.formCode);
        if (foundForm) {
          this.formTitle = foundForm.clientFormName || this.formCode;
          this.dataSaveTableName = foundForm.clientFormName || this.formCode;
          const parsedJson = JSON.parse(foundForm.formJson || '{}');
          this.schema = parsedJson;
          this.initForm();
          this.cdr.detectChanges();
        }
      }
    } catch (err) {
      console.error('Error loading form schema:', err);
    }
  }

  initForm() {
    if (this.schema) {
      this.form = this.buildGroup(this.schema);
    }
  }

  buildValidators(field: any): any[] {
    const v: any[] = [];
    const val = field.validations || {};
    if (field.isRequired || val.required) v.push(Validators.required);
    if (field.type === 'email' || val.email) v.push(Validators.email);
    if (val.minLength) v.push(Validators.minLength(val.minLength));
    if (val.maxLength) v.push(Validators.maxLength(val.maxLength));
    if (val.min) v.push(Validators.min(val.min));
    if (val.max) v.push(Validators.max(val.max));
    if (field.regexPattern || val.pattern) v.push(Validators.pattern(field.regexPattern || val.pattern));
    return v;
  }

  buildGroup(section: any): FormGroup {
    const group: any = {};
    section.fields?.forEach((field: any) => {
      if (field.type === 'section' || field.type === 'repeater') {
        if (field.fields?.length) {
          group[field.name || field.id] = this.buildGroup({ fields: field.fields });
        }
        return;
      }
      if (field.name) {
        group[field.name] = [field.value ?? '', this.buildValidators(field)];
      }
    });
    section.children?.forEach((child: any) => {
      group[child.id] = this.buildGroup(child);
    });
    return this.fb.group(group);
  }

  // ──────────────────────────────────────────────────────────────
  // Grid data loading
  // ──────────────────────────────────────────────────────────────
  loadGridData() {
    if (!this.formCode) return;
    this.isLoading = true;
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      Action: 'SELECT',
      RecordId: null,
      JsonData: null,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.fromDate,
      ToDate: this.toDate,
      FromRowNumber: 0,
      ToRowNumber : 2000000
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data: any) => {
        this.parseGridResponse(data);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Grid load error:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  parseGridResponse(data: any) {    let rows: any[] = [];
    try {
      if (Array.isArray(data)) {
        rows = data[0].apiData || [];
      } else if (data?.apiResult?.JsonData) {
        const parsed =
          typeof data.apiResult.JsonData === 'string'
            ? JSON.parse(data.apiResult.JsonData)
            : data.apiResult.JsonData;
        rows = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
      } else if (data?.data && Array.isArray(data.data)) {
        rows = data.data;
      }
    } catch (e) {
      console.error('Response parse error:', e);
    }

    this.tableData = rows.map(r => ({ ...r, _selected: false }));
    this.filteredData = [...this.tableData];

    if (this.tableData.length > 0) {
      this.displayedColumns = Object.keys(this.tableData[0]).filter(k => !k.startsWith('_'));
    }
    this.currentPage = 1;
  }

  // ──────────────────────────────────────────────────────────────
  // Computed helpers
  // ──────────────────────────────────────────────────────────────
  get visibleColumns(): string[] {
    return this.displayedColumns.filter(
      c => !['id', 'recordid', 'createdat', 'updatedat', '_selected'].includes(c.toLowerCase())
    );
  }

  get pagedData(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredData.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
  }

  get pageNumbers(): number[] {
    const total = this.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    // Show pages around current
    const pages: number[] = [1];
    if (this.currentPage > 3) pages.push(-1); // ellipsis
    for (let i = Math.max(2, this.currentPage - 1); i <= Math.min(total - 1, this.currentPage + 1); i++) {
      pages.push(i);
    }
    if (this.currentPage < total - 2) pages.push(-2); // ellipsis
    pages.push(total);
    return pages;
  }

  get recordIdKey(): string {
    if (!this.tableData.length) return 'id';
    const keys = Object.keys(this.tableData[0]);
    return ['recordId', 'RecordId', 'id', 'ID', 'Id'].find(k => keys.includes(k)) || keys[0];
  }

  get selectedRows(): any[] {
    return this.filteredData.filter(r => r._selected);
  }

  get modalTitle(): string {
    if (this.modalMode === 'edit') return `Edit ${this.formTitle} Record`;
    if (this.modalMode === 'copy') return `Copy ${this.formTitle} Record`;
    return `Add New ${this.formTitle} Record`;
  }

  get submitLabel(): string {
    return this.modalMode === 'edit' ? 'Update' : 'Save';
  }

  // ──────────────────────────────────────────────────────────────
  // Search & filter
  // ──────────────────────────────────────────────────────────────
  onSearch() {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) {
      this.filteredData = [...this.tableData];
    } else {
      this.filteredData = this.tableData.filter(row =>
        Object.values(row).some(val => String(val ?? '').toLowerCase().includes(q))
      );
    }
    this.currentPage = 1;
  }

  refreshGrid() {
    this.searchQuery = '';
    this.loadGridData();
  }

  // ──────────────────────────────────────────────────────────────
  // Selection
  // ──────────────────────────────────────────────────────────────
  toggleSelectAll() {
    this.selectAll = !this.selectAll;
    this.tableData.forEach(r => (r._selected = this.selectAll));
    this.filteredData.forEach(r => (r._selected = this.selectAll));
  }

  // ──────────────────────────────────────────────────────────────
  // Action menu
  // ──────────────────────────────────────────────────────────────
  toggleMenu(row: any, event: MouseEvent) {
    event.stopPropagation();
    const id = row[this.recordIdKey];
    this.activeMenuRowId = this.activeMenuRowId === id ? null : id;
  }

  closeMenu() {
    this.activeMenuRowId = null;
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.closeMenu();
  }

  // ──────────────────────────────────────────────────────────────
  // Modal: Add
  // ──────────────────────────────────────────────────────────────
  openAddModal() {
    this.modalMode = 'add';
    this.editRecordId = null;
    this.initForm();
    this.showModal = true;
    this.closeMenu();
  }

  // ──────────────────────────────────────────────────────────────
  // Modal: Edit
  // ──────────────────────────────────────────────────────────────
  editRecord(row: any) {
    this.modalMode = 'edit';
    this.editRecordId = row[this.recordIdKey];
    // Render form first (empty), then patch values after API fetch
    this.initForm();
    this.showModal = true;
    this.closeMenu();

    this.isFormLoading = true;
    this.fetchRecord(this.editRecordId).then(record => {
      if (record) {
        this.patchFormValues(record);
      }
      this.isFormLoading = false;
      this.cdr.detectChanges();
    }).catch(err => {
      console.error('Error fetching record for edit:', err);
      this.isFormLoading = false;
      this.cdr.detectChanges();
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Modal: Copy
  // ──────────────────────────────────────────────────────────────
  copyRecord(row: any) {
    this.modalMode = 'copy';
    this.editRecordId = null;
    this.initForm();
    this.showModal = true;
    this.closeMenu();

    this.isFormLoading = true;
    this.fetchRecord(row[this.recordIdKey]).then(record => {
      if (record) {
        this.patchFormValues(record);
      }
      this.isFormLoading = false;
      this.cdr.detectChanges();
    }).catch(err => {
      console.error('Error fetching record for copy:', err);
      this.isFormLoading = false;
      this.cdr.detectChanges();
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Fetch single record from API
  // ──────────────────────────────────────────────────────────────
  fetchRecord(recordId: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const payload = {
        TableName: this.dataSaveTableName || this.formCode,
        Action: 'SELECT',
        RecordId: recordId,
        JsonData: null,
        ClientCode: null,
        FormCode: this.formCode,
        UserEmail: localStorage.getItem('userEmail') || '',
        FromDate: this.fromDate,
        ToDate: this.toDate,
      };
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          let record: any = null;
          try {
            if (data?.apiResult?.JsonData) {
              const parsed =
                typeof data.apiResult.JsonData === 'string'
                  ? JSON.parse(data.apiResult.JsonData)
                  : data.apiResult.JsonData;
              record = Array.isArray(parsed) ? parsed[0] : parsed;
            } else if (Array.isArray(data) && data.length) {
              record = data[0];
            }
          } catch (e) {
            console.error('Record parse error:', e);
          }
          resolve(record);
        },
        error: reject,
      });
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Patch form with record data
  // ──────────────────────────────────────────────────────────────
  patchFormValues(data: any) {
    if (!this.form || !data) return;
    const patch = this.buildPatchObject(this.schema, data);
    this.form.patchValue(patch);
  }

  buildPatchObject(section: any, data: any): any {
    const patch: any = {};
    section.fields?.forEach((field: any) => {
      if (field.type === 'section' || field.type === 'repeater') {
        const key = field.name || field.id;
        if (key && data[key] && typeof data[key] === 'object') {
          patch[key] = this.buildPatchObject({ fields: field.fields }, data[key]);
        }
        return;
      }

      // Expand multiselect array → individual boolean controls
      if (field.type === 'multiselect' && field.optionItems?.length) {
        const storedValue = data[field.name];
        const selectedArray: string[] = Array.isArray(storedValue)
          ? storedValue.map(String)
          : typeof storedValue === 'string' && storedValue
          ? storedValue.split(',').map((s: string) => s.trim())
          : [];
        field.optionItems.forEach((opt: any) => {
          const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
          patch[key] = selectedArray.includes(String(opt.value));
        });
        return;
      }

      if (field.name && Object.prototype.hasOwnProperty.call(data, field.name)) {
        patch[field.name] = data[field.name] ?? '';
      }
    });
    section.children?.forEach((child: any) => {
      if (child.id && data[child.id]) {
        patch[child.id] = this.buildPatchObject(child, data[child.id]);
      }
    });
    return patch;
  }

  closeModal() {
    this.showModal = false;
    this.editRecordId = null;
    if (this.schema) this.initForm();
  }

  // ──────────────────────────────────────────────────────────────
  // Collapse multiselect boolean controls → selected-values array
  // e.g. fieldName_val1: true, fieldName_val2: false  →  fieldName: ["val1"]
  // ──────────────────────────────────────────────────────────────
  collectMultiSelectValues(section: any, data: any) {
    section.fields?.forEach((field: any) => {
      if (field.type === 'multiselect' && field.optionItems?.length) {
        const selected: any[] = [];
        field.optionItems.forEach((opt: any) => {
          const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
          if (data[key]) selected.push(opt.value);
          delete data[key];
        });
        data[field.name] = selected;
      } else if ((field.type === 'section' || field.type === 'repeater') && field.fields?.length) {
        const nestedKey = field.name || field.id;
        if (data[nestedKey] && typeof data[nestedKey] === 'object') {
          this.collectMultiSelectValues({ fields: field.fields }, data[nestedKey]);
        }
      }
    });
    section.children?.forEach((child: any) => {
      if (data[child.id] && typeof data[child.id] === 'object') {
        this.collectMultiSelectValues(child, data[child.id]);
      }
    });
  }

  collectFormData(): any {
    const data = JSON.parse(JSON.stringify(this.form.value));
    this.collectMultiSelectValues(this.schema, data);
    return data;
  }

  // ──────────────────────────────────────────────────────────────
  // Get control type map from schema
  // ──────────────────────────────────────────────────────────────
  getControlTypeMap(section: any, map: any = {}): any {
    section.fields?.forEach((field: any) => {
      const key = field.name || field.id;
      if (key) {
        map[key] = field.type;
      }
      // Recursively map nested fields
      if ((field.type === 'section' || field.type === 'repeater') && field.fields?.length) {
        this.getControlTypeMap({ fields: field.fields }, map);
      }
    });
    section.children?.forEach((child: any) => {
      if (child.id) {
        map[child.id] = child.type;
      }
      this.getControlTypeMap(child, map);
    });
    return map;
  }

  // ──────────────────────────────────────────────────────────────
  // Filter form data by control type (exclude containers like section, repeater)
  // ──────────────────────────────────────────────────────────────
  buildInsertJson(formData: any): any[] {
    const controlTypeMap = this.getControlTypeMap(this.schema);
    const excludedTypes = ['section', 'repeater']; // Container types, not saved directly
    
    return Object.keys(formData)
      .filter(key => {
        const controlType = controlTypeMap[key];
        return !excludedTypes.includes(controlType);
      })
      .map(key => ({ key, value: formData[key] }));
  }

  // ──────────────────────────────────────────────────────────────
  // Form submit (insert / update)
  // ──────────────────────────────────────────────────────────────
  submitForm() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toastr.showError('Please fill all required fields.');
      return;
    }

    const formData = this.collectFormData();    const insertJson = this.buildInsertJson(formData);
    const jsonDataString = JSON.stringify(insertJson);

    const action = this.modalMode === 'edit' ? 'UPDATE' : 'INSERT';
    const recordId = this.modalMode === 'edit' ? this.editRecordId : null;

    const payload = {
      TableName: this.dataSaveTableName,
      Action: action,
      RecordId: recordId,
      JsonData: jsonDataString,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      ToDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;

    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data: any) => {
        if (data?.apiResult?.Result?.includes('Success')) {
          this.toastr.showSuccess(
            data.apiResult.ResultMessage || (action === 'INSERT' ? 'Record added.' : 'Record updated.')
          );
          this.closeModal();
          this.loadGridData();
        } else {
          this.toastr.showError(data?.apiResult?.ResultMessage || 'Operation failed.');
        }
      },
      error: (err) => {
        console.error('Submit error:', err);
        this.toastr.showError('Operation failed. Please try again.');
      },
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Delete
  // ──────────────────────────────────────────────────────────────
  confirmDelete(row: any) {
    this.deleteRecordId = row[this.recordIdKey];
    this.showDeleteConfirm = true;
    this.closeMenu();
  }

  deleteRecord() {
    if (!this.deleteRecordId) return;
    const payload = {
      TableName: this.dataSaveTableName,
      Action: 'DELETE',
      RecordId: this.deleteRecordId,
      JsonData: null,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      ToDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data: any) => {
        if (data?.apiResult?.Result?.includes('Success')) {
          this.toastr.showSuccess(data.apiResult.ResultMessage || 'Record deleted.');
          this.showDeleteConfirm = false;
          this.deleteRecordId = null;
          this.loadGridData();
        } else {
          this.toastr.showError(data?.apiResult?.ResultMessage || 'Delete failed.');
        }
      },
      error: (err) => {
        console.error('Delete error:', err);
        this.toastr.showError('Delete failed. Please try again.');
      },
    });
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.deleteRecordId = null;
  }

  // ──────────────────────────────────────────────────────────────
  // Action menu operations
  // ──────────────────────────────────────────────────────────────
  shareRecord(row: any) {
    const text = Object.entries(row)
      .filter(([k]) => !k.startsWith('_'))
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        this.toastr.showSuccess('Record data copied to clipboard.');
      });
    } else {
      this.toastr.showInfo('Clipboard not available in this browser.');
    }
    this.closeMenu();
  }

  emailRecord(row: any) {
    const subject = encodeURIComponent(`${this.formTitle} Record`);
    const body = encodeURIComponent(
      Object.entries(row)
        .filter(([k]) => !k.startsWith('_'))
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n')
    );
    window.open(`mailto:?subject=${subject}&body=${body}`);
    this.closeMenu();
  }

  generateQR(row: any) {
    this.qrRecordData = row;
    this.showQrModal = true;
    this.closeMenu();
  }

  get qrImageUrl(): string {
    if (!this.qrRecordData) return '';
    const text = encodeURIComponent(
      Object.entries(this.qrRecordData)
        .filter(([k]) => !k.startsWith('_'))
        .map(([k, v]) => `${k}:${v}`)
        .join('|')
    );
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${text}`;
  }

  // ──────────────────────────────────────────────────────────────
  // Export helpers
  // ──────────────────────────────────────────────────────────────
  exportCurrentRecords() {
    const data = this.exportType === 'Selected Records' ? this.selectedRows : this.filteredData;
    this.doExportToCSV(data);
  }

  exportToExcel(row?: any) {
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    this.doExportToCSV(data);
    this.closeMenu();
  }

  doExportToCSV(data: any[]) {
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    const cols = this.visibleColumns;
    const rows = [cols.join(',')];
    data.forEach(r => rows.push(cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')));
    this.downloadFile(rows.join('\r\n'), `${this.formTitle || 'export'}.csv`, 'text/csv');
  }

  exportToWord(row?: any) {
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    const cols = this.visibleColumns;
    let html = `<html xmlns:o='urn:schemas-microsoft-com:office:office'><head><meta charset='utf-8'></head><body>`;
    html += `<h2>${this.formTitle}</h2><table border="1" style="border-collapse:collapse;width:100%">`;
    html += `<tr>${cols.map(c => `<th style="background:#111827;color:#fff;padding:6px">${c}</th>`).join('')}</tr>`;
    data.forEach(r => { html += `<tr>${cols.map(c => `<td style="padding:5px">${r[c] ?? ''}</td>`).join('')}</tr>`; });
    html += `</table></body></html>`;
    this.downloadFile(html, `${this.formTitle || 'export'}.doc`, 'application/msword');
    this.closeMenu();
  }

  exportToRTF(row?: any) {
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    const cols = this.visibleColumns;
    let rtf = '{\\rtf1\\ansi\\deff0\n';
    rtf += `{\\b \\fs28 ${this.formTitle}\\par}\n`;
    data.forEach(r => {
      cols.forEach(c => { rtf += `{\\b ${c}:} ${r[c] ?? ''}\\par\n`; });
      rtf += '\\par\n';
    });
    rtf += '}';
    this.downloadFile(rtf, `${this.formTitle || 'export'}.rtf`, 'application/rtf');
    this.closeMenu();
  }

  exportToImage() {
    this.toastr.showInfo('Use browser Print (Ctrl+P) → Save as PDF, then convert to image.');
    this.closeMenu();
  }

  generatePDF() {
    window.print();
    this.closeMenu();
  }

  downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ──────────────────────────────────────────────────────────────
  // Pagination
  // ──────────────────────────────────────────────────────────────
  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  onPageSizeChange() {
    this.currentPage = 1;
  }

  minVal(a: number, b: number): number {
    return Math.min(a, b);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
