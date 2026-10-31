import { ChangeDetectorRef, Component, OnInit, Input, Output, EventEmitter, ViewChild, ElementRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageTitleService } from '../../services/PageTitle.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { saveAs } from 'file-saver';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { FormFieldSettingService } from '../../services/FormFieldSetting.service';
import { SessionStateService } from '../../services/SessionState.service';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ConfirmPageExitPopupComponent } from '../../components/confirm-page-exit-popup.component';

interface UploadResult {
  fileName: string;
  status: 'success' | 'error' | 'pending';
  message: string;
  rowsProcessed?: number;
}

@Component({
  selector: 'app-bulk-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressBarModule, ConfirmPageExitPopupComponent],
  providers: [DatePipe],
  template: `
 <div class="w-full mx-auto bg-white shadow-xl rounded-2xl p-6 space-y-6 border border-gray-200">
    <!-- Title -->
    <!-- <h2 class="text-2xl font-bold text-gray-800 border-b pb-2"> Bulk Upload</h2> -->

    <!-- Row: Question and Textbox -->
    <!-- <div class="flex items-center space-x-4">
    <label for="recordCount" class="flex-1 font-medium text-gray-700 text-nowrap">
      How many records:
    </label>
    <input type="number" min="0"
           id="recordCount"
           [(ngModel)]="recordCount"
           placeholder="Enter number of records"
           class="flex-2 w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm" />
  </div> -->

    <div class="flex flex-wrap items-center gap-4 w-full">

        <!-- Dropdown -->
        <div class="flex justify-start space-x-2">
            <div class="w-24 mt-4 text-start">
                <label class="block text-gray-700 text-nowrap">Select Form</label>
            </div>

            <div class="w-60 py-2">
                <select [(ngModel)]="selectedForm" [disabled]="isFormSelected"
                    class="w-full px-2 py-1 border border-gray-300 text-black rounded-md focus:outline-none"
                    (change)="onSelectChange($event)">
                    <option *ngFor="let item of availableForms" [value]="item.formCode">{{
                        item.clientFormName }}
                    </option>
                </select>
            </div>

        </div>

        <!-- Download Template Button -->
        <div>
            <button (click)="downloadTemplate()" [disabled]="isUploading"
                class="bg-green-500 hover:bg-green-700 text-white font-bold py-1 px-3 rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
                Download Template
            </button>
        </div>

        <!-- File Upload -->
        <div class="w-60">
            <input type="file" #fileInput (change)="onFileChange($event)" accept=".xlsx,.xls" [disabled]="isUploading"
            class=" w-full text-sm text-gray-700  border border-gray-300 rounded-lg shadow-sm px-2 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed" />
        </div>


        <!-- Upload & Cancel Buttons -->
        <div class="flex space-x-2">
            <!-- Upload -->
            <button (click)="startUpload()" [disabled]="isUploading"
                class="bg-green-500 hover:bg-green-700 text-white font-bold py-1 px-3 rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
                <span *ngIf="!isUploading">Upload</span>
                <span *ngIf="isUploading">Uploading...</span>
            </button>

            <!-- Cancel -->
            <button (click)="cancelUploadUndo('Cancel')"
                class="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-3 rounded-md">
                <!-- <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                    class="w-5 h-5">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg> -->
                <span>Cancel</span>
            </button>

            <!-- Reset -->
            <button (click)="allReset()"
                class="bg-gray-500 hover:bg-gray-700 text-white font-bold py-1 px-3 rounded-md">
                <!-- <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                    class="w-5 h-5">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9M20 20v-5h-.581m-15.357-2a8.001 8.001 0 0115.356 2" />
                </svg> -->
                <span>Reset</span>
            </button>

            <!-- Undo Upload -->
            <button (click)="cancelUploadUndo('Undo')"
                class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-1 px-3 rounded-md">
                <!-- <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                    class="w-5 h-5">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5v2m0-2v2m6 0h2m-2 0h2" />
                </svg> -->
                <span>Undo Upload</span>
            </button>
        </div>


    </div>

    <!-- Progress Bar -->

    <div class="flex-1">
        <!-- Single row: progress (left) | message + timer (centre) | maxRecords (right) -->
        <div class="relative flex items-center justify-between mb-1 px-1">
            <label class="text-sm font-medium text-gray-700">{{ progress }}</label>

            <!-- Progress message and timer badge side-by-side, pinned to the centre -->
            <div class="absolute left-1/2 -translate-x-1/2 flex items-center gap-2">
                <span *ngIf="progressMessage" class="text-sm font-medium text-gray-700 text-nowrap">{{ progressMessage }}</span>
                <span *ngIf="isUploading || uploadDuration !== '00:00'" class="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold px-3 py-1 rounded-full text-nowrap">
                    <svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                    {{ isUploading ? 'Elapsed: ' : 'Total time: ' }}{{ uploadDuration }}
                </span>
            </div>

            <label class="text-sm font-medium text-gray-700">{{ maxRecords }}</label>
        </div>

        <div class="relative w-full mt-2">

            <div class="absolute inset-0 bg-white/20 backdrop-blur-md rounded-full shadow-lg"></div>

            <mat-progress-bar mode="determinate" class="h-4 rounded-full overflow-hidden"
                [value]="maxRecords > 0 ? (progress / maxRecords * 100) : 0">
            </mat-progress-bar>

        </div>


    </div>


    <!-- Show JSON -->
    <!-- <div class="flex-1">
        <h3 class="text-sm font-semibold text-gray-700 mb-2">Form Field List (JSON)</h3>
        <pre
            class="w-full bg-gray-100 border border-gray-300 rounded-lg p-3 text-xs text-gray-800 overflow-x-auto overflow-y-auto whitespace-pre-wrap max-h-64">
        {{ formFieldList | json }}
    </pre>
    </div> -->




</div>

<!-- Upload Results -->
<!-- <div *ngIf="uploadRecords.length > 0" class="w-5/6 mx-auto bg-white shadow-xl rounded-2xl p-6 mt-8 border border-gray-200">
  <h3 class="text-lg font-bold text-gray-800 mb-4 border-b pb-2"> Upload Results</h3>
  <div class="overflow-y-auto max-h-72 rounded-md border">
    <table class="w-full table-auto">
      <thead class="sticky top-0 bg-gray-100">
        <tr>
          <th class="border px-4 py-2 text-left">Record Index</th>
          <th class="border px-4 py-2 text-left">Result</th>
          <th class="border px-4 py-2 text-left">GUID</th>
          <th class="border px-4 py-2 text-left">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let record of uploadRecords" class="hover:bg-gray-50 transition">
          <td class="border px-4 py-2">{{ record.index }}</td>
          <td class="border px-4 py-2">{{ record.result }}</td>
          <td class="border px-4 py-2 font-mono text-blue-600">{{ record.guid }}</td>
          <td class="border px-4 py-2 space-x-2">
            <button (click)="copyToClipboard(record.guid)"
                    class="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded-md shadow-md text-sm transform hover:scale-105 transition">
               Copy
            </button>
            <button (click)="deleteRecord(record.guid)"
                    class="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-md shadow-md text-sm transform hover:scale-105 transition">
               Delete
            </button>
            <button (click)="viewRecordDetails(record.guid)"
                    class="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded-md shadow-md text-sm transform hover:scale-105 transition">
               View
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div> -->

<!-- Deleted Records -->
<!-- <div *ngIf="deleteRecords.length > 0" class="w-5/6 mx-auto bg-white shadow-xl rounded-2xl p-6 mt-8 border border-gray-200">
  <h3 class="text-lg font-bold text-gray-800 mb-4 border-b pb-2"> Deleted Records</h3>
  <div class="overflow-y-auto max-h-72 rounded-md border">
    <table class="w-full table-auto">
      <thead class="sticky top-0 bg-gray-100">
        <tr>
          <th class="border px-4 py-2 text-left">Record Index</th>
          <th class="border px-4 py-2 text-left">Result</th>
          <th class="border px-4 py-2 text-left">GUID</th>
          <th class="border px-4 py-2 text-left">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let record of deleteRecords" class="hover:bg-gray-50 transition">
          <td class="border px-4 py-2">{{ record.index }}</td>
          <td class="border px-4 py-2">{{ record.result }}</td>
          <td class="border px-4 py-2 font-mono text-red-600">{{ record.guid }}</td>
          <td class="border px-4 py-2 space-x-2">
            <button (click)="undoDelete(record.guid)"
                    class="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded-md shadow-md text-sm transform hover:scale-105 transition">
               Undo Delete
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div> -->

<!-- Excel Preview -->
<div *ngIf="tableData.length > 0" class="w-full mx-auto bg-white shadow-xl rounded-2xl p-6 mt-4">
    <h3 class="text-lg font-bold text-gray-800 mb-4 border-b pb-2"> Excel Preview</h3>

    <div class="overflow-y-auto  h-[calc(70vh-125px)] rounded-md border">
        <table class="min-w-full border-collapse">
            <thead class="sticky top-0 bg-gray-100">
                <tr>
                    <th class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        Sr No.
                    </th>
                    <th *ngFor="let header of tableHeaders"
                        class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        {{ header}}
                    </th>
                    <th class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        Result</th>
                    <th class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        ResultMessage
                    </th>
                    <th class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        ResultGuid</th>
                    <th class="px-4 py-2 border border-gray-300 text-left font-semibold text-gray-700 text-nowrap">
                        Actions</th>
                </tr>
            </thead>
            <tbody>
                <tr *ngFor="let row of tableData; let i = index" class="hover:bg-gray-50 transition" [id]="'row-' + i"
                    [ngClass]="{'focus-within:ring-2 focus-within:ring-blue-500 bg-blue-200': progress === i + 1}">
                    <td class="px-4 py-2 border border-gray-300 text-nowrap">
                        {{ (i+1) }}
                    </td>
                    <td *ngFor="let header of tableHeaders" class="px-4 py-2 border border-gray-300 text-nowrap">
                        {{ row[header] }}
                    </td>
                    <td class="px-4 py-2 border border-gray-300 font-medium text-nowrap" [ngClass]="{
                        'text-red-600': row.Result === 'Error',
                        'text-green-600': row.Result === 'Success',
                        'text-gray-700': row.Result !== 'Error' && row.Result !== 'Success'
                    }">
                        {{ row.Result }}
                    </td>
                    <td class="px-4 py-2 border border-gray-300 text-gray-600 text-nowrap">
                        {{ row.ResultMessage }}
                    </td>
                    <td class="px-4 py-2 border border-gray-300 font-mono text-gray-700 text-nowrap">
                        {{ row.ResultGuid }}
                    </td>
                    <td class="px-4 py-2 border border-gray-300 space-x-2 text-nowrap">
                        <button (click)="deleteRecord(row.ResultGuid)" *ngIf="row.ResultGuid"
                            class="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-md shadow-md text-sm">
                             Delete
                        </button>
                        <button (click)="viewRecordDetails(row.ResultGuid)" *ngIf="row.ResultGuid"
                            class="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded-md shadow-md text-sm">
                             View
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</div>

<!-- Modal for Viewing Record Details -->
<div class="fixed inset-0 flex items-center justify-center z-50 w-full mx-auto bg-black bg-opacity-50"
    [ngClass]="{'hidden': !showRecordDetailsPopup, 'flex': showRecordDetailsPopup}" *ngIf="showRecordDetailsPopup">
    <div class="bg-white rounded-lg shadow-lg p-6 max-w-lg w-full">
        <h3 class="text-lg font-semibold mb-4">Record Details</h3>

        <!-- Tabs -->
        <div class="border-b mb-4">
            <nav class="flex space-x-4">
                <button (click)="activeTab = 'table'"
                    [ngClass]="activeTab === 'table' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'"
                    class="pb-2 px-3 font-medium focus:outline-none">
                    Table View
                </button>
                <button (click)="activeTab = 'json'"
                    [ngClass]="activeTab === 'json' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'"
                    class="pb-2 px-3 font-medium focus:outline-none">
                    JSON View
                </button>
            </nav>
        </div>

        <!-- Tab Contents -->
        <div>
            <!-- Table Tab -->
            <div *ngIf="activeTab === 'table'" class="overflow-x-auto">
                <div *ngIf="activeTab === 'table'">
                    <table class="w-5/6 border border-gray-300 text-sm">
                        <thead class="bg-gray-100">
                            <tr>
                                <th class="px-4 py-2 border border-gray-300 text-left font-semibold">Key</th>
                                <th class="px-4 py-2 border border-gray-300 text-left font-semibold">Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr *ngFor="let item of RecordDetails.insertData" class="hover:bg-gray-50">
                                <td class="px-4 py-2 border border-gray-300">{{ item.key }}</td>
                                <td class="px-4 py-2 border border-gray-300 text-nowrap">{{ item.value }}</td>
                            </tr>
                        </tbody>
                    </table>

                </div>

            </div>

            <!-- JSON Tab -->
            <div *ngIf="activeTab === 'json'">
                <pre class="bg-gray-100 p-4 rounded-lg max-h-96 overflow-y-auto text-xs">
                            {{ RecordDetails | json }}
                    </pre>
            </div>
        </div>

        <div class="mt-4">
            <button (click)="closeModal()" class="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-md">
                Close
            </button>
        </div>
    </div>
</div>
<app-confirm-page-exit-popup
  *ngIf="showLeaveConfirmationPopup"
  [message]="leaveConfirmationMessage"
  (stay)="resolveLeaveConfirmation(false)"
  (leave)="resolveLeaveConfirmation(true)">
</app-confirm-page-exit-popup>
  `,
  styles: []
})
export class BulkUploadComponent implements OnInit {

