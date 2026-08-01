import { ChangeDetectorRef, Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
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
  <!-- Assigned Jobs - 70% width -->
  <div class="w-5/6 h-full overflow-y-auto pr-3 pb-2 scrollbar-visible">
    <div *ngFor="let user of uniqueUserEmails; let i = index">
      <!-- User Label -->
      <div class="mb-3 flex items-center justify-between mt-3 mr-2">
        <div class="flex items-center gap-2">
          <label class="font-semibold text-gray-700 text-sm">{{ getUserName(user) }}</label>
          <span class="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
            {{ getUserWiseJobsList(user).length }} jobs
          </span>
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
                  <button (click)="onUnassign(item)" class="text-gray-400 hover:text-yellow-500 transition p-1"
                    title="Unassign">
                    <i class="fas fa-user-minus text-xs"></i>
                  </button>
                  <button (click)="onDelete(item)" class="text-gray-400 hover:text-red-500 transition p-1" title="Delete">
                    <i class="fas fa-trash-alt text-xs"></i>
                  </button>
                </div>
              </div>

              <!-- Job Info -->
              <div class="space-y-1">
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Project:</span> {{ item.JobInformation }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Note:</span> {{ item.JobNote }}
                </p>
                <p class="text-xs text-gray-600">
                  <span class="text-gray-500">Expiry:</span> {{ item.JobSubmissionEndDate | date: 'dd-MMM-yyyy' }}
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
      <button class="bg-blue-500 text-white text-xs px-3 py-2 rounded-lg hover:bg-blue-600 transition shadow-sm" (click)="loadMobileJobsList()">
        Refresh
      </button>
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
                <button (click)="onAssign(item)" class="text-gray-400 hover:text-green-500 transition p-1"
                  title="Assign Job">
                  <i class="fas fa-user-plus text-xs"></i>
                </button>
                <button (click)="onDelete(item)" class="text-gray-400 hover:text-red-500 transition p-1" title="Delete">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </div>

            <!-- Job Info -->
            <div class="space-y-1">
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Project:</span> {{ item.JobInformation }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Note:</span> {{ item.JobNote }}
              </p>
              <p class="text-xs text-gray-600">
                <span class="text-gray-500">Expiry:</span> {{ item.JobSubmitionEndDate | date: 'dd-MMM-yyyy' }}
              </p>
            </div>
          </div>
        </div>
      </div>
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
    this.loadMobileJobsList();
  }

  async loadMobileJobsList() {
    try {
      const result: any = await this.mobileUsersService.getAllMobileJobsList();
      const users: any = await this.mobileUsersService.getAllMobileUsersList();
      this.userEmailsList = users.apidata || [];
      this.tableData = result.apidata || [];
      console.log('Mobile Jobs Data:', this.tableData);    this.uniqueUserEmails = users.apidata.map((u: any) => u.Email);    console.log('Unique User Emails:', this.uniqueUserEmails);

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
    return this.tableData.filter((job: any) => job.JobAssignedUser === userEmail);
  }

  getUnassignedJobs(): any[] {
    return this.tableData.filter(
      (job: any) =>
        !job.JobAssignedUser ||
        job.JobAssignedUser === 'Unassigned' ||
        job.JobAssignedUser.trim() === ''
    );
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