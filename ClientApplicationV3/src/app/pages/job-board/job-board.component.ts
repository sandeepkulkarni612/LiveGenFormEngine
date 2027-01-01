import { ChangeDetectorRef, Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { PageTitleService } from '../../services/PageTitle.service';
import { HttpClient } from '@angular/common/http';
import { CdkDragDrop, moveItemInArray, transferArrayItem, DragDropModule } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { FormFieldSettingService } from '../../services/FormFieldSetting.service';
import { MobileUsersService } from '../../services/MobileUsers.service';
import { AddSpaceAfterCapitalPipe } from '../../pipe/add-space-after-capital.pipe';
import QRCode from 'qrcode';

interface Job {
  id: string;
  title: string;
  assignedTo: string;
  status: string;
  priority: string;
  dueDate: string;
  description: string;
}

@Component({
  selector: 'app-job-board',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DragDropModule, MatIconModule, MatTooltipModule],
  template: `
<div class="bg-slate-50 flex gap-3 h-[calc(90vh-25px)] px-3 py-2">
  <div class="w-full flex flex-col gap-3">
    <div class="bg-white rounded-lg px-3 py-2 border border-slate-200 shadow-xs flex items-end gap-3 md:flex-nowrap flex-wrap">
      <div class="flex items-end gap-3 md:flex-nowrap flex-wrap">
        <div>
          <label class="block text-xs text-slate-500 mb-1">User</label>
          <select [(ngModel)]="selectedUserFilter"
            class="border border-slate-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 min-w-44">
            <option value="ALL">All Users</option>
            <option value="UNASSIGNED">Unassigned</option>
            <option *ngFor="let email of uniqueUserEmails" [value]="email">{{ getUserName(email) }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-500 mb-1">Status</label>
          <select [(ngModel)]="selectedUserStatusFilter"
            class="border border-slate-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 min-w-32">
            <option value="ALL">All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-500 mb-1">From Date</label>
          <input type="date" [(ngModel)]="jobFromDate"
            class="border border-slate-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200" />
        </div>
        <div>
          <label class="block text-xs text-slate-500 mb-1">To Date</label>
          <input type="date" [(ngModel)]="jobToDate"
            class="border border-slate-300 rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200" />
        </div>
        <button type="button" (click)="clearDateFilters()"
          class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-3 py-2 rounded border border-slate-300 transition">
          Clear Filters
        </button>
      </div>

      <div class="flex items-center gap-2 md:ml-auto">
        <button type="button" (click)="loadMobileJobsList()"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          Refresh
        </button>
        <button type="button" (click)="applyDatePreset('today')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          Today
        </button>
        <button type="button" (click)="applyDatePreset('thisWeek')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          This Week
        </button>
        <button type="button" (click)="applyDatePreset('currentMonth')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          Current Month
        </button>
        <button type="button" (click)="applyDatePreset('pastMonth')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          Past Month
        </button>
        <button type="button" (click)="applyDatePreset('thisYear')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          This Year
        </button>
        <button type="button" (click)="applyDatePreset('pastYear')"
          class="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-3 py-2 rounded border border-blue-200 transition">
          Past Year
        </button>
      </div>
    </div>

    <div class="bg-slate-50 flex gap-3 h-[calc(90vh-95px)]">
  <!-- Assigned Jobs - 70% width -->
  <div class="w-5/6 h-full overflow-y-auto pr-3 pb-2 scrollbar-visible">
    <div *ngFor="let user of getFilteredUserEmails(); let i = index">
      <!-- User Label -->
      <div class="mb-3 flex items-center justify-between mt-3 mr-2">
        <div class="flex items-center gap-2">
          <label class="font-semibold text-gray-700 text-sm">{{ getUserName(user) }}</label>
          <span class="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
            {{ getUserWiseJobsList(user).length }} jobs
          </span>
          <button type="button" (click)="showUserJobsQr(user)"
            [disabled]="isGeneratingUserQr === user"
            class="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">qr_code_2</mat-icon>
            {{ isGeneratingUserQr === user ? 'Creating...' : 'Show QR' }}
          </button>
        </div>
        <span class="text-xs flex items-center gap-1" [ngClass]="getUserStatus(user) ? 'text-green-600' : 'text-red-600'">
          <span class="w-2 h-2 rounded-full" [ngClass]="getUserStatus(user) ? 'bg-green-600' : 'bg-red-600'"></span>
          {{ getUserStatus(user) ? 'Active' : 'Inactive' }}
        </span>
      </div>
     
      <!-- Drop Zone for Each User -->
      <div cdkDropList [id]="'list_' + i" [cdkDropListData]="getUserWiseJobsList(user)"
        [cdkDropListConnectedTo]="getConnectedDropListsIds()"
        class="bg-white rounded-lg p-3 min-h-[35vh] shadow-sm hover:shadow-md transition-shadow" (cdkDropListDropped)="drop($event, user)">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div *ngFor="let item of getUserWiseJobsList(user)" cdkDrag>
            <div
              class="relative p-3 bg-gradient-to-br from-green-50 to-white rounded-lg border border-green-200 shadow-xs hover:shadow-sm cursor-move transition-all duration-200 hover:border-green-400">
              <!-- Header -->
              <div class="flex justify-between items-start mb-2">
                <h4 class="font-semibold text-gray-700 text-sm">{{ item.FormName }}</h4>
                <div class="flex space-x-1">
                  <button (click)="openJobRecordInDynamicForm(item)" class="text-gray-400 hover:text-blue-500 transition p-1"
                    title="Open Record">
                    <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">info</mat-icon>
                  </button>
                  <button (click)="onUnassign(item)" class="text-gray-400 hover:text-yellow-500 transition p-1"
                    title="Unassign">
                    <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">person_remove</mat-icon>
                  </button>
                  <button (click)="onDelete(item)" class="text-gray-400 hover:text-red-500 transition p-1" title="Delete">
                    <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">delete</mat-icon>
                  </button>
                </div>
              </div>

              <!-- Job Info -->
              <div class="space-y-1">
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Project Name:</span> {{ getJobProjectName(item) || '-' }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Information:</span> {{ item.JobInformation }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Note:</span> {{ item.JobNote }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Start Date:</span> {{ getFormattedJobStart(item) }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Expiry Date:</span> {{ getFormattedJobExpiry(item) }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
     
    </div>
  </div>

  <!-- Unassigned Jobs - 30% width -->
  <div class="w-1/3 h-full flex flex-col">
    <!-- Header -->
    <div class="flex items-center justify-between mb-3 flex-shrink-0">
      <div>
        <h2 class="font-semibold text-gray-700">Unassigned</h2>
        <p class="text-xs text-gray-500">{{ getUnassignedJobs().length }} jobs</p>
      </div>
    </div>

    <!-- Drop Zone -->
    <div cdkDropList id="unassignedList" [cdkDropListData]="getUnassignedJobs()"
      [cdkDropListConnectedTo]="getConnectedDropListsIds()"
      class="bg-white rounded-lg p-3 h-[calc(95vh-120px)] overflow-y-auto shadow-sm scrollbar-visible"
      (cdkDropListDropped)="drop($event, 'Unassigned')">
      <div class="space-y-2">
        <div *ngFor="let item of getUnassignedJobs()" cdkDrag>
          <div
            class="relative p-3 bg-gradient-to-br from-yellow-50 to-white rounded-lg border border-yellow-200 shadow-xs hover:shadow-sm cursor-move transition-all duration-200 hover:border-yellow-400">
            <!-- Header -->
            <div class="flex justify-between items-start mb-2">
              <h4 class="font-semibold text-gray-700 text-sm">{{ item.FormName }}</h4>
              <div class="flex space-x-1">
                <button (click)="openJobRecordInDynamicForm(item)" class="text-gray-400 hover:text-blue-500 transition p-1"
                  title="Open Record">
                  <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">info</mat-icon>
                </button>
                <button (click)="onAssign(item)" class="text-gray-400 hover:text-green-500 transition p-1"
                  title="Assign Job">
                  <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">person_add</mat-icon>
                </button>
                <button (click)="onDelete(item)" class="text-gray-400 hover:text-red-500 transition p-1" title="Delete">
                  <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">delete</mat-icon>
                </button>
              </div>
            </div>

            <!-- Job Info -->
            <div class="space-y-1">
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Project Name:</span> {{ getJobProjectName(item) || '-' }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Information:</span> {{ item.JobInformation }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Note:</span> {{ item.JobNote }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Start Date:</span> {{ getFormattedJobStart(item) }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Expiry:</span> {{ getFormattedJobExpiry(item) }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<div *ngIf="showEditFormPopup" class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
  <div class="w-[96vw] h-[92vh] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
    <div class="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
      <h3 class="text-sm font-semibold text-slate-700">Edit Record</h3>
      <button type="button" (click)="closeEditFormPopup()"
        class="text-slate-500 hover:text-slate-800 text-xs px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 transition">
        Close
      </button>
    </div>
    <div class="flex-1 bg-white">
      <iframe *ngIf="editFormPopupUrl" [src]="editFormPopupUrl" class="w-full h-full border-0"></iframe>
    </div>
  </div>
</div>

<div *ngIf="showUserQrPopup" class="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
  role="dialog" aria-modal="true" aria-labelledby="user-jobs-qr-title" (click)="closeUserQrPopup()">
  <div class="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl" (click)="$event.stopPropagation()">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 id="user-jobs-qr-title" class="text-base font-semibold text-slate-800">Mobile Job List QR</h3>
        <p class="mt-1 text-sm text-slate-600">{{ userQrDisplayName }}</p>
      </div>
      <button type="button" (click)="closeUserQrPopup()"
        class="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Close QR code">
        <mat-icon>close</mat-icon>
      </button>
    </div>

    <div class="mt-5 flex min-h-60 items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
      <div *ngIf="isGeneratingUserQr" class="text-sm text-slate-500">Creating QR code...</div>
      <img *ngIf="userQrImageUrl" [src]="userQrImageUrl" alt="QR code to open this user's assigned jobs"
        class="h-56 w-56" />
      <p *ngIf="userQrError" class="text-center text-sm text-red-600">{{ userQrError }}</p>
    </div>
    <p class="mt-4 text-center text-sm text-slate-600">
      Scan this QR code to open the assigned user's complete job list.
    </p>
  </div>
</div>
  </div>
  `,
  styles: [`
    /* Clean and minimal scrollbar */
    .scrollbar-visible::-webkit-scrollbar {
      width: 6px;
    }
    .scrollbar-visible::-webkit-scrollbar-track {
      background: transparent;
    }
    .scrollbar-visible::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 3px;
    }
    .scrollbar-visible::-webkit-scrollbar-thumb:hover {
      background: #94a3b8;
    }
    
    /* Firefox scrollbar */
    .scrollbar-visible {
      scrollbar-width: thin;
      scrollbar-color: #cbd5e1 transparent;
      overflow-y: auto !important;
    }
    
    /* Subtle shadow effect */
    .shadow-xs {
      box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
    }
  `]
})
export class JobBoardComponent implements OnInit {
  showModel = false;
  form: FormGroup;
  selectFormName: FormGroup;
  tableData: any = [];
  separatedUserWiseJobsList: any[] = [];
  displayedColumns: any[] = [];
  uniqueUserEmails: any[] = [];

