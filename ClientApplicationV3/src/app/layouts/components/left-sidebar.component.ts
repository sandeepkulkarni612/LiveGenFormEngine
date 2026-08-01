import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { SidebarStateService } from '../../services/SidebarState.service';
import { CompanyInfoComponent } from './company-info.component';
import { SupportSectionComponent } from './support-section.component';
import { ContactInfoComponent } from './contact-info.component';
//import { SocialLinksComponent } from './social-links.component';

// import { inspectionFormSchema } from '../../jsonforms/inispection';
// import { customerFormSchema } from '../../jsonforms/customer';
// import { employeeFormSchema } from '../../jsonforms/employee';
// import { fieldServiceFormSchema } from '../../jsonforms/fieldserviceform1';
// import { productFormSchema } from '../../jsonforms/10LevelChindrens';
// import { supportTicketFormSchema } from '../../jsonforms/supportticket';
import { MatIconModule } from '@angular/material/icon';
import { FormCSSService } from '../../services/FormCSS.service';
//import { customerFormSchema2 } from '../../jsonforms/fieldserviceform2';
import { CommonDataUpdateService } from '../../services/CommonDataUpdate.service';
import { RoleService } from '../../services/Role.service';



interface FormItem {
  recordId: string;
  name: string;
  code: string;
  icon: string;
  iconColor: string;
  json?: any;
  group?: string;

}

interface MenuGroup {
  name: string;
  icon: string;
  isExpanded: boolean;
  items: FormItem[];
}