  @Input() selectedComponent: any;
  @Output() labelClicked: EventEmitter<string> = new EventEmitter<string>();
  @Input() loggedInUser: any;

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  uploading = false;
  isUploading = false;
  progressPercent = 0;
  result: any = null;

  insertData: any = {};
  uploadRecords: any[] = [];
  availableForms: any[] = [];
  selectedForm: any = null;
  progressMessage: any = '';

  isFormSelected = false;
  showLeaveConfirmationPopup = false;
  leaveConfirmationMessage = '';
  private leaveConfirmationResolver: ((confirmed: boolean) => void) | null = null;
  private sessionRefreshId: any = null;

  // ---- Upload timer ----
  uploadDuration = '00:00';
  private uploadTimerInterval: any = null;
  private uploadStartTime = 0;

  formFieldList: any[] = [];

  recordCount: number | null = null;
  progress = 0;
  maxRecords = 0;
  private intervalId: any = null;

  tableData: any[] = [];
  tableHeaders: any[] = [];
  tableDataBackup: any[] = [];

  /** Set to true whenever addMissingOptionToFormJson modifies the in-memory formJson. A single UpdateForm call is fired after the batch completes. */
  private formJsonDirty = false;

  undoDeleteRecord = false;

  constructor(
    private authService: AuthService,
    private envService: EnvService,
    private http: HttpClient,
    private datePipe: DatePipe,
    private toastrNotificationService: ToastrNotificationService,
    private formCSSService: FormCSSService,
    private formFieldSettingService: FormFieldSettingService,
    private pageTitleService: PageTitleService,
    private sessionState: SessionStateService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.pageTitleService.setTitle('Bulk Upload');
    this.getFormsList();
  }