  userEmailsList: any[] = [];

  editingRow: any = null;
  currentSelectedValue = '';
  isPopupVisible = false;
  popupMessage = '';
  formsList: any = [];
  getCurrentSelectedClientFormName = '';
  getCurrentSelectedFormCode = '';
  jobFromDate = '';
  jobToDate = '';
  selectedUserFilter = 'ALL';
  selectedUserStatusFilter = 'ALL';
  showEditFormPopup = false;
  editFormPopupUrl: SafeResourceUrl | null = null;
  showUserQrPopup = false;
  isGeneratingUserQr = '';
  userQrImageUrl = '';
  userQrDisplayName = '';
  userQrError = '';

  @Input() selectedComponent: any;
  @Input() loggedInUser: any;
  @Output() labelClicked: EventEmitter<string> = new EventEmitter<string>();

  userForm!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private authService: AuthService,
    private toastrNotificationService: ToastrNotificationService,
    private envService: EnvService,
    private sanitizer: DomSanitizer,
    private formCssService: FormCSSService,
    private commonDataUpdateService: CommonDataUpdateService,
    private formFieldSettingService: FormFieldSettingService,
    private mobileUsersService: MobileUsersService,
    private pageTitleService: PageTitleService,
    private cdr: ChangeDetectorRef
  ) {
    this.form = this.fb.group({});
    this.selectFormName = this.fb.group({
      selectedForm: [''],
    });
  }

  ngOnInit() {
    this.pageTitleService.setTitle('Job Board');
    this.jobFromDate = this.getDefaultFromDate();
    this.jobToDate = this.getTodayDate();
    this.loadMobileJobsList();
  }

  private getDefaultFromDate(): string {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 1);
    return this.formatAsInputDate(date);
  }

  private getTodayDate(): string {
    return this.formatAsInputDate(new Date());
  }

  applyDatePreset(preset: 'today' | 'thisWeek' | 'currentMonth' | 'pastMonth' | 'thisYear' | 'pastYear'): void {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    let fromDate = new Date(now);
    let toDate = new Date(now);

    if (preset === 'today') {
      // Keep defaults as today.
    } else if (preset === 'thisWeek') {
      const mondayOffset = (now.getDay() + 6) % 7;
      fromDate = new Date(now);
      fromDate.setDate(now.getDate() - mondayOffset);
      toDate = new Date(fromDate);
      toDate.setDate(fromDate.getDate() + 6);
    } else if (preset === 'currentMonth') {
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
      toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (preset === 'pastMonth') {
      fromDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      toDate = new Date(now.getFullYear(), now.getMonth(), 0);
    } else if (preset === 'thisYear') {
      fromDate = new Date(now.getFullYear(), 0, 1);
      toDate = new Date(now.getFullYear(), 11, 31);
    } else if (preset === 'pastYear') {
      const previousYear = now.getFullYear() - 1;
      fromDate = new Date(previousYear, 0, 1);
      toDate = new Date(previousYear, 11, 31);
    }

    this.jobFromDate = this.formatAsInputDate(fromDate);
    this.jobToDate = this.formatAsInputDate(toDate);
  }

  private formatAsInputDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  async loadMobileJobsList() {
    try {
      const result: any = await this.mobileUsersService.getAllMobileJobsList();
      const users: any = await this.mobileUsersService.getAllMobileUsersList();
      this.userEmailsList = users.apiData || [];
      this.tableData = result.apiData || [];
      console.log('Mobile Jobs Data:', this.tableData);    this.uniqueUserEmails = users.apiData.map((u: any) => u.Email);    console.log('Unique User Emails:', this.uniqueUserEmails);

      if (this.tableData.length > 0) {
        this.displayedColumns = Object.keys(this.tableData[0]);
      }
    } finally {
      this.cdr.detectChanges();
    }
  }

  getUserName(userEmail: string): string {
    const user = this.userEmailsList.find((u: any) => u.Email === userEmail);
    return user ? user.FirstName + ' ' + user.LastName : 'Unknown User';
  }

  async showUserJobsQr(userEmail: string): Promise<void> {
    const user = this.userEmailsList.find((item: any) =>
      String(item?.Email ?? item?.email ?? '').trim().toLowerCase() === userEmail.trim().toLowerCase()
    );
    const qrSecretKey = String(user?.QrSecrateKey ?? user?.qrSecrateKey ?? '').trim();
    if (!qrSecretKey) {
      this.toastrNotificationService.showError('This mobile user does not have a QR secret key.');
      return;
    }

    this.showUserQrPopup = true;
    this.isGeneratingUserQr = userEmail;
    this.userQrImageUrl = '';
    this.userQrError = '';
    this.userQrDisplayName = this.getUserName(userEmail);
    this.cdr.detectChanges();

    try {
      const mobileFormUrl = new URL('mobile-form', document.baseURI);
      mobileFormUrl.searchParams.set('allJobs', 'true');
      mobileFormUrl.hash = new URLSearchParams({ qrSecrateKey: qrSecretKey }).toString();
      this.userQrImageUrl = await QRCode.toDataURL(mobileFormUrl.toString(), {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 280
      });
    } catch (error) {
      console.error('Could not generate mobile job list QR code:', error);
      this.userQrError = 'Could not create the QR code. Please try again.';
      this.toastrNotificationService.showError(this.userQrError);
    } finally {
      this.isGeneratingUserQr = '';
      this.cdr.detectChanges();
    }
  }

  closeUserQrPopup(): void {
    this.showUserQrPopup = false;
    this.userQrImageUrl = '';
    this.userQrError = '';
  }

  getUserStatus(userEmail: string): boolean {
    const user = this.userEmailsList.find((u: any) => u.Email === userEmail);
    if (user.UserActive) {
      return true;
    }
    else {
      return false;
    }
  }

  getUserWiseJobsList(userEmail: string): any[] {
    return this.tableData.filter((job: any) => job.JobAssignedUser === userEmail && this.isJobWithinDateRange(job) && this.isJobMatchingUserFilter(job));
  }

  getUnassignedJobs(): any[] {
    return this.tableData.filter(
      (job: any) =>
        (
          !job.JobAssignedUser ||
          job.JobAssignedUser === 'Unassigned' ||
          job.JobAssignedUser.trim() === ''
        ) && this.isJobWithinDateRange(job) && this.isJobMatchingUserFilter(job)
    );
  }

  getFilteredUserEmails(): any[] {
    if (this.selectedUserFilter === 'ALL' || this.selectedUserFilter === 'UNASSIGNED') {
      return this.uniqueUserEmails.filter((email: string) => this.isEmailMatchingStatusFilter(email));
    }
    return this.uniqueUserEmails.filter((email: string) => email === this.selectedUserFilter && this.isEmailMatchingStatusFilter(email));
  }

  clearDateFilters(): void {
    this.jobFromDate = this.getDefaultFromDate();
    this.jobToDate = this.getTodayDate();
    this.selectedUserFilter = 'ALL';
    this.selectedUserStatusFilter = 'ALL';
  }

  private isEmailMatchingStatusFilter(userEmail: string): boolean {
    if (this.selectedUserStatusFilter === 'ALL') return true;
    const isActive = this.getUserStatus(userEmail);
    return this.selectedUserStatusFilter === 'ACTIVE' ? isActive : !isActive;
  }

  private isJobMatchingUserFilter(job: any): boolean {
    const assigned = String(job?.JobAssignedUser ?? '').trim();
    const isUnassigned = !assigned || assigned === 'Unassigned';

    if (this.selectedUserFilter === 'ALL') return true;
    if (this.selectedUserFilter === 'UNASSIGNED') return isUnassigned;
    return assigned === this.selectedUserFilter;
  }

  getFormattedJobExpiry(job: any): string {
    const raw = this.getJobDateValue(job, 'end') || this.getJobDateValue(job, 'start');
    if (!raw) return '-';
    const date = this.parseDateValue(raw);
    if (!date) return '-';
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleString('en-US', { month: 'short' });
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  getFormattedJobStart(job: any): string {
    const raw = this.getJobDateValue(job, 'start');
    if (!raw) return '-';
    const date = this.parseDateValue(raw);
    if (!date) return '-';
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleString('en-US', { month: 'short' });
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  getJobProjectName(job: any): string {
    return String(
      job?.ProjectName ??
      job?.projectName ??
      job?.project_name ??
      job?.Project_Name ??
      ''
    ).trim();
  }

  private getJobDateValue(job: any, type: 'start' | 'end'): string {
    if (!job) return '';
    if (type === 'start') {
      return String(job.JobSubmitionStartDate ?? job.JobSubmissionStartDate ?? '').trim();
    }
    return String(job.JobSubmitionEndDate ?? job.JobSubmissionEndDate ?? '').trim();
  }

  private isJobWithinDateRange(job: any): boolean {
    const targetRaw = this.getJobDateValue(job, 'end') || this.getJobDateValue(job, 'start');
    if (!targetRaw) {
      return !this.jobFromDate && !this.jobToDate;
    }

    const target = this.parseDateValue(targetRaw);
    if (!target) {
      // Keep records visible when backend date is malformed.
      return true;
    }
    target.setHours(0, 0, 0, 0);

    if (this.jobFromDate) {
      const from = this.parseDateValue(this.jobFromDate);
      if (!from) return true;
      from.setHours(0, 0, 0, 0);
      if (target < from) return false;
    }

    if (this.jobToDate) {
      const to = this.parseDateValue(this.jobToDate);
      if (!to) return true;
      to.setHours(0, 0, 0, 0);
      if (target > to) return false;
    }

    return true;
  }

  private parseDateValue(raw: string): Date | null {
    const value = String(raw ?? '').trim();
    if (!value) return null;

    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const date = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const slashMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashMatch) {
      const first = Number(slashMatch[1]);
      const second = Number(slashMatch[2]);
      const year = Number(slashMatch[3]);

      // Prefer MM/DD/YYYY; if first token is >12 treat as DD/MM/YYYY.
      const month = first > 12 ? second : first;
      const day = first > 12 ? first : second;
      const date = new Date(year, month - 1, day);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const dashMatch = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
    if (dashMatch) {
      const first = Number(dashMatch[1]);
      const second = Number(dashMatch[2]);
      const year = Number(dashMatch[3]);

      // Prefer DD-MM-YYYY; if first token is <=12 and second >12, swap.
      const day = second > 12 ? second : first;
      const month = second > 12 ? first : second;
      const date = new Date(year, month - 1, day);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }

  openJobRecordInDynamicForm(job: any): void {
    const formCode = String(job?.FormCode ?? '').trim();
    const recordId = String(job?.RecordIdForTableJoin ?? job?.RecordIdForTableJoinId ?? '').trim();

    if (!formCode || !recordId) {
      this.toastrNotificationService.showWarning('Unable to open this record. Form code or record id is missing.');
      return;
    }

    const url = `/form-grid-popup/${encodeURIComponent(formCode)}?openEdit=${encodeURIComponent(recordId)}`;
    this.editFormPopupUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    this.showEditFormPopup = true;
  }

  closeEditFormPopup(): void {
    this.showEditFormPopup = false;
    this.editFormPopupUrl = null;
  }

  getConnectedDropListsIds(): string[] {
    const userLists = this.uniqueUserEmails.map((_, i) => 'list_' + i);
    userLists.push('unassignedList');
    return userLists;
  }

  drop(event: CdkDragDrop<any[]>, targetUser: string) {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      const movedItem = event.previousContainer.data[event.previousIndex];
      movedItem.JobAssignedUser = targetUser === 'Unassigned' ? null : targetUser;

      this.UpdateMobileJob(movedItem.RecordId, targetUser, movedItem);

      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    console.log('Moved item to', targetUser);
  }

  onUnassign(item: any) {
    item.JobAssignedUser = 'Unassigned';
    this.UpdateMobileJob(item.RecordId, 'Unassigned', item);
    // this.toastrNotificationService.showInfo('Job unassigned successfully.');
  }

  onAssign(item: any) {
    this.toastrNotificationService.showInfo('Drag this job to assign to a user.');
  }

  async onDelete(item: any) {
    this.editingRow = item.RecordId;
    await this.DeleteMobileJob();
  }

  UpdateMobileJob(recordId: string, JobAssignedUser?: string, Job?: any) {
    const payload = { JobAssignedUser, RecordId: recordId };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/MobileUsers/UpdateMobileJobUserOnlyByRecordId`;

    this.http.put<any>(url, payload, { headers }).subscribe(
      (data: any) => {
        if (data.apiData[0].Result.toString().includes('Success')) {

          this.toastrNotificationService.showSuccess(
            data.apiData[0].ResultMessage.toString()
          );
        } else {
          this.toastrNotificationService.showError(
            data.apiData[0].ResultMessage.toString()
          );
        }
      },
      (error) => console.error('HTTP Error:', error)
    );
  }

  DeleteMobileJob() {
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/MobileUsers/DeleteMobileJobByRecordId/${this.editingRow}`;
    this.http.delete<any>(url, { headers }).subscribe(
      (data: any) => {
        if (data.apiData[0].Result.toString().includes('Success')) {
          this.toastrNotificationService.showSuccess(
            data.apiData[0].ResultMessage.toString()
          );
          this.loadMobileJobsList();
        } else {
          this.toastrNotificationService.showError(
            data.apiData[0].ResultMessage.toString()
          );
        }
      },
      (error) => console.error('HTTP Error:', error)
    );
  }
}
