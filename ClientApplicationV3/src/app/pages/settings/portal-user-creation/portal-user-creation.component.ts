import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { EnvService } from '../../../services/EnvService';
import { AuthService } from '../../../services/AuthService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { PageTitleService } from '../../../services/PageTitle.service';
import { UtilityHelperService } from '../../../utils/UtilityHelper.service';
import { RoleService } from '../../../services/Role.service';

interface PortalUserRow {
  recordId: string;
  firstName: string;
  lastName: string;
  email: string;
  mobileNumber: string;
  createdBy: string;
  createdDate: string;
  clientCode: string;
  status: string;
  isActive: boolean;
  webLogin: boolean;
}

@Component({
  selector: 'app-portal-user-creation',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule],
  template: `
    <div class="w-full px-2" *ngIf="!showModal">
      <div class="flex justify-between items-center mb-4 mr-4">
        <div class="flex items-center space-x-2 ml-4 mt-3">
          <label for="emailFilter" class="text-gray-700 font-medium">Filter by Email:</label>
          <input
            id="emailFilter"
            type="text"
            [(ngModel)]="emailFilter"
            (ngModelChange)="applyEmailFilter()"
            placeholder="Enter email to filter..."
            class="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm" />
          <button *ngIf="emailFilter" (click)="clearEmailFilter()" class="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition" title="Clear filter">
            Clear
          </button>
        </div>

        <div class="flex items-center gap-2 mt-4">
          <button (click)="loadPortalUsers()" class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full">
            Refresh
          </button>
          <button *ngIf="canInsertPermission" (click)="openPopup('New')" class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full">
            Portal User Creation
          </button>
        </div>
      </div>

      <div class="bg-white shadow-md overflow-hidden rounded-md">
        <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
          <table class="min-w-full bg-white text-start overflow-y-auto text-nowrap">
            <thead class="bg-[#3f4d67] text-white sticky top-0 z-10">
              <tr>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Sr No.</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">First Name</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Last Name</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Email</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Mobile Number</th>
              
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Web Login</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Status</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Created By</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Created Date</th>
                <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngIf="isLoadingList">
                <td colspan="10" class="px-4 py-4 text-center text-slate-500 border-b border-gray-300">Loading portal users...</td>
              </tr>

              <tr *ngFor="let user of filteredPortalUsers; let i = index" class="hover:bg-gray-200 text-nowrap">
                <td class="px-4 py-2 border-b border-gray-300">{{ i + 1 }}</td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.firstName }}</td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.lastName }}</td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.email }}</td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.mobileNumber || '-' }}</td>   
                
                <td class="px-4 py-2 border-b border-gray-300">
                  <span >
                     @if ( user.webLogin) {
                                    <mat-icon class="text-green-600">check_circle</mat-icon>
                                    } @else {
                                    <mat-icon class="text-red-600">cancel</mat-icon>
                                    }
                    <!-- {{ user.webLogin ? 'Enabled' : 'Disabled' }} -->
                  </span>
                </td>
                <td class="px-4 py-2 border-b border-gray-300">
                  <span class="px-2 py-1 rounded text-xs" [ngClass]="user.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'">
                    {{ getStatusLabel(user) }}
                  </span>
                </td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.createdBy || '-' }}</td>
                <td class="px-4 py-2 border-b border-gray-300">{{ user.createdDate ? (user.createdDate | date:'MM/dd/yyyy hh:mm a') : '-' }}</td>
                <td class="px-4 py-2 border-b border-gray-300 nowrap">
                  <div class="flex items-center gap-2">
                    <button *ngIf="canUpdatePermission" type="button" (click)="openPopup('Edit', user)"
                      [attr.aria-label]="'Edit portal user ' + user.email" [title]="'Edit ' + user.email"
                      class="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50">
                      <mat-icon aria-hidden="true">edit</mat-icon>
                    </button>
                    <button *ngIf="canDeletePermission" type="button" (click)="openPopup('Delete', user)"
                      [attr.aria-label]="'Delete portal user ' + user.email" [title]="'Delete ' + user.email"
                      class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                      <mat-icon aria-hidden="true">delete</mat-icon>
                    </button>
                  </div>
                </td>
              </tr>

              <tr *ngIf="!isLoadingList && filteredPortalUsers.length === 0">
                <td colspan="10" class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">
                  <div class="flex flex-col items-center justify-center space-y-2">
                    <mat-icon class="text-gray-400 text-4xl">search_off</mat-icon>
                    <span class="text-lg">No records found matching "{{ emailFilter }}"</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="max-w-6xl mx-auto p-6" *ngIf="showModal">
      <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="bg-white text-black p-4 border-b">
          <div class="flex justify-between items-center">
            <h1 class="text-2xl ml-2 font-semibold">{{ modalTitle }}</h1>
            <button type="button" (click)="closePopup()" class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white">X</button>
          </div>
        </div>

        <form class="p-6 space-y-6 justify-center" [formGroup]="portalUserForm" *ngIf="!isDeleteMode">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto pr-4" style="max-height: calc(100vh - 320px); scrollbar-width: thin;">
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">First Name</label>
              <input type="text" formControlName="FirstName" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Last Name</label>
              <input type="text" formControlName="LastName" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Email</label>
              <input type="email" formControlName="Email" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Mobile Number</label>
              <input type="text" formControlName="MobileNumber" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Password</label>
              <div class="relative">
                <input [type]="showPassword ? 'text' : 'password'" formControlName="Password" [placeholder]="isEditMode ? 'Leave empty to keep existing password' : ''" class="block w-full px-3 py-2 pr-20 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                <div class="absolute inset-y-0 right-2 flex items-center gap-1">
                  <button type="button" (click)="generatePassword()" class="inline-flex items-center text-slate-500 hover:text-indigo-700" aria-label="Generate password" title="Generate password">
                    <mat-icon>key</mat-icon>
                  </button>
                  <button type="button" (click)="showPassword = !showPassword" class="inline-flex items-center text-slate-500 hover:text-slate-700" aria-label="Toggle password visibility">
                    <mat-icon>{{ showPassword ? 'visibility_off' : 'visibility' }}</mat-icon>
                  </button>
                </div>
              </div>
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Confirm Password</label>
              <div class="relative">
                <input [type]="showConfirmPassword ? 'text' : 'password'" formControlName="ConfirmPassword" [placeholder]="isEditMode ? 'Leave empty to keep existing password' : ''" class="block w-full px-3 py-2 pr-20 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                <div class="absolute inset-y-0 right-2 flex items-center gap-1">
                  <button type="button" (click)="generatePassword()" class="inline-flex items-center text-slate-500 hover:text-indigo-700" aria-label="Generate password" title="Generate password">
                    <mat-icon>key</mat-icon>
                  </button>
                  <button type="button" (click)="showConfirmPassword = !showConfirmPassword" class="inline-flex items-center text-slate-500 hover:text-slate-700" aria-label="Toggle confirm password visibility">
                    <mat-icon>{{ showConfirmPassword ? 'visibility_off' : 'visibility' }}</mat-icon>
                  </button>
                </div>
              </div>
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Status</label>
              <select formControlName="IsActive" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm">
                <option [ngValue]="true">Active</option>
                <option [ngValue]="false">Inactive</option>
              </select>
            </div>
            <div>
              <label class="block text-md font-medium text-gray-700 mb-1">Web Login</label>
              <select formControlName="WebLogin" class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm">
                <option [ngValue]="true">Yes</option>
                <option [ngValue]="false">No</option>
              </select>
            </div>
          </div>

          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
            Default Role is fixed as <span class="font-semibold">User</span>. Schema is inherited from logged-in main user.
          </div>

          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
            Passwords are stored as secure hashes. Password emails are sent after saving, except to addresses at livegentechnologies.com.
          </div>

          <div class="flex justify-end space-x-4 mb-4 mr-2">
            <button *ngIf="isCreateMode && canInsertPermission" type="button" (click)="savePortalUser()" [disabled]="isSaving || portalUserForm.invalid" class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full">
              {{ isSaving ? 'Creating...' : 'Create User' }}
            </button>
            <button *ngIf="isEditMode && canUpdatePermission" type="button" (click)="savePortalUser()" [disabled]="isSaving" class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full">
              {{ isSaving ? 'Updating...' : 'Update User' }}
            </button>
          </div>
        </form>

        <div *ngIf="isDeleteMode" class="p-6 space-y-6">
          <p class="text-gray-700 text-lg">
            Are you sure you want to delete <span class="font-semibold">{{ deletingUser?.email }}</span>?
          </p>
          <div class="flex justify-end space-x-4">
            <button type="button" (click)="closePopup()" class="bg-gray-400 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-full">Cancel</button>
            <button *ngIf="canDeletePermission" type="button" (click)="confirmDelete()" class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-full">Delete User</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class PortalUserCreationComponent implements OnInit {
  portalUserForm!: FormGroup;
  isSaving = false;
  isLoadingList = false;
  isEditMode = false;
  showPassword = false;
  showConfirmPassword = false;
  showModal = false;
  isCreateMode = false;
  isDeleteMode = false;
  modalTitle = 'Portal User Creation';
  editingRecordId: string | null = null;
  deletingUser: PortalUserRow | null = null;
  portalUsers: PortalUserRow[] = [];
  filteredPortalUsers: PortalUserRow[] = [];
  emailFilter = '';
  canInsertPermission = false;
  canUpdatePermission = false;
  canDeletePermission = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private envService: EnvService,
    private authService: AuthService,
    private toastr: ToastrNotificationService,
    private pageTitleService: PageTitleService,
    private utilityHelper: UtilityHelperService,
    private roleService: RoleService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Portal User Creation');
    await this.loadPermissions();

    this.portalUserForm = this.fb.group({
      FirstName: ['', [Validators.required]],
      LastName: ['', [Validators.required]],
      Email: ['', [Validators.required, Validators.email]],
      MobileNumber: [''],
      Password: ['', [Validators.required, Validators.minLength(6)]],
      ConfirmPassword: ['', [Validators.required, Validators.minLength(6)]],
      IsActive: [true],
      WebLogin: [true]
    });

    this.loadPortalUsers();
  }

  private async loadPermissions(): Promise<void> {
    try {
      const permissions = await this.roleService.getMyFormPermissions('PORTAL-USER-CREATION-001');
      this.canInsertPermission = permissions.canInsert;
      this.canUpdatePermission = permissions.canUpdate;
      this.canDeletePermission = permissions.canDelete;
    } catch {
      this.canInsertPermission = false;
      this.canUpdatePermission = false;
      this.canDeletePermission = false;
    }
    this.cdr.detectChanges();
  }

  openPopup(mode: 'New' | 'Edit' | 'Delete', user?: PortalUserRow): void {
    if ((mode === 'New' && !this.canInsertPermission)
      || (mode === 'Edit' && !this.canUpdatePermission)
      || (mode === 'Delete' && !this.canDeletePermission)) {
      this.toastr.showError('You do not have permission to perform this action.');
      return;
    }

    this.showModal = true;
    this.isCreateMode = mode === 'New';
    this.isEditMode = mode === 'Edit';
    this.isDeleteMode = mode === 'Delete';
    this.modalTitle = mode === 'New' ? 'Portal User Creation' : mode === 'Edit' ? 'Edit Portal User' : 'Delete Portal User';

    if (mode === 'New') {
      this.resetFormForCreate();
      return;
    }

    if (mode === 'Edit' && user) {
      this.editPortalUser(user);
      return;
    }

    if (mode === 'Delete' && user) {
      this.deletingUser = user;
    }
  }

  closePopup(): void {
    this.showModal = false;
    this.resetForm();
    this.deletingUser = null;
    this.isCreateMode = false;
    this.isEditMode = false;
    this.isDeleteMode = false;
    this.modalTitle = 'Portal User Creation';
    this.cdr.detectChanges();
  }

  generatePassword(): void {
    if (!globalThis.crypto?.getRandomValues) {
      this.toastr.showError('Secure password generation is not available in this browser.');
      return;
    }

    const characterSets = [
      'ABCDEFGHJKLMNPQRSTUVWXYZ',
      'abcdefghijkmnopqrstuvwxyz',
      '23456789',
      '!@#$%^&*()-_=+'
    ];
    const allCharacters = characterSets.join('');
    const secureIndex = (max: number): number => {
      const range = 0x100000000;
      const limit = Math.floor(range / max) * max;
      const randomValue = new Uint32Array(1);
      do {
        globalThis.crypto.getRandomValues(randomValue);
      } while (randomValue[0] >= limit);
      return randomValue[0] % max;
    };

    const characters = characterSets.map(set => set[secureIndex(set.length)]);
    while (characters.length < 16) {
      characters.push(allCharacters[secureIndex(allCharacters.length)]);
    }

    for (let i = characters.length - 1; i > 0; i--) {
      const swapIndex = secureIndex(i + 1);
      [characters[i], characters[swapIndex]] = [characters[swapIndex], characters[i]];
    }

    const password = characters.join('');
    this.portalUserForm.patchValue({
      Password: password,
      ConfirmPassword: password
    });
    this.portalUserForm.get('Password')?.markAsDirty();
    this.portalUserForm.get('ConfirmPassword')?.markAsDirty();
  }

  savePortalUser(): void {
    if ((this.isCreateMode && !this.canInsertPermission) || (this.isEditMode && !this.canUpdatePermission)) {
      this.toastr.showError('You do not have permission to save this portal user.');
      return;
    }

    if (this.portalUserForm.invalid) {
      this.portalUserForm.markAllAsTouched();
      this.toastr.showError('Please fill all required fields', 'Validation Error');
      return;
    }

    this.isSaving = true;

    const password = this.portalUserForm.get('Password')?.value || '';
    const confirmPassword = this.portalUserForm.get('ConfirmPassword')?.value || '';
    if (!this.isEditMode && password !== confirmPassword) {
      this.isSaving = false;
      this.toastr.showError('Password and confirm password must match', 'Validation Error');
      return;
    }

    if (this.isEditMode && (password || confirmPassword) && password !== confirmPassword) {
      this.isSaving = false;
      this.toastr.showError('Password and confirm password must match', 'Validation Error');
      return;
    }

    const rawForm = this.portalUserForm.getRawValue();
    const isActive = this.toBoolean(rawForm?.IsActive);
    const webLogin = this.toBoolean(rawForm?.WebLogin);
    const recipientEmail = String(rawForm?.Email ?? '').trim();
    const recipientName = `${rawForm?.FirstName ?? ''} ${rawForm?.LastName ?? ''}`.trim();

    const payload = {
      ...rawForm,
      IsActive: isActive,
      WebLogin: webLogin,
      Status: isActive ? 'Active' : 'Inactive'
    };

    delete payload.ConfirmPassword;
    if (this.isEditMode && !payload.Password) {
      delete payload.Password;
    }

    if (this.isEditMode && this.editingRecordId) {
      payload.RecordId = this.editingRecordId;
    }

    const request$ = this.isEditMode
      ? this.http.put<any>(`${this.envService.siteUrl}/api/UserRegistration/UpdatePortalUser`, payload, {
          headers: this.authService.getJwtToken()
        })
      : this.http.post<any>(`${this.envService.siteUrl}/api/UserRegistration/CreatePortalUser`, payload, {
          headers: this.authService.getJwtToken()
        });

    request$.subscribe({
      next: async (res: any) => {
        const status = String(res?.apiData?.ResultStatus || res?.apiData?.resultStatus || '').toLowerCase();

        if (status === 'success') {
          if (password && !this.isInternalCompanyEmail(recipientEmail)) {
            await this.sendPortalPasswordEmail(recipientEmail, recipientName, password);
          }
          this.isSaving = false;
          this.toastr.showSuccess(this.isEditMode ? 'Portal user updated successfully' : 'Portal user created successfully', 'Success');
          this.closePopup();
          this.loadPortalUsers();
          return;
        }

        this.isSaving = false;
        this.toastr.showError(res?.apiData?.ResultMessage || res?.apiData?.resultMessage || 'Unable to create portal user', 'Error');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isSaving = false;
        this.toastr.showError(err?.error?.message || err?.error || 'Internal server error while creating portal user', 'Error');
        this.cdr.detectChanges();
      }
    });
  }

  private isInternalCompanyEmail(email: string): boolean {
    return email.trim().toLowerCase().endsWith('livegentechnologies.com');
  }

  private async sendPortalPasswordEmail(recipientEmail: string, recipientName: string, password: string): Promise<void> {
    const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character] ?? character);
    const emailPayload = {
      ToEmail: recipientEmail,
      Subject: 'Your portal account password',
      Body: `<p>Hello ${escapeHtml(recipientName || recipientEmail)},</p>
        <p>Your portal account password is:</p>
        <p><strong>${escapeHtml(password)}</strong></p>
        <p>Please keep this password secure.</p>`,
      FormName: 'Portal User Creation',
      FormCode: 'PORTAL-USER-CREATION-001',
      EmailType: 'Portal User Credentials',
      UserEmail: localStorage.getItem('userEmail') || ''
    };

    try {
      const result: any = await firstValueFrom(this.http.post<any>(
        `${this.envService.siteUrl}/api/Email/CreateEmail`,
        emailPayload,
        { headers: this.authService.getJwtToken() }
      ));
      const message = String(result?.apiData ?? result?.ApiData ?? '').trim();
      if (/success/i.test(message)) {
        this.toastr.showSuccess('Password email queued successfully.', 'Email queued');
      } else {
        console.error('Password email was not queued:', result);
        this.toastr.showError('The portal user was saved, but the password email could not be queued.', 'Email failed');
      }
    } catch (error) {
      console.error('Failed to queue portal password email:', error);
      this.toastr.showError('The portal user was saved, but the password email could not be queued.', 'Email failed');
    }
  }

  loadPortalUsers(): void {
    this.isLoadingList = true;

    this.http.get<any>(`${this.envService.siteUrl}/api/UserRegistration/GetPortalUsers`, {
      headers: this.authService.getJwtToken()
    }).subscribe({
      next: (res: any) => {
        this.isLoadingList = false;
        const payload = this.utilityHelper.toCamelCaseKeys(res);
        const rows = Array.isArray(payload?.apiData) ? payload.apiData : Array.isArray(payload?.apiData?.apiData) ? payload.apiData.apiData : [];
        this.portalUsers = rows.map((row: any) => ({
          recordId: row.recordId,
          firstName: row.firstName || '',
          lastName: row.lastName || '',
          email: row.email || '',
          mobileNumber: row.mobileNumber || '',
          createdBy: row.createdBy || '',
          createdDate: row.createdDate || row.registrationDate || '',
          clientCode: row.clientCode || '',
          status: this.normalizeStatus(row.status),
          isActive: this.resolveIsActive(row),
          webLogin: this.toBoolean(row.webLogin)
        }));
        this.applyEmailFilter();
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingList = false;
        this.toastr.showError('Unable to load portal users', 'Error');
        this.cdr.detectChanges();
      }
    });
  }

  editPortalUser(user: PortalUserRow): void {
    this.isEditMode = true;
    this.editingRecordId = user.recordId;

    this.portalUserForm.patchValue({
      FirstName: user.firstName,
      LastName: user.lastName,
      Email: user.email,
      MobileNumber: user.mobileNumber,
      Password: '',
      ConfirmPassword: '',
      IsActive: user.isActive,
      WebLogin: user.webLogin
    });

    this.portalUserForm.get('Email')?.disable();
    this.portalUserForm.get('Password')?.clearValidators();
    this.portalUserForm.get('Password')?.updateValueAndValidity();
    this.portalUserForm.get('ConfirmPassword')?.clearValidators();
    this.portalUserForm.get('ConfirmPassword')?.updateValueAndValidity();
    this.cdr.detectChanges();
  }

  deletePortalUser(user: PortalUserRow): void {
    if (!this.canDeletePermission) {
      this.toastr.showError('You do not have permission to delete portal users.');
      return;
    }

    if (!user?.recordId) {
      return;
    }

    this.http.delete<any>(`${this.envService.siteUrl}/api/UserRegistration/DeletePortalUser/${user.recordId}`, {
      headers: this.authService.getJwtToken()
    }).subscribe({
      next: (res: any) => {
        const status = String(res?.apiData?.ResultStatus || res?.apiData?.resultStatus || '').toLowerCase();
        if (status === 'success') {
          this.toastr.showSuccess('Portal user deleted successfully', 'Success');
          this.closePopup();
          this.loadPortalUsers();
          return;
        }

        this.toastr.showError(res?.apiData?.ResultMessage || res?.apiData?.resultMessage || 'Unable to delete portal user', 'Error');
        this.cdr.detectChanges();
      },
      error: () => {
        this.toastr.showError('Internal server error while deleting portal user', 'Error');
        this.cdr.detectChanges();
      }
    });
  }

  confirmDelete(): void {
    if (!this.deletingUser) {
      return;
    }

    this.deletePortalUser(this.deletingUser);
  }

  private resetFormForCreate(): void {
    this.resetForm();
    this.portalUserForm.get('Email')?.enable();
    this.portalUserForm.get('Password')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.portalUserForm.get('Password')?.updateValueAndValidity();
    this.portalUserForm.get('ConfirmPassword')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.portalUserForm.get('ConfirmPassword')?.updateValueAndValidity();
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingRecordId = null;
    this.portalUserForm.reset({ IsActive: true, WebLogin: true });
    this.portalUserForm.get('Email')?.enable();
    this.portalUserForm.get('Password')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.portalUserForm.get('Password')?.updateValueAndValidity();
    this.portalUserForm.get('ConfirmPassword')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.portalUserForm.get('ConfirmPassword')?.updateValueAndValidity();
    this.showPassword = false;
    this.showConfirmPassword = false;
    this.cdr.detectChanges();
  }

  applyEmailFilter(): void {
    const term = (this.emailFilter || '').trim().toLowerCase();
    if (!term) {
      this.filteredPortalUsers = [...this.portalUsers];
      this.cdr.detectChanges();
      return;
    }

    this.filteredPortalUsers = this.portalUsers.filter((u) =>
      (u.email || '').toLowerCase().includes(term)
    );
    this.cdr.detectChanges();
  }

  clearEmailFilter(): void {
    this.emailFilter = '';
    this.applyEmailFilter();
  }

  private toBoolean(value: unknown): boolean {
    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'number') {
      return value === 1;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') {
        return true;
      }
      if (normalized === 'false' || normalized === '0') {
        return false;
      }
    }

    return false;
  }

  private normalizeStatus(value: unknown): string {
    const text = String(value ?? '').trim().toLowerCase();
    if (text === 'active') {
      return 'Active';
    }

    if (text === 'inactive') {
      return 'Inactive';
    }

    return '';
  }

  private resolveIsActive(row: any): boolean {
    const status = this.normalizeStatus(row?.status);
    if (status === 'Active') {
      return true;
    }

    if (status === 'Inactive') {
      return false;
    }

    return this.toBoolean(row?.isActive);
  }

  getStatusLabel(user: PortalUserRow): string {
    return user.status || (user.isActive ? 'Active' : 'Inactive');
  }
}
