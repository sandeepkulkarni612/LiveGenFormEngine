import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { UserProfileStateService } from '../../services/UserProfileState.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-6 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <div class="flex items-center justify-between mb-6">
          <h1 class="text-2xl font-bold text-gray-800">My Profile</h1>
          <button type="button" (click)="goToDashboard()"
            class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white focus:outline-none focus:ring focus:ring-blue-300">
            X
          </button>
        </div>

        <!-- Loading state -->
        <div *ngIf="loading" class="flex items-center justify-center py-12">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span class="ml-3 text-gray-500 text-sm">Loading profile...</span>
        </div>

        <!-- Error state -->
        <div *ngIf="loadError" class="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {{ loadError }}
        </div>

        <form *ngIf="!loading" [formGroup]="profileForm" (ngSubmit)="onSubmit()" class="space-y-5">

          <!-- Avatar / Photo -->
          <div class="flex items-center gap-5 pb-5 border-b border-gray-200">
            <div class="relative group cursor-pointer" (click)="photoInput.click()">
              <img *ngIf="photoPreviewUrl" [src]="photoPreviewUrl" alt="Profile Photo"
                class="w-20 h-20 rounded-full object-cover border-2 border-blue-200 shadow">
              <div *ngIf="!photoPreviewUrl"
                class="w-20 h-20 bg-linear-to-r from-blue-400 to-purple-600 rounded-full flex items-center justify-center text-white text-3xl font-bold select-none">
                {{ (profileForm.get('firstName')?.value?.charAt(0) || 'U').toUpperCase() }}{{ (profileForm.get('lastName')?.value?.charAt(0) || '').toUpperCase() }}
              </div>
              <!-- Camera overlay on hover -->
              <div class="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
              </div>
            </div>
            <!-- Hidden file input -->
            <input #photoInput type="file" accept="image/*" class="hidden" (change)="onPhotoChange($event)">
            <div>
              <p class="text-sm font-medium text-gray-800">{{ profileForm.get('firstName')?.value }} {{ profileForm.get('lastName')?.value }}</p>
              <p class="text-xs text-gray-500 mt-0.5">{{ profileForm.get('email')?.value }}</p>
              <p *ngIf="roleName" class="mt-1">
                <span class="inline-block px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">{{ roleName }}</span>
              </p>
              <p class="text-xs text-blue-500 mt-1 cursor-pointer hover:underline" (click)="photoInput.click()">Change photo</p>
            </div>
          </div>

          <!-- Name Row -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">First Name <span class="text-red-500">*</span></label>
              <input type="text" formControlName="firstName"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                [class.border-red-400]="isInvalid('firstName')">
              <p *ngIf="isInvalid('firstName')" class="mt-1 text-xs text-red-500">First name is required.</p>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Last Name <span class="text-red-500">*</span></label>
              <input type="text" formControlName="lastName"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                [class.border-red-400]="isInvalid('lastName')">
              <p *ngIf="isInvalid('lastName')" class="mt-1 text-xs text-red-500">Last name is required.</p>
            </div>
          </div>

          <!-- Email (read-only) -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input type="email" formControlName="email" readonly
              class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed">
            <p class="mt-1 text-xs text-gray-400">Email cannot be changed.</p>
          </div>

          <!-- Role (read-only) -->
          <div *ngIf="roleName">
            <label class="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <div class="flex items-center gap-2 px-3 py-2 border border-indigo-200 rounded-lg bg-indigo-50">
              <span class="text-sm font-semibold text-indigo-700">{{ roleName }}</span>
            </div>
            <p class="mt-1 text-xs text-gray-400">Role is assigned by the administrator.</p>
          </div>

          <!-- Mobile / Phone Row -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
              <input type="tel" formControlName="mobileNumber"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
              <input type="tel" formControlName="phoneNumber"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
          </div>

          <!-- Gender / DOB Row -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select formControlName="gender"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white">
                <option value="">- Select -</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input type="date" formControlName="dateOfBirth"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
          </div>

          <!-- Addresses -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Current Address</label>
            <textarea formControlName="currentAddress" rows="2"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Permanent Address</label>
            <textarea formControlName="permanentAddress" rows="2"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
          </div>

          <!-- City / State / Country / Zip -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">City</label>
              <input type="text" formControlName="city"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">State</label>
              <input type="text" formControlName="state"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Country</label>
              <input type="text" formControlName="country"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Zip Code</label>
              <input type="text" formControlName="zipCode"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
          </div>

          <!-- AI Configuration -->
          <div class="mt-2 pt-5 border-t border-gray-200">
            <h2 class="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <svg class="w-4 h-4 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H4a2 2 0 01-2-2V5a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2h-1"/>
              </svg>
              AI Configuration
            </h2>
            <p class="text-xs text-gray-500 mb-3">Your personal AI account and token override the server default for all AI features.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">AI Account</label>
                <input type="text" formControlName="aiAccount" placeholder="e.g. your-github-username"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent">
                <p class="mt-1 text-xs text-gray-400">GitHub username or AI service account identifier.</p>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">AI Token / API Key</label>
                <div class="relative">
                  <input [type]="showAiToken ? 'text' : 'password'" formControlName="aiToken"
                    placeholder="Leave blank to keep existing token"
                    class="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent">
                  <button type="button" (click)="showAiToken = !showAiToken"
                    class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <svg *ngIf="!showAiToken" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    </svg>
                    <svg *ngIf="showAiToken" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                    </svg>
                  </button>
                </div>
                <p class="mt-1 text-xs text-gray-400">GitHub PAT with <code class="bg-gray-100 px-1 rounded">models:read</code> scope.</p>
              </div>
            </div>
          </div>

          <!-- Submit -->
          <div class="flex gap-3 pt-2">
            <button type="submit" [disabled]="profileForm.invalid || saving"
              class="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium transition
                     hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2">
              <span *ngIf="saving" class="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span>
              {{ saving ? 'Saving...' : 'Save Changes' }}
            </button>
            <button type="button" (click)="loadProfile()"
              class="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition">
              Reset
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: []
})
export class ProfileComponent implements OnInit {
  profileForm: FormGroup;
  loading = false;
  saving = false;
  showAiToken = false;
  loadError = '';
  photoPreviewUrl: string | null = null;
  roleName = localStorage.getItem('userRoleName') || '';
  private profilePhotoBase64: string | null = null;
  private recordId = '';