@Component({
  selector: 'app-left-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatIconModule,
    CompanyInfoComponent,
    // SupportSectionComponent,
    // ContactInfoComponent,
    // SocialLinksComponent
],
  template: `
    <div
      class="bg-gray-900 text-white shadow-lg fixed left-0 top-0 bottom-0 z-40 transition-all duration-300 flex flex-col overflow-hidden"
      [ngClass]="isCollapsed ? 'w-14' : 'w-64'">

      <!-- Top brand area (same height as navbar h-16) -->
       <app-company-info [isCollapsed]="isCollapsed"></app-company-info>

      <!-- Header: Your Forms title -->
      <div class="flex items-center border-b border-gray-700 px-4 py-3 shrink-0">
        <h2 class="text-base font-bold flex items-center gap-2 whitespace-nowrap overflow-hidden">
          <mat-icon class="text-indigo-400" style="font-size:20px;width:20px;height:20px;">description</mat-icon>
          <span *ngIf="!isCollapsed">Your Forms</span>
        </h2>
      </div>

      <!-- Search Forms (hidden when collapsed) -->
      <div *ngIf="!isCollapsed" class="px-3 py-3">
        <input
          type="text"
          placeholder="Search forms..."
          [(ngModel)]="searchQuery"
          (ngModelChange)="filterForms()"
          class="w-full px-3 py-2 bg-gray-800 text-white rounded border border-gray-700 focus:border-blue-500 focus:outline-none text-sm"
        />
      </div>

      <!-- Loading State -->
      <div *ngIf="isLoading" class="px-4 py-8 text-center text-gray-400">
        <mat-icon class="inline-block animate-spin text-gray-400">hourglass_empty</mat-icon>
        <p *ngIf="!isCollapsed" class="text-sm mt-2">Loading forms...</p>
      </div>

      <!-- Error State -->
      <div *ngIf="errorMessage && !isCollapsed" class="mx-3 mt-3 px-3 py-2 bg-red-900 border border-red-700 text-red-200 text-xs rounded">
        <p>{{ errorMessage }}</p>
      </div>

      <!-- Forms List (Grouped) -->
      <nav class="flex-1 overflow-hidden flex flex-col" [ngClass]="isCollapsed ? 'px-1 py-2' : 'px-3 py-4'">
        <div *ngIf="!isLoading && filteredForms.length === 0 && !isCollapsed" class="px-3 py-4 text-gray-400 text-sm">
          No forms found
        </div>

        <div class="overflow-y-auto flex-1 forms-scroll" [ngClass]="isCollapsed ? '' : 'pr-2'">

          <!-- Collapsed: flat icon-only list -->
          <ng-container *ngIf="isCollapsed">
            <div *ngFor="let form of filteredForms">
              <button
                (click)="selectForm(form)"
                type="button"
                [class.bg-blue-600]="selectedFormId === form.recordId"
                [title]="form.name"
                class="w-full flex justify-center items-center py-2 rounded hover:bg-gray-700 transition cursor-pointer">
                <mat-icon [ngClass]="getFormIconColor(form)">{{ form.icon }}</mat-icon>
              </button>
            </div>
          </ng-container>

          <!-- Expanded: grouped sections -->
          <ng-container *ngIf="!isCollapsed">
            <div *ngFor="let group of groupedMenuItems" class="mb-3">

              <!-- Group Header -->
              <button
                (click)="toggleGroup(group)"
                type="button"
                class="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-gray-800 transition cursor-pointer group-header">
                <div class="flex items-center gap-2">
                  <mat-icon style="font-size:15px;width:15px;height:15px;line-height:15px;" class="text-gray-500">{{ group.icon }}</mat-icon>
                  <span class="text-xs font-semibold text-gray-400 uppercase tracking-wider text-start">{{ group.name }}</span>
                  <span class="bg-gray-700 text-gray-400 text-xs rounded-full px-1.5 leading-5">{{ group.items.length }}</span>
                </div>
                <mat-icon
                  style="font-size:16px;width:16px;height:16px;line-height:16px;"
                  class="text-gray-500 transition-transform duration-200"
                  [style.transform]="group.isExpanded ? 'rotate(90deg)' : 'rotate(0deg)'">
                  chevron_right
                </mat-icon>
              </button>

              <!-- Group Items -->
              <div *ngIf="group.isExpanded" class="mt-0.5 space-y-0.5">
                <button
                  *ngFor="let form of group.items"
                  (click)="selectForm(form)"
                  type="button"
                  [class.bg-blue-600]="selectedFormId === form.recordId"
                  class="w-full text-left pl-6 pr-3 py-2 rounded hover:bg-gray-800 transition flex items-center gap-3 text-sm cursor-pointer">
                  <mat-icon class="pointer-events-none shrink-0" [ngClass]="getFormIconColor(form)">{{ form.icon }}</mat-icon>
                  <div class="flex-1 pointer-events-none overflow-hidden">
                    <div class="font-medium truncate">{{ form.name }}</div>
                    <!-- <div class="text-xs text-gray-400 truncate">{{ form.code }}</div> -->
                  </div>
                  <mat-icon *ngIf="selectedFormId === form.recordId" class="text-blue-400 pointer-events-none shrink-0" style="font-size:18px;width:18px;height:18px;line-height:18px;">check</mat-icon>
                </button>
              </div>

            </div>
          </ng-container>

        </div>
      </nav>

      <!-- Recent Forms Section -->
      <!-- <div class="px-6 py-4 border-t border-gray-700 mt-4">
        <h3 class="text-sm font-semibold text-gray-400 mb-3">RECENT</h3>
        <div class="space-y-2">
          <button class="w-full text-left px-3 py-2 rounded hover:bg-gray-800 transition text-sm text-gray-300">
            Customer Registration
          </button>
          <button class="w-full text-left px-3 py-2 rounded hover:bg-gray-800 transition text-sm text-gray-300">
            Employee Registration
          </button>
        </div>
      </div> -->

      <!-- Statistics (hidden when collapsed) -->
      <!-- <div *ngIf="!isCollapsed" class="px-6 py-4 border-t border-gray-700">
        <h3 class="text-sm font-semibold text-gray-400 mb-3">STATISTICS</h3>
        <div class="space-y-2 text-xs">
          <div class="flex justify-between">
            <span class="text-gray-400">Total Forms:</span>
            <span class="font-bold">{{ forms.length-4 }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-400">Last Updated:</span>
            <span class="font-bold">Today</span>
          </div>
        </div>
      </div> -->

      <!-- Company Info Panel -->
      <!-- <app-company-info></app-company-info> -->

      <!-- Quick Links Panel -->
      <!-- <app-quick-links></app-quick-links> -->

      <!-- Support Section Panel -->
      <!-- <app-support-section></app-support-section> -->

      <!-- Contact Info Panel -->
      <!-- <app-contact-info></app-contact-info> -->

      <!-- Logout Button -->
      <div class="px-3 py-3 border-t border-gray-700">
        <!-- Collapsed: icon only -->
        <button
          *ngIf="isCollapsed"
          (click)="logout()"
          title="Logout"
          class="w-full flex justify-center items-center py-2 rounded bg-red-700 hover:bg-red-600 transition text-white cursor-pointer">
          <mat-icon style="font-size:20px;width:20px;height:20px;line-height:20px;">logout</mat-icon>
        </button>
        <!-- Expanded: full button -->
        <button
          *ngIf="!isCollapsed"
          (click)="logout()"
          class="w-full flex items-center gap-3 px-4 py-2 rounded bg-red-700 hover:bg-red-600 transition text-white text-sm font-medium cursor-pointer">
          <mat-icon class="shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">logout</mat-icon>
          <span>Logout</span>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
  `]
})
export class LeftSidebarComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private staticCodeBySidebarCode: Record<string, string> = {
    'DASHBOARD': 'STATIC_DASHBOARD',
    'CLOUD-DRIVE-001': 'STATIC_CLOUD_DRIVE',
    'JOB-BOARD-001': 'STATIC_JOB_BOARD',
    'AI-FORM-BUILDER-001': 'STATIC_FORM_BUILDER',
    'BULK-UPLOAD-001': 'STATIC_BULK_UPLOAD',
    'CREATE-FORM-001': 'STATIC_CREATE_FORM',
    'FORM-SETTING-001': 'STATIC_FORM_SETTING',
    'GRID-SETTING-001': 'STATIC_GRID_SETTING',
    'MOBILE-USER-CREATION-001': 'STATIC_MOBILE_USER_CREATION',
    'PORTAL-USER-CREATION-001': 'STATIC_PORTAL_USER_CREATION',
    'STICKY-NOTES-001': 'STATIC_STICKY_NOTES',
    'BRAINSTORM-IDEAS-001': 'STATIC_BRAINSTORM_IDEAS',
    'LIVE-MEETINGS-001': 'STATIC_LIVE_MEETINGS',
    'WHITEBOARD-001': 'STATIC_WHITEBOARD',
    'APPLICATION-HELP-001': 'STATIC_APP_HELP',
    'KNOWLEDGE-HUB-001': 'STATIC_KNOWLEDGE_HUB',
    'CALENDAR-EVENT-001': 'STATIC_SCHEDULE_MGR',
    'ROLE-MGMT-001': 'STATIC_ROLE_MGMT',
    'USER-ROLE-ASSIGNMENTS-001': 'STATIC_USER_ROLE_ASSIGNMENTS',
    'ASSIGNED-FORMS-001': 'STATIC_ASSIGNED_FORMS',
    'FORM-PERMISSION-001': 'STATIC_ASSIGNED_FORMS'
  };