  canLeavePage(): boolean | Promise<boolean> {
    if (!this.selectedForm) return true;

    const selectedForm = this.availableForms.find((form: any) =>
      String(form?.formCode ?? '') === String(this.selectedForm)
    );
    const formName = String(
      selectedForm?.clientFormName ||
      selectedForm?.formName ||
      this.selectedForm
    ).trim();
    this.leaveConfirmationMessage = `You are leaving the bulk upload for "${formName}". Are you sure you want to leave?`;
    this.showLeaveConfirmationPopup = true;
    return new Promise<boolean>((resolve) => {
      this.leaveConfirmationResolver = resolve;
      this.cdr.detectChanges();
    });
  }

  resolveLeaveConfirmation(confirmed: boolean): void {
    this.showLeaveConfirmationPopup = false;
    const resolve = this.leaveConfirmationResolver;
    this.leaveConfirmationResolver = null;
    resolve?.(confirmed);
  }

  async getFormsList(): Promise<void> {

    try {
      this.availableForms = await this.formCSSService.GetAllFormList() || [];
      if (this.availableForms.length && !this.selectedForm) {
        await this.onSelectChange(this.availableForms[0].formCode);
        this.cdr.detectChanges();

      }
    } catch (err) {
      console.error('Error fetching forms list', err);
      this.availableForms = [];
    }
  }

  async onSelectChange(event: any): Promise<void> {

    // handle both select element event and direct value assignment
    const value = event?.target?.value ?? event;
    this.selectedForm = value;
    try {
      this.formFieldList = await this.formFieldSettingService.GetFormFieldDataSettingsList(this.selectedForm) || [];
    } catch (err) {
      console.error('Error fetching form fields', err);
      this.formFieldList = [];
    }
  }