  constructor(private fb: FormBuilder, private http: HttpClient, private envService: EnvService, private toastr: ToastrNotificationService, private router: Router, private profileState: UserProfileStateService, private cdr: ChangeDetectorRef) {
    this.profileForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: [{ value: '', disabled: true }],
      mobileNumber: [''],
      phoneNumber: [''],
      gender: [''],
      dateOfBirth: [''],
      currentAddress: [''],
      permanentAddress: [''],
      city: [''],
      state: [''],
      country: [''],
      zipCode: [''],
      aiAccount: [''],
      aiToken: ['']
    });
  }

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    const email = localStorage.getItem('userEmail');
    if (!email) {
      this.loadError = 'No logged-in user found. Please log in again.';
      return;
    }

    this.loading = true;
    this.loadError = '';

    const url = `${this.envService.siteUrl}/api/UserRegistration/GetUserByEmail/${encodeURIComponent(email)}`;
    this.http.get<any>(url, { headers: this.envService.getJwtToken() }).subscribe({
      next: (res) => {
        const user = res?.apiData;
        if (!user) {
          this.loadError = 'Profile data not found.';
          this.loading = false;
          return;
        }

        this.recordId = user.RecordId || '';

        // Load profile photo
        const photo = user.ProfilePhoto || null;
        this.profilePhotoBase64 = photo;
        this.photoPreviewUrl = photo || null;

        // Sync to shared state so navbar updates
        this.profileState.setPhoto(photo);
        this.profileState.setName(`${user.FirstName || ''} ${user.LastName || ''}`.trim());

        // Format date to YYYY-MM-DD for the date input
        const dob = user.DateOfBirth
          ? new Date(user.DateOfBirth).toISOString().split('T')[0]
          : '';

        this.profileForm.patchValue({
          firstName: user.FirstName || '',
          lastName: user.LastName || '',
          email: user.Email || '',
          mobileNumber: user.MobileNumber || '',
          phoneNumber: user.PhoneNumber || '',
          gender: user.Gender || '',
          dateOfBirth: dob,
          currentAddress: user.CurrentAddress || '',
          permanentAddress: user.PermanentAddress || '',
          city: user.City || '',
          state: user.State || '',
          country: user.Country || '',
          zipCode: user.ZipCode || ''
        });

        this.loading = false;
        this.loadAiCredentials();
      },
      error: (err) => {
        this.loadError = 'Failed to load profile. Please try again.';
        this.loading = false;
      }
    });
  }

  loadAiCredentials() {
    const url = `${this.envService.siteUrl}/api/AI/my-credentials`;
    this.http.get<any>(url, { headers: this.envService.getJwtToken() }).subscribe({
      next: (res) => {
        this.profileForm.patchValue({ aiAccount: res?.aiAccount || '', aiToken: '' });
        this.cdr.detectChanges(); // Ensure UI updates immediately after loading AI credentials 
      },
      error: () => { } // AI credentials are optional - fail silently
    });

  }

  isInvalid(control: string): boolean {
    const c = this.profileForm.get(control);
    return !!(c && c.invalid && c.touched);
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  onPhotoChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!file.type.startsWith('image/')) {
      this.toastr.showError('Please select a valid image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toastr.showError('Image must be smaller than 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      this.photoPreviewUrl = base64;
      this.profilePhotoBase64 = base64;
      this.cdr.detectChanges(); // Ensure UI updates immediately after photo change
    };
    reader.readAsDataURL(file);
  }

  onSubmit() {
    if (this.profileForm.invalid) return;

    this.saving = true;
    const v = this.profileForm.getRawValue();

    const profilePayload: Record<string, any> = {
      RecordId: this.recordId,
      Email: v.email,
      FirstName: v.firstName,
      LastName: v.lastName,
      MobileNumber: v.mobileNumber,
      PhoneNumber: v.phoneNumber,
      Gender: v.gender,
      DateOfBirth: v.dateOfBirth || null,
      PermanentAddress: v.permanentAddress,
      CurrentAddress: v.currentAddress,
      City: v.city,
      State: v.state,
      Country: v.country,
      ZipCode: v.zipCode,
      ProfilePhoto: this.profilePhotoBase64 || ''
    };
    const aiPayload = { aiAccount: v.aiAccount || null, aiToken: v.aiToken || null };

    const profileUrl = `${this.envService.siteUrl}/api/UserRegistration/ProfileUpdate`;
    const aiUrl = `${this.envService.siteUrl}/api/AI/my-credentials`;

    this.http.post<any>(profileUrl, profilePayload, { headers: this.envService.getJwtToken() }).subscribe({
      next: (res) => {
        const result = res?.apiData;
        const success = result?.ResultStatus === 'Success';
        if (success) {
          this.profileState.setPhoto(this.profilePhotoBase64);
          this.profileState.setName(`${v.firstName || ''} ${v.lastName || ''}`.trim());
        } else {
          this.toastr.showError(result?.ResultMessage || 'Profile update failed. Please try again.');
        }

        // Save AI credentials regardless of profile result
        this.http.put<any>(aiUrl, aiPayload, { headers: this.envService.getJwtToken() }).subscribe({
          next: () => {
            if (success) this.toastr.showSuccess('Changes saved successfully.');
            this.profileForm.patchValue({ aiToken: '' });
            this.saving = false;
          },
          error: () => {
            if (success) this.toastr.showSuccess('Profile saved. AI credentials update failed.');
            this.saving = false;
          },
          complete: () => {
            this.cdr.detectChanges(); // Ensure UI updates immediately after saving
          }
        });
      },
      error: () => {
        this.toastr.showError('An error occurred. Please try again.');
        this.saving = false;
      }
    });
  }
}