private defaultForms: FormItem[] = [
  {
    recordId: '101',
    name: 'Dashboard',
    code: 'dashboard',
    icon: 'dashboard',
    iconColor: 'text-sky-400',
    json: {},
    group: 'Navigation'
  },
  {
    recordId: '102',
    name: 'LiveGen Vault',
    code: 'CLOUD-DRIVE-001',
    icon: 'cloud',
    iconColor: 'text-sky-400',
    json: {},
    group: 'Document & Storage'
  },
  {
    recordId: '103',
    name: 'Job Board',
    code: 'JOB-BOARD-001',
    icon: 'work',
    iconColor: 'text-amber-400',
    json: {},
    group: 'Recruitment & Workforce'
  },
  {
    recordId: '104',
    name: 'Bulk Upload',
    code: 'BULK-UPLOAD-001',
    icon: 'upload_file',
    iconColor: 'text-emerald-400',
    json: {},
    group: 'Form Management'
  },
  {
    recordId: '111',
    name: 'Create Form',
    code: 'CREATE-FORM-001',
    icon: 'post_add',
    iconColor: 'text-amber-300',
    json: {},
    group: 'Form Management'
  },
  {
    recordId: '112',
    name: 'Form Setting',
    code: 'FORM-SETTING-001',
    icon: 'settings',
    iconColor: 'text-slate-300',
    json: {},
    group: 'Form Management'
  },
  {
    recordId: '113',
    name: 'Grid Setting',
    code: 'GRID-SETTING-001',
    icon: 'table_chart',
    iconColor: 'text-blue-300',
    json: {},
    group: 'Form Management'
  },
  {
    recordId: '114',
    name: 'Mobile User Creation',
    code: 'MOBILE-USER-CREATION-001',
    icon: 'person_add',
    iconColor: 'text-violet-300',
    json: {},
    group: 'User & Access Management'
  },
  {
    recordId: '115',
    name: 'Portal User Creation',
    code: 'PORTAL-USER-CREATION-001',
    icon: 'language',
    iconColor: 'text-cyan-300',
    json: {},
    group: 'User & Access Management'
  },
  {
    recordId: '105',
    name: 'AI Form Builder',
    code: 'AI-FORM-BUILDER-001',
    icon: 'auto_awesome',
    iconColor: 'text-slate-200',
    json: {},
    group: 'Form Management'
  },
  {
    recordId: '106',
    name: 'Sticky Notes',
    code: 'STICKY-NOTES-001',
    icon: 'sticky_note_2',
    iconColor: 'text-amber-400',
    json: {},
    group: 'Document & Storage'
  },
  {
    recordId: '121',
    name: 'Brainstorming',
    code: 'BRAINSTORM-IDEAS-001',
    icon: 'lightbulb',
    iconColor: 'text-yellow-300',
    json: {},
    group: 'Planning & Scheduling'
  },
  {
    recordId: '120',
    name: 'Live Meetings',
    code: 'LIVE-MEETINGS-001',
    icon: 'video_call',
    iconColor: 'text-sky-300',
    json: {},
    group: 'Planning & Scheduling'
  },
  {
    recordId: '119',
    name: 'Whiteboard',
    code: 'WHITEBOARD-001',
    icon: 'draw',
    iconColor: 'text-cyan-300',
    json: {},
    group: 'Document & Storage'
  },
  {
    recordId: '108',
    name: 'Application Help',
    code: 'APPLICATION-HELP-001',
    icon: 'help_center',
    iconColor: 'text-cyan-300',
    json: {},
    group: 'Help & Knowledge'
  },
  {
    recordId: '109',
    name: 'Knowledge Hub',
    code: 'KNOWLEDGE-HUB-001',
    icon: 'article',
    iconColor: 'text-blue-300',
    json: {},
    group: 'Help & Knowledge'
  },
  {
    recordId: '107',
    name: 'Schedule Manager',
    code: 'CALENDAR-EVENT-001',
    icon: 'event',
    iconColor: 'text-emerald-400',
    json: {},
    group: 'Planning & Scheduling'
  },
  {
    recordId: '110',
    name: 'Role Management',
    code: 'ROLE-MGMT-001',
    icon: 'manage_accounts',
    iconColor: 'text-violet-300',
    json: {},
    group: 'User & Access Management'
  },
  {
    recordId: '117',
    name: 'User Role Assignments',
    code: 'USER-ROLE-ASSIGNMENTS-001',
    icon: 'group',
    iconColor: 'text-orange-200',
    json: {},
    group: 'User & Access Management'
  },
  {
    recordId: '118',
    name: 'Form Permission',
    code: 'FORM-PERMISSION-001',
    icon: 'assignment',
    iconColor: 'text-cyan-300',
    json: {},
    group: 'User & Access Management'
  }
];

  forms: FormItem[] = [];
  filteredForms: FormItem[] = [];
  groupedMenuItems: MenuGroup[] = [];
  searchQuery: string = '';
  selectedFormId: string | null = null;
  isLoading: boolean = false;
  errorMessage: string = '';
  isCollapsed: boolean = false;

  private normalizeCode(value: any): string {
    return String(value ?? '').trim().toUpperCase();
  }

  private parseFormJsonSafely(formJson: any): any {
    if (!formJson) {
      return null;
    }

    try {
      const parsed = typeof formJson === 'string' ? JSON.parse(formJson) : formJson;
      return parsed?.fields ?? parsed ?? null;
    } catch (error) {
      console.warn('Invalid formJson for form. Skipping schema parse.', error);
      return null;
    }
  }

  private normalizeApiFormsData(apiFormsData: any): any[] {
    if (Array.isArray(apiFormsData)) {
      return apiFormsData;
    }

    if (apiFormsData && typeof apiFormsData === 'object') {
      const candidates = [apiFormsData.apiData, apiFormsData.apidata, apiFormsData.data, apiFormsData.items];
      const firstArray = candidates.find((item: any) => Array.isArray(item));
      if (firstArray) {
        return firstArray;
      }
    }

    return [];
  }

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private formcss: FormCSSService,
    private roleService: RoleService,
    private commonDataUpdateService: CommonDataUpdateService,
    private cdr: ChangeDetectorRef,
    private sidebarState: SidebarStateService
  ) {}

  ngOnInit() {
    // Track collapse state
    this.sidebarState.isCollapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.isCollapsed = collapsed;
        this.cdr.markForCheck();
      });

    // Initialize with default forms immediately to show something
    this.forms = [...this.defaultForms];
    this.filteredForms = [...this.defaultForms];    // Load forms from API in the background
    this.loadForms();

    // Refresh sidebar forms when a new form is created dynamically.
    this.commonDataUpdateService.formCreated$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.loadForms();
      });

    // Refresh sidebar forms when a form is deleted or updated.
    this.commonDataUpdateService.formListChanged$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.loadForms();
      });
    
    // Listen to router navigation events to update selected form and clear highlight
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: any) => {
        // Extract form code from URL (e.g., /dashboard/forms/FIELD-SVC-001)
        const urlSegments = event.urlAfterRedirects.split('/').filter((s: string) => s);
        
        // Match forms based on route
        let matchedFormId: string | null = null;
        
        if (urlSegments.includes('dashboard') && urlSegments.length === 1) {
          // Dashboard
          matchedFormId = '101';
        } else if (urlSegments.includes('cloud-drive')) {
          // Cloud Drive
          matchedFormId = '102';
        } else if (urlSegments.includes('job-board')) {
          // Job Board
          matchedFormId = '103';
        } else if (urlSegments.includes('sticky-notes')) {
          // Sticky Notes
          matchedFormId = '106';
        } else if (urlSegments.includes('brainstorm-ideas')) {
          // Brainstorming
          matchedFormId = '121';
        } else if (urlSegments.includes('live-meetings')) {
          // Live Meetings
          matchedFormId = '120';
        } else if (urlSegments.includes('whiteboard')) {
          // Whiteboard
          matchedFormId = '119';
        } else if (urlSegments.includes('application-help')) {
          // Application Help
          matchedFormId = '108';
        // } else if (urlSegments.includes('rich-text-articles')) {
        //   // Knowledge Studio
        //   matchedFormId = '109';
        } else if (urlSegments.includes('knowledge-hub')) {
          // Backward compatibility: old Knowledge Hub route
          matchedFormId = '109';
        } else if (urlSegments.includes('bulk-upload')) {
          // Bulk Upload
          matchedFormId = '104';
        } else if (urlSegments.includes('create-form')) {
          // Create Form
          matchedFormId = '111';
        } else if (urlSegments.includes('form-setting')) {
          // Form Setting
          matchedFormId = '112';
        } else if (urlSegments.includes('grid-setting')) {
          // Grid Setting
          matchedFormId = '113';
        } else if (urlSegments.includes('mobile-user-registration')) {
          // Mobile User Creation
          matchedFormId = '114';
        } else if (urlSegments.includes('portal-user-creation')) {
          // Portal User Creation
          matchedFormId = '115';
        } else if (urlSegments.includes('calendar-event-management')) {
          // Calendar & Event Management
          matchedFormId = '107';
        } else if (urlSegments.includes('role-management')) {
          if (urlSegments.includes('user-role-assignments')) {
            matchedFormId = '117';
          } else if (urlSegments.includes('form-permission') || urlSegments.includes('assigned-forms')) {
            matchedFormId = '118';
          } else {
            // Role Management
            matchedFormId = '110';
          }
        } else if (urlSegments.includes('forms') && urlSegments.length > 1) {
          // Dynamic forms
          const formIdOrCode = urlSegments[urlSegments.length - 1];
          const selectedForm = this.forms.find(form =>
            String(form.recordId) === formIdOrCode ||
            form.code.toLowerCase() === formIdOrCode.toLowerCase()
          );
          if (selectedForm) {
            matchedFormId = selectedForm.recordId;
          }
        } else {
          // For other routes (settings, etc.), clear the selection
          matchedFormId = null;
        }
        
        this.selectedFormId = matchedFormId;
        this.cdr.markForCheck();
      });
  }

  async loadForms() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const apiFormsData = await this.formcss.GetAllFormList();
      const normalizedForms = this.normalizeApiFormsData(apiFormsData);

      console.log('Forms loaded from API:', apiFormsData);
      // Transform API response to FormItem[] if valid data received
      if (normalizedForms.length > 0) {

        this.forms = normalizedForms.map((form: any, index: number) => ({
          name: form.clientFormName || 'Unnamed Form',
          code: form.formCode || 'UNKNOWN',
          icon: form.formIcon || this.getDefaultIcon(form),
          iconColor: form.IconColor || this.getIconColor(form),
          json: this.parseFormJsonSafely(form.formJson),
          recordId: String(form.recordId || form.id || `dynamic-${index + 1}`),
          group: 'Forms'
        }));


      } else {
        // If API returns empty or invalid data, keep using default forms
        console.log('API returned empty data, using default forms');
        this.forms = [...this.defaultForms];
      }
      
      // Prepend default nav items (Dashboard, Cloud Drive, etc.) then API forms
      const defaultCodes = new Set(this.defaultForms.map(form => form.code.toLowerCase()));
      const dynamicOnlyForms = this.forms.filter(form => !defaultCodes.has(form.code.toLowerCase()));
      const mergedForms = [...this.defaultForms, ...dynamicOnlyForms];

      // Apply role-based access so users only see permitted static pages and dynamic forms.
      this.forms = await this.applyRoleAccessFilter(mergedForms);

      this.filterForms();
     
      console.log('Final forms list after loading:', this.forms);
      this.isLoading = false;
      this.cdr.detectChanges();
    } catch (error: any) {
      // Fallback to default forms on error
      console.error('Error loading forms from API:', error);
      this.errorMessage = 'Failed to load forms from API. Using default forms.';
      this.forms = [...this.defaultForms];
      this.filteredForms = [...this.defaultForms];
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  private async applyRoleAccessFilter(allForms: FormItem[]): Promise<FormItem[]> {
    const roleName = (localStorage.getItem('userRoleName') || '').trim().toLowerCase();
    const roleId = (localStorage.getItem('userRoleId') || '').trim();

    // Admin or unassigned role: keep full menu as before.
    if (!roleId || roleName === 'admin') {
      return allForms;
    }

    try {
      const accessRows = await this.roleService.getFormAccess(roleId);
      const allowedCodes = new Set(
        (accessRows || [])
          .map((row: any) => this.normalizeCode(row?.formCode))
          .filter((code: string) => !!code)
      );

      return allForms.filter((form) => {
        const formCode = this.normalizeCode(form.code);

        if (formCode === 'ROLE-MGMT-001') {
          return allowedCodes.has('STATIC_ROLE_MGMT')
            || allowedCodes.has('STATIC_ROLE_DEFINITIONS')
            || allowedCodes.has('STATIC_USER_ROLE_ASSIGNMENTS')
            || allowedCodes.has('STATIC_ASSIGNED_FORMS');
        }

        const staticCode = this.staticCodeBySidebarCode[formCode];
        return staticCode ? allowedCodes.has(this.normalizeCode(staticCode)) : allowedCodes.has(formCode);
      });
    } catch (error) {
      console.error('Failed to apply role-based sidebar filtering:', error);
      this.errorMessage = 'Unable to load role-based access. Showing no forms.';
      return [];
    }
  }

  toggleSidebar() {
    this.sidebarState.toggle();
  }

getIconColor(icon: string): string {
  const colorMap: { [key: string]: string } = {
    // Navigation
    dashboard: 'text-sky-400',

    // Document & Storage
    cloud: 'text-sky-400',
    sticky_note_2: 'text-amber-400',
    lightbulb: 'text-yellow-300',
    video_call: 'text-sky-300',
    draw: 'text-cyan-300',

    // Recruitment
    work: 'text-amber-400',

    // Form Management
    upload_file: 'text-emerald-400',
    post_add: 'text-orange-300',
    auto_awesome: 'text-yellow-200',
    settings: 'text-slate-400',
    table_chart: 'text-blue-300',

    // User & Access
    person_add: 'text-green-400',
    manage_accounts: 'text-violet-300',
    language: 'text-cyan-300',

    // Help & Knowledge
    help_center: 'text-cyan-300',
    article: 'text-blue-300',

    // Planning
    event: 'text-emerald-400',

    // Additional icons (future use)
    person: 'text-violet-300',
    badge: 'text-amber-400',
    inventory_2: 'text-amber-400',
    support_agent: 'text-cyan-300',
    build: 'text-slate-300',
    fact_check: 'text-emerald-400',
    search: 'text-sky-400',
    bar_chart: 'text-blue-300',
    description: 'text-blue-300',
    school: 'text-cyan-300',
  };

  return colorMap[icon] ?? 'text-blue-400';
}

  getFormIconColor(form: FormItem): string {
    return form.iconColor || this.getIconColor(form.icon);
  }

  private getDefaultIcon(form: any): string {
    const code = (form.code || form.formCode || '').toLowerCase();
    const icons: { [key: string]: string } = {
      'cust': 'person',
      'emp': 'badge',
      'prod': 'inventory_2',
      'sup': 'support_agent',
      'field': 'build',
      'quality': 'fact_check',
      'insp': 'search',
      'services': 'settings',
      'report': 'bar_chart'
    };
    
    for (const key in icons) {
      if (code.includes(key)) {
        return icons[key];
      }
    }
    return 'description';
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  filterForms() {
    const query = this.searchQuery.toLowerCase();
    if (!query.trim()) {
      // Show all forms if search is empty
      this.filteredForms = [...this.forms];
    } else {
      this.filteredForms = this.forms.filter(form =>
        form.name.toLowerCase().includes(query) ||
        form.code.toLowerCase().includes(query)
      );
    }
    this.buildGroupedMenuItems();
  }

  private buildGroupedMenuItems() {
    const groupOrder = [
      'Navigation',
      'Form Management',
      'Document & Storage',
      'User & Access Management',
      'Planning & Scheduling',
      'Recruitment & Workforce',
      'Help & Knowledge'
    ];
    const groupIcons: Record<string, string> = {
      'Navigation': 'explore',
      'Form Management': 'description',
      'Document & Storage': 'folder',
      'User & Access Management': 'manage_accounts',
      'Planning & Scheduling': 'event',
      'Recruitment & Workforce': 'work',
      'Help & Knowledge': 'help_center'
    };

    const groupMap = new Map<string, FormItem[]>();
    for (const form of this.filteredForms) {
      const key = form.group || 'Forms';
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key)!.push(form);
    }

    // Preserve expand state across rebuilds
    const prevState = new Map(this.groupedMenuItems.map(g => [g.name, g.isExpanded]));

    const ordered: MenuGroup[] = [];
    for (const name of groupOrder) {
      if (groupMap.has(name)) {
        const groupItems = [...groupMap.get(name)!];
        if (name === 'Form Management') {
          groupItems.sort((a, b) => {
            const orderDiff = this.getFormManagementSortOrder(a.code) - this.getFormManagementSortOrder(b.code);
            if (orderDiff !== 0) return orderDiff;
            return a.name.localeCompare(b.name);
          });
        }

        ordered.push({
          name,
          icon: groupIcons[name] ?? 'folder',
          isExpanded: prevState.has(name) ? prevState.get(name)! : true,
          items: groupItems
        });
        groupMap.delete(name);
      }
    }
    // Any remaining unknown groups
    for (const [name, items] of groupMap) {
      ordered.push({
        name,
        icon: 'folder',
        isExpanded: prevState.has(name) ? prevState.get(name)! : true,
        items
      });
    }
    this.groupedMenuItems = ordered;
  }

  private getFormManagementSortOrder(code: string): number {
    const normalized = this.normalizeCode(code);
    const orderMap: Record<string, number> = {
      'AI-FORM-BUILDER-001': 1,
      'CREATE-FORM-001': 2,     
      'FORM-SETTING-001': 3,
      'GRID-SETTING-001': 4,
      'BULK-UPLOAD-001': 5
    };
    return orderMap[normalized] ?? 999;
  }

  toggleGroup(group: MenuGroup) {
    group.isExpanded = !group.isExpanded;
  }

  selectForm(form: FormItem) {    this.selectedFormId = form.recordId;
    this.cdr.markForCheck();
    // Navigate to form view/edit page with form code (child of dashboard)
    if(form.code === 'dashboard') {
      this.router.navigate(['/dashboard']);
      return;
    }
    else if(form.code === 'CLOUD-DRIVE-001') {
      this.router.navigate(['/dashboard', 'cloud-drive']);
      return;
    }
    else if(form.code === 'JOB-BOARD-001') {
      this.router.navigate(['/dashboard', 'job-board']);
      return;
    }
    else if(form.code === 'STICKY-NOTES-001') {
      this.router.navigate(['/dashboard', 'sticky-notes']);
      return;
    }
    else if(form.code === 'BRAINSTORM-IDEAS-001') {
      this.router.navigate(['/dashboard', 'brainstorm-ideas']);
      return;
    }
    else if(form.code === 'LIVE-MEETINGS-001') {
      this.router.navigate(['/dashboard', 'live-meetings']);
      return;
    }
    else if(form.code === 'WHITEBOARD-001') {
      this.router.navigate(['/dashboard', 'whiteboard']);
      return;
    }
    else if(form.code === 'APPLICATION-HELP-001') {
      this.router.navigate(['/dashboard', 'application-help']);
      return;
    }
    else if(form.code === 'KNOWLEDGE-HUB-001') {
      this.router.navigate(['/dashboard', 'knowledge-hub']);
      return;
    }
    else if(form.code === 'BULK-UPLOAD-001') {
      this.router.navigate(['/dashboard', 'bulk-upload']);
      return;
    }
    else if(form.code === 'CREATE-FORM-001') {
      this.router.navigate(['/dashboard', 'create-form']);
      return;
    }
    else if(form.code === 'FORM-SETTING-001') {
      this.router.navigate(['/dashboard', 'form-setting']);
      return;
    }
    else if(form.code === 'GRID-SETTING-001') {
      this.router.navigate(['/dashboard', 'grid-setting']);
      return;
    }
    else if(form.code === 'MOBILE-USER-CREATION-001') {
      this.router.navigate(['/dashboard', 'mobile-user-registration']);
      return;
    }
    else if(form.code === 'PORTAL-USER-CREATION-001') {
      this.router.navigate(['/dashboard', 'portal-user-creation']);
      return;
    }
    else if(form.code === 'AI-FORM-BUILDER-001') {
      this.router.navigate(['/dashboard', 'ai-form-builder']);
      return;
    }
    else if(form.code === 'CALENDAR-EVENT-001') {
      this.router.navigate(['/dashboard', 'calendar-event-management']);
      return;
    }
    else if(form.code === 'ROLE-MGMT-001') {
      this.router.navigate(['/dashboard', 'role-management']);
      return;
    }
    else if(form.code === 'USER-ROLE-ASSIGNMENTS-001') {
      this.router.navigate(['/dashboard', 'role-management', 'user-role-assignments']);
      return;
    }
    else if(form.code === 'FORM-PERMISSION-001' || form.code === 'ASSIGNED-FORMS-001') {
      this.router.navigate(['/dashboard', 'role-management', 'form-permission']);
      return;
    }
    else{
    this.router.navigate(['/dashboard', 'forms', form.recordId ]);
    }

  }

  logout() {
    localStorage.removeItem('authGuard');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