  async downloadTemplate(): Promise<void> {
    if (!this.selectedForm) {
      this.toastrNotificationService.showError('Please select a form to download the template.', 'Error');
      return;
    }

    if (!this.formFieldList || this.formFieldList.length === 0) {
      await this.onSelectChange(this.selectedForm);
    }

    if (!this.formFieldList || this.formFieldList.length === 0) {
      this.toastrNotificationService.showError('No field definitions found for the selected form.', 'Error');
      return;
    }
    // 'file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'multiselect',
    const controlTypeMap = ['text', 'file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'multiselect', 'email', 'password', 'url', 'tel', 'number', 'textarea', 'date', 'time', 'checkbox', 'select', 'radio', 'datetime', 'toggle'];

    const controlTypes = this.formFieldList
      .filter((item: any) => item.controlType && controlTypeMap.includes(item.controlType.toLowerCase()))
      .map((item: any) => item.controlType);

    const fieldNames = this.formFieldList
      .filter((item: any) => item.controlType && controlTypeMap.includes(item.controlType.toLowerCase()))
      .map((item: any) => item.formFieldUniqueName);

    const values = this.formFieldList
      .filter((item: any) => item.controlType && controlTypeMap.includes(item.controlType.toLowerCase()))
      .map((item: any) => item.value || '');

    const data = [
      controlTypes,
      fieldNames,
      values
    ];

    const XLSX = await import('xlsx');
    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = {
      Sheets: { FormFields: worksheet },
      SheetNames: ['FormFields']
    };

    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob: Blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    const selectedForm = this.availableForms.find((form: any) => form.formCode === this.selectedForm);

    if (selectedForm) {
      saveAs(blob, `${selectedForm.clientFormName || selectedForm.formCode}.xlsx`);
    } else {
      this.toastrNotificationService.showError('Selected form metadata not found.', 'Error');
    }
  }

  startUpload(): void {
    if (!this.tableData || this.tableData.length === 0) {
      this.toastrNotificationService.showError('No data available for upload.', 'Error');
      return;
    }

    if (!this.selectedForm) {
      this.toastrNotificationService.showError('Please select a form before starting the upload.', 'Error');
      return;
    }

    this.isUploading = true;
    this.isFormSelected = true;
    this.progressMessage = 'Starting upload...';
    this.progress = 0;
    this.maxRecords = this.tableData.length;
    this.uploadRecords = [];

    // Start elapsed timer
    this.uploadDuration = '00:00';
    this.uploadStartTime = Date.now();
    this.uploadTimerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.uploadStartTime) / 1000);
      const mm = Math.floor(elapsed / 60).toString().padStart(2, '0');
      const ss = (elapsed % 60).toString().padStart(2, '0');
      this.uploadDuration = `${mm}:${ss}`;
    }, 1000);

    this.startSessionRefresh();
    this.processUploadsAsync();
  }

  private async processUploadsAsync(): Promise<void> {
    const BATCH_SIZE = 5; // 5 concurrent inserts keeps DB connection pool well within limits
    const total = this.maxRecords;

    for (let i = 0; i < total; i += BATCH_SIZE) {
      if (!this.isUploading) break; // stopped by cancel

      const end = Math.min(i + BATCH_SIZE, total);
      await Promise.all(
        Array.from({ length: end - i }, (_, k) => i + k).map(idx =>
          this.uploadRecord(idx).then(() => {
            this.progress++;
            this.progressMessage = `Processing ${this.progress} of ${total}...`;
            this.scrollToRow(this.progress);
          })
        )
      );
    }

    if (!this.isUploading) return; // cancelled - skip completion

    this.stopSessionRefresh();
    clearInterval(this.uploadTimerInterval);
    this.uploadTimerInterval = null;
    this.isUploading = false;
    const successCount = this.uploadRecords.filter(r => r.result !== 'Error').length;
    this.progressMessage = `Upload completed. ${successCount} of ${total} records uploaded successfully.`;
    this.toastrNotificationService.showSuccess(
      `Upload complete! ${successCount} of ${total} records uploaded. Time taken: ${this.uploadDuration}`,
      'Bulk Upload'
    );

    if (this.formJsonDirty) {
      this.saveUpdatedFormJson();
      this.formJsonDirty = false;
    }

    this.maxRecords = 0;
    this.progress = 0;
  }

  scrollToRow(index: number): void {
    try {
      const element = document.getElementById('row-' + index);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (err) {
      // ignore scrolling errors
      console.warn('scrollToRow error', err);
    }
  }

  async cancelUploadUndo(mode: 'Cancel' | 'Undo' | string): Promise<void> {
    this.isUploading = false;
    this.stopSessionRefresh();

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isFormSelected = false;

    // set progress to how many were uploaded
    this.progress = this.uploadRecords.length;

    if (this.uploadRecords.length > 0) {
      // delete uploaded records sequentially to avoid API race conditions
      for (const record of [...this.uploadRecords]) {
        try {
          await this.deleteRecord(record.guid);
        } catch (err) {
          console.error('Error deleting record during cancel/undo', err);
        }
      }
      this.toastrNotificationService.showSuccess('Uploaded records deleted successfully', 'Success');
    }

    // reset state
    this.uploadRecords = [];
    this.recordCount = null;
    this.tableData = [];
    this.tableDataBackup = [];
    this.tableHeaders = [];
    this.formJsonDirty = false;
    //this.progressMessage = '';
    this.maxRecords = 0;
    this.progress = 0;

    if ((mode === 'Cancel' || mode === 'Undo') && this.selectedForm && this.progress !== 0) {
      this.progressMessage = mode === 'Cancel'
        ? 'Upload cancelled. Deleting uploaded records...'
        : 'Deleting uploaded records...';
      this.maxRecords = 0;
      this.progressMessage = 'Uploaded records are being deleted...';
    } else {
      this.progressMessage = '';
      this.maxRecords = 0;
    }

    // RESET FILE INPUT
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
  }

  copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => this.toastrNotificationService.showSuccess('GUID copied to clipboard', 'Success'),
      () => this.toastrNotificationService.showError('Failed to copy GUID', 'Error')
    );
  }

  private async uploadRecord(recordIndex: number): Promise<void> {    // validate recordIndex
    if (!this.tableData || recordIndex < 0 || recordIndex >= this.tableData.length) {
      return;
    }

    const rowData = this.tableData[recordIndex];
    const insertDataJson: any[] = [];

    // Parse formJson once for select/radio option lookup (recursively flatten nested sections)
    let formJsonFields: any[] = [];
    const selectedFormMeta = this.availableForms.find((f: any) => f.formCode === this.selectedForm);
    if (selectedFormMeta?.formJson) {
      try {
        const parsed = typeof selectedFormMeta.formJson === 'string'
          ? JSON.parse(selectedFormMeta.formJson)
          : selectedFormMeta.formJson;
        formJsonFields = this.flattenFormJsonFields(parsed);
      } catch (e) { /* ignore */ }
    }

    // Build insertDataJson synchronously (avoid async forEach)
    for (const key of Object.keys(rowData)) {
      const temp = this.formFieldList.find((v: any) => v.formFieldUniqueName === key);

      if (!temp) {
        // unknown field: skip
        continue;
      }

      if (temp.formFieldUniqueName === 'ID' || temp.formFieldUniqueName === 'RecordId') {
        continue;
      }

      const dataType = (temp.fieldDataType || '').toString().toLowerCase();

      if (dataType === 'datetime' || dataType === 'datetime2') {
        const date = new Date(rowData[key]);
        const convertValue = this.datePipe.transform(date, 'yyyy-MM-dd HH:mm:ss') || '';
        insertDataJson.push({ key: temp.formFieldUniqueName, value: convertValue });
      } else if (dataType === 'date') {
        const date = new Date(rowData[key]);
        const convertValue = this.datePipe.transform(date, 'yyyy-MM-dd') || '';
        insertDataJson.push({ key: temp.formFieldUniqueName, value: convertValue });
      } else if (dataType === 'time') {
        const date = new Date(rowData[key]);
        const convertValue = this.datePipe.transform(date, 'HH:mm:ss') || '';
        insertDataJson.push({ key: temp.formFieldUniqueName, value: convertValue });
      } else if (temp.controlType && temp.controlType.toString().toLowerCase() === 'select') {
        const jsonField = formJsonFields.find((f: any) =>
          (f.name || '').toLowerCase() === (temp.formFieldUniqueName || '').toLowerCase()
        );
        const cellText = String(rowData[key] ?? '');
        const matched = (jsonField?.optionItems as any[] ?? []).find((opt: any) =>
          String(opt?.text ?? opt?.label ?? opt ?? '').toLowerCase() === cellText.toLowerCase()
        );
        if (matched) {
          insertDataJson.push({ key: temp.formFieldUniqueName, value: matched.value ?? matched.text ?? matched });
        } else if (cellText) {
          // Option not found in formJson: add it automatically and persist via UpdateForm
          const newValue = this.addMissingOptionToFormJson(temp.formFieldUniqueName, cellText);
          insertDataJson.push({ key: temp.formFieldUniqueName, value: newValue });
        } else {
          insertDataJson.push({ key: temp.formFieldUniqueName, value: rowData[key] });
        }
      } else if (temp.controlType && temp.controlType.toString().toLowerCase() === 'radio') {
        const jsonField = formJsonFields.find((f: any) =>
          (f.name || '').toLowerCase() === (temp.formFieldUniqueName || '').toLowerCase()
        );
        const cellText = String(rowData[key] ?? '');
        const matched = (jsonField?.optionItems as any[] ?? []).find((opt: any) =>
          String(opt?.text ?? opt?.label ?? opt ?? '').toLowerCase() === cellText.toLowerCase()
        );
        if (matched) {
          insertDataJson.push({ key: temp.formFieldUniqueName, value: matched.value ?? matched.text ?? matched });
        } else if (cellText) {
          // Option not found in formJson: add it automatically and persist via UpdateForm
          const newValue = this.addMissingOptionToFormJson(temp.formFieldUniqueName, cellText);
          insertDataJson.push({ key: temp.formFieldUniqueName, value: newValue });
        } else {
          insertDataJson.push({ key: temp.formFieldUniqueName, value: rowData[key] });
        }
      } else if (temp.controlType && (temp.controlType.toString().toLowerCase() === 'checkbox' || temp.controlType.toString().toLowerCase() === 'toggle')) {
        const cellText = String(rowData[key] ?? '').toLowerCase();
        const boolValue = cellText === 'yes' ? true : cellText === 'no' ? false : rowData[key];
        insertDataJson.push({ key: temp.formFieldUniqueName, value: boolValue });
      } else if (temp.controlType && ['file', 'multiselect', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote'].includes(temp.controlType.toString().toLowerCase())) {
        // GUID pre-fetched from API during grid load - use value already set in tableData
        insertDataJson.push({ key: temp.formFieldUniqueName, value: rowData[key] });
      } else if (temp.formFieldUniqueName && temp.formFieldUniqueName.toLowerCase() === 'createdby') {
        insertDataJson.push({ key: temp.formFieldUniqueName, value: this.loggedInUser });
      } else {
        insertDataJson.push({ key: temp.formFieldUniqueName, value: rowData[key] });
      }
    }

    const selectedForm = this.availableForms.find((form: any) => form.formCode === this.selectedForm);
    if (!selectedForm) {
      console.error('Selected form not found for uploadRecord');
      this.toastrNotificationService.showError('Selected form metadata not found.', 'Error');
      return;
    }

    const jsonDataString = JSON.stringify(insertDataJson);

    const payload = {
      TableName: selectedForm.tableName,
      Action: 'INSERT',
      RecordId: null,
      JsonData: jsonDataString,
      ClientCode: null,
      FormCode: selectedForm.formCode,
      UserEmail: this.loggedInUser,
      FromDate: '1900-01-01',
      ToDate: '2100-01-01'
    };

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;

    try {
      const data = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      try {
        // handle different response shapes safely
        const apiItem = Array.isArray(data) && data.length > 0 ? (data[0].apiData ?? data[0]) : data;
        // If apiItem is an object with Result, ResultMessage, ResultGuid:
        if (apiItem && typeof apiItem === 'object' && ('Result' in apiItem || 'ResultMessage' in apiItem)) {
          const result = apiItem.Result;
          const resultMessage = apiItem.ResultMessage;
          const resultGuid = apiItem.ResultGuid;

          this.tableData[recordIndex]['Result'] = result;
          this.tableData[recordIndex]['ResultMessage'] = resultMessage;
          this.tableData[recordIndex]['ResultGuid'] = resultGuid;

          this.uploadRecords.push({
            index: recordIndex,
            result: resultMessage,
            guid: resultGuid,
            insertData: insertDataJson
          });

          // After successful insert, save multiselect checkbox list selections
          if (result === 'Success' && resultGuid) {
            this.saveMultiselectCheckBoxLists(resultGuid, recordIndex, formJsonFields);
          }
        } else {
          // fallback: push raw response
          this.tableData[recordIndex]['Result'] = 'Unknown';
          this.tableData[recordIndex]['ResultMessage'] = JSON.stringify(apiItem);
          this.tableData[recordIndex]['ResultGuid'] = '';
          this.uploadRecords.push({
            index: recordIndex,
            result: JSON.stringify(apiItem),
            guid: '',
            insertData: insertDataJson
          });
        }
      } catch (err) {
        console.error('Error processing upload response', err);
      }
    } catch (err: any) {
      console.error('HTTP Error uploading record', err);
      this.tableData[recordIndex]['Result'] = 'Error';
      this.tableData[recordIndex]['ResultMessage'] = err?.message ?? 'Upload failed';
    }
  }

  /**
   * If cellText is not found in optionItems for the given field, adds it as a new option
   * to the in-memory availableForms formJson and fires a background POST to UpdateForm.
   * Returns the value to use for the insert (cellText used as both text and value).
   */
  private addMissingOptionToFormJson(fieldName: string, cellText: string): string {
    const selectedFormMeta = this.availableForms.find((f: any) => f.formCode === this.selectedForm);
    if (!selectedFormMeta?.formJson) return cellText;

    try {
      const parsedRoot = typeof selectedFormMeta.formJson === 'string'
        ? JSON.parse(selectedFormMeta.formJson)
        : selectedFormMeta.formJson;

      // flattenFormJsonFields returns object references from the parsed tree
      const allFields = this.flattenFormJsonFields(parsedRoot);
      const targetField = allFields.find((f: any) =>
        (f.name || '').toLowerCase() === fieldName.toLowerCase()
      );

      if (!targetField) return cellText;

      if (!Array.isArray(targetField.optionItems)) {
        targetField.optionItems = [];
      }

      // Check if it was already added by a previous row in this batch
      const alreadyAdded = targetField.optionItems.find((opt: any) =>
        String(opt?.text ?? opt?.label ?? opt ?? '').toLowerCase() === cellText.toLowerCase()
      );
      if (alreadyAdded) {
        return String(alreadyAdded.value ?? alreadyAdded.text ?? cellText);
      }

      // Generate a unique value: if all existing values are numeric, use max+1; otherwise lowercase text
      const existingValues = (targetField.optionItems as any[]).map((opt: any) => opt?.value);
      const allNumeric = existingValues.length > 0 && existingValues.every((v: any) => v !== '' && !isNaN(Number(v)));
      const newValue: string | number = allNumeric
        ? Math.max(...existingValues.map((v: any) => Number(v))) + 1
        : cellText.toLowerCase();

      targetField.optionItems.push({ text: cellText, value: newValue });

      // Update the in-memory availableForms entry so subsequent rows find the new option
      const idx = this.availableForms.findIndex((f: any) => f.formCode === this.selectedForm);
      if (idx !== -1) {
        this.availableForms[idx].formJson = JSON.stringify(parsedRoot);
      }

      // Mark dirty - ONE UpdateForm call will be fired after the whole batch completes
      this.formJsonDirty = true;
      console.log(`In-memory formJson updated: added option "${cellText}" (value: ${newValue}) to field "${fieldName}"`);
      return String(newValue);
    } catch (e) {
      console.error('Error in addMissingOptionToFormJson:', e);
    }

    return cellText;
  }

  /** Fire ONE UpdateForm call with the current in-memory formJson. Called after the upload batch completes when formJsonDirty is true. */
  private saveUpdatedFormJson(): void {
    const selectedFormMeta = this.availableForms.find((f: any) => f.formCode === this.selectedForm);
    if (!selectedFormMeta?.formJson) return;
    const formName = selectedFormMeta.clientFormName || selectedFormMeta.formCode;
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/Database/UpdateForm`;
    const payload = {
      FormCode: this.selectedForm,
      FormName: formName,
      UserEmail: this.loggedInUser,
      FormControlsJson: typeof selectedFormMeta.formJson === 'string'
        ? selectedFormMeta.formJson
        : JSON.stringify(selectedFormMeta.formJson)
    };
    this.http.post<any>(url, payload, { headers }).subscribe({
      next: () => console.log('FormJson persisted with all new options from this batch.'),
      error: (err: any) => console.error('Failed to persist updated formJson:', err)
    });
  }

  /** Recursively flatten all leaf fields from a formJson section (mirrors dynamic-grid getMultiselectFields). */
  private flattenFormJsonFields(section: any): any[] {
    const fields: any[] = [];
    if (!section) return fields;
    (section.fields ?? []).forEach((field: any) => {
      const type = (field?.type || '').toLowerCase();
      if (type === 'section' || type === 'repeater') {
        fields.push(...this.flattenFormJsonFields({ fields: field.fields }));
      } else if (field?.name) {
        fields.push(field);
      }
    });
    (section.children ?? []).forEach((child: any) => {
      fields.push(...this.flattenFormJsonFields(child));
    });
    return fields;
  }

  /** POST multiselect selections to CheckBoxList/InsertCheckBoxList after a record is inserted. */
  async saveMultiselectCheckBoxLists(recordId: string, recordIndex: number, formJsonFields: any[]): Promise<void> {
    const multiselectFields = this.formFieldList.filter((f: any) =>
      f.controlType && f.controlType.toString().toLowerCase() === 'multiselect'
    );
    if (!multiselectFields.length) return;

    // Use backup row (original cell text before GUID overwrite)
    const backupRow = this.tableDataBackup[recordIndex];
    if (!backupRow) return;

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/CheckBoxList/InsertCheckBoxList`;

    for (const field of multiselectFields) {
      const fieldName = field.formFieldUniqueName;
      const cellText = String(backupRow[fieldName] ?? '');
      if (!cellText) continue;

      // Resolve display text -> values using formJson optionItems
      const jsonField = formJsonFields.find((f: any) =>
        (f.name || '').toLowerCase() === fieldName.toLowerCase()
      );
      const optionItems: any[] = jsonField?.optionItems ?? [];

      // Split comma-separated cell text, match each to a value; add missing options to formJson
      const selectedValues = cellText.split(',').map((part: string) => {
        const text = part.trim();
        if (!text) return '';
        const matched = optionItems.find((opt: any) =>
          String(opt?.text ?? opt?.label ?? opt ?? '').toLowerCase() === text.toLowerCase()
        );
        if (matched) {
          return String(matched.value ?? matched.text ?? matched);
        }
        // Option text not in formJson - add it so it is persisted after the batch
        return this.addMissingOptionToFormJson(fieldName, text);
      }).filter((v: string) => v !== '');

      const payload = {
        RecordId: recordId,
        FormCode: this.selectedForm,
        LoginEmail: this.loggedInUser,
        CheckBoxListColumnName: fieldName,
        selectedItemList: selectedValues.join(','),
      };

      try {
        await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      } catch (err) {
        console.error(`Error saving checkbox list for field "${fieldName}":`, err);
      }
    }
  }

  async deleteRecord(recordId: string): Promise<void> {
    const uploadedIndex = this.uploadRecords.findIndex(r => r.guid === recordId);
    const selectedForm = this.availableForms.find((form: any) => form.formCode === this.selectedForm);

    if (!selectedForm) {
      this.toastrNotificationService.showError('Selected form metadata not found.', 'Error');
      return;
    }

    // find in tableData
    const recordIndex = this.tableData.findIndex(r => r.ResultGuid === recordId);

    if (recordIndex === -1) {
      this.toastrNotificationService.showInfo('Record not found or already removed', 'Info');
      return;
    }

    if (this.tableData[recordIndex]['Result'] !== 'Success') {
      this.toastrNotificationService.showInfo('Only successfully uploaded records can be deleted', 'Info');
      return;
    }

    const payload = {
      TableName: selectedForm.tableName,
      Action: 'DELETE',
      RecordId: recordId,
      JsonData: null,
      ClientCode: null,
      FormCode: selectedForm.formCode,
      UserEmail: this.loggedInUser,
      FromDate: '1900-01-01',
      ToDate: '2100-01-01'
    };

    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          try {
            const apiItem = Array.isArray(data) && data.length > 0 ? (data[0].apiData ?? data[0]) : data;
            const message = typeof apiItem === 'string' ? apiItem : (apiItem.Result ?? apiItem);

            if (typeof message === 'string' && message.toLowerCase().includes('success')) {
              const result = apiItem.Result;
              const resultMessage = apiItem.ResultMessage;
              const resultGuid = apiItem.ResultGuid;
              //this.toastrNotificationService.showSuccess(message, 'Success');
              // update tableData and uploadRecords
              if (recordIndex !== -1) {
                this.tableData[recordIndex]['Result'] = 'Deleted';
                this.tableData[recordIndex]['ResultMessage'] = resultMessage;
                this.tableData[recordIndex]['ResultGuid'] = '';
              }
              if (uploadedIndex !== -1) {
                this.uploadRecords.splice(uploadedIndex, 1);
              }
            } else {
              //this.toastrNotificationService.showError(message ?? 'Delete failed', 'Error');
            }
          } catch (err) {
            console.error('Error processing delete response', err);
          }
        },
        error: (err: any) => {
          console.error('HTTP Error deleting record', err);
        }
      });
    } catch (err) {
      console.error('Error invoking deleteRecord', err);
    }
  }

  allReset(): void {
    this.isUploading = false;
    this.stopSessionRefresh();
    this.progressMessage = '';
    this.isFormSelected = false;
    this.progress = 0;
    this.maxRecords = 0;
    this.selectedForm = null;
    this.formFieldList = [];
    this.tableData = [];
    this.tableDataBackup = [];
    this.tableHeaders = [];
    this.uploadRecords = [];
    this.recordCount = null;
    this.formJsonDirty = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
  }

  closeModal(): void {
    this.RecordDetails = false;
    this.showRecordDetailsPopup = false;
  }

  showRecordDetailsPopup = false;
  RecordDetails: any;
  activeTab = 'table';

  viewRecordDetails(recordId: string): void {
    this.RecordDetails = this.uploadRecords.find(record => record.guid === recordId);
    this.showRecordDetailsPopup = true;
  }

  onFileChange(event: any): void {
    if (!this.selectedForm) {
      this.toastrNotificationService.showError('Please select a form before uploading the file.', 'Error');
      return;
    }

    this.tableData = [];
    this.tableHeaders = [];
    this.uploadRecords = [];
    this.isFormSelected = true;
    this.progressMessage = 'Loading file...';

    const target: DataTransfer = <DataTransfer>(event.target);
    if (!target || !target.files || target.files.length !== 1) {
      alert('Please upload a single file only');
      return;
    }

    const reader: FileReader = new FileReader();

    reader.onload = async (e: any) => {
      const binaryStr: ArrayBuffer = e.target.result;
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(binaryStr, { type: 'array' });

      const sheetName: string = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const data: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

      // guard against small/invalid sheets
      if (!data || data.length < 2) {
        this.toastrNotificationService.showError('Invalid or empty template file.', 'Error');
        return;
      }

      // Row index 1 is headers according to your logic
      this.tableHeaders = (data[1] as string[]) || [];

      this.tableData = data.slice(2).map(row => {
        const obj: any = {};
        this.tableHeaders.forEach((h: any, i: number) => {
          const value = row[i];
          const header = (h || '').toString().toLowerCase();

          if (value != null && typeof value === 'number' && (header.includes('date') || header.includes('time'))) {
            const dateObj = this.excelSerialToJsDate(value);
            if (header.includes('datetime') || (header.includes('date') && header.includes('time'))) {
              obj[h] = dateObj.toISOString().replace('T', ' ').slice(0, 19); // YYYY-MM-DD HH:mm:ss
            } else if (header.includes('date')) {
              obj[h] = dateObj.toISOString().split('T')[0]; // YYYY-MM-DD
            } else if (header.includes('time')) {
              obj[h] = dateObj.toTimeString().split(' ')[0]; // HH:mm:ss
            } else {
              obj[h] = value;
            }
          } else {
            obj[h] = value;
          }
        });
        return obj;
      });

      // Deep-copy tableData into backup BEFORE prefetchFileGuids overwrites file/multiselect cells with GUIDs
      this.tableDataBackup = this.tableData.map(row => ({ ...row }));
      this.prefetchFileGuids();
    };

    reader.readAsArrayBuffer(target.files[0]);
  }

  async prefetchFileGuids(): Promise<void> {
    const fileControlTypes = ['file', 'multiselect', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote'];
    const fileFields = this.formFieldList.filter((f: any) =>
      f.controlType && fileControlTypes.includes(f.controlType.toString().toLowerCase())
    );

    if (fileFields.length === 0) {
      this.maxRecords = this.tableData.length;
      this.progressMessage = `Loaded ${this.maxRecords} records. Ready to upload.`;
      return;
    }

    this.progressMessage = 'Fetching unique GUIDs for file fields...';
    const headers = this.authService.getJwtToken();
    const promises: Promise<void>[] = [];

    for (let rowIndex = 0; rowIndex < this.tableData.length; rowIndex++) {
      for (const field of fileFields) {
        const fieldName = field.formFieldUniqueName;
        const url = `${this.envService.siteUrl}/api/FileUpload/GetUniqueGuid/${this.selectedForm}/${fieldName}`;
        const p = new Promise<void>((resolve) => {
          this.http.get<any>(url, { headers }).subscribe({
            next: (data: any) => {
              const guid = data?.guid ?? data?.Guid ?? data?.apiData ?? data;
              this.tableData[rowIndex][fieldName] = typeof guid === 'string' ? guid : String(guid);
              resolve();
            },
            error: () => {
              this.tableData[rowIndex][fieldName] = crypto.randomUUID();
              resolve();
            }
          });
        });
        promises.push(p);
      }
    }

    await Promise.all(promises);
    this.maxRecords = this.tableData.length;
    this.progressMessage = `Loaded ${this.maxRecords} records. Ready to upload.`;
  }

  excelSerialToJsDate(serial: number): Date {
    // Excel's epoch handling (approx)
    const utcDays = Math.floor(serial - 25569);
    const utcValue = utcDays * 86400;
    const fractionalDay = serial - Math.floor(serial);
    const totalSeconds = Math.round(fractionalDay * 86400);
    return new Date((utcValue + totalSeconds) * 1000);
  }

  async loadDropdownDataFromURL(tableName: string, fieldName: string): Promise<any[]> {
    const payload = {
      OptionFieldName: fieldName,
      TableName: tableName,
      FieldName: fieldName,
      RefrenceColumnName: null,
      DataValue: null,
      DataText: null
    };

    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormGeneration/LoadDropDownValues`;
      this.http.post<any[]>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          try {
            resolve(data?.apiData ?? data);
          } catch (err) {
            reject(err);
          }
        },
        error: (err: any) => reject(err)
      });
    });
  }

  // progress = 0;
  //maxRecords = 25;

  //progressPercent = 0;
  truckPosition = 0;
  loadBoxPosition = 0;

  showTruck = true;
  showLoadBox = true;

  updateProgress() {
    this.progressPercent = (this.progress / this.maxRecords) * 100;

    // Move truck along the bar
    this.truckPosition = this.progressPercent;

    // Loading box moves into truck (until 20%)
    this.loadBoxPosition = Math.min(this.progressPercent, 20);

    // When full - unload & hide truck
    if (this.progressPercent >= 100) {
      setTimeout(() => {
        this.showLoadBox = false; // box unloaded
      }, 500);

      setTimeout(() => {
        this.showTruck = false; // truck disappears
      }, 1200);
    }
  }

  /** Pauses the session timer for the duration of the upload. */
  private startSessionRefresh(): void {
    localStorage.setItem('sessionPauseStart', Date.now().toString()); // record when pause began
    this.sessionState.pauseSession(); // freeze the navbar countdown and block auto-logout
  }

  private stopSessionRefresh(): void {
    // Shift loginTime forward by however long the upload was paused,
    // so the session countdown resumes from exactly where it stopped.
    const pauseStart = Number(localStorage.getItem('sessionPauseStart') || 0);
    if (pauseStart > 0) {
      const pausedMs = Date.now() - pauseStart;
      const loginTime = Number(localStorage.getItem('loginTime') || 0);
      if (loginTime > 0) {
        localStorage.setItem('loginTime', (loginTime + pausedMs).toString());
      }
      localStorage.removeItem('sessionPauseStart');
    }
    this.sessionState.resumeSession(); // resume countdown and auto-logout
    if (this.sessionRefreshId) {
      clearInterval(this.sessionRefreshId);
      this.sessionRefreshId = null;
    }
    clearInterval(this.uploadTimerInterval);
    this.uploadTimerInterval = null;
  }
}
