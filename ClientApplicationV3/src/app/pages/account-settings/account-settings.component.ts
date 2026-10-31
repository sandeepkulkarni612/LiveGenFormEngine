import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormControl, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const np = group.get('newPassword')?.value;
  const cp = group.get('confirmPassword')?.value;
  return np && cp && np !== cp ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-account-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">

        <!-- Header -->
        <div class="flex items-center justify-between mb-6">
          <h1 class="text-3xl font-bold text-gray-800">Account Settings</h1>
          <button type="button" (click)="goToDashboard()"
            class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white focus:outline-none focus:ring focus:ring-blue-300">
            X
          </button>
        </div>

        <!-- Password Change Section -->
        <div class="mb-8 pb-8 border-b border-gray-200">
          <h2 class="text-xl font-semibold text-gray-800 mb-4">Change Password</h2>
          <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="space-y-4 max-w-md">

            <!-- Current Password -->
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
              <div class="relative">
                <input [type]="showCurrent ? 'text' : 'password'" formControlName="currentPassword"
                  class="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  [class.border-red-400]="isInvalid('currentPassword')">
                <button type="button" (click)="showCurrent = !showCurrent"
                  class="absolute right-3 top-1/2 mt-2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path *ngIf="!showCurrent" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    <path *ngIf="showCurrent" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M3 3l18 18"/>
                  </svg>
                </button>
              </div>
              <p class="mt-1 text-xs text-gray-500">Leave blank if this is your first password setup.</p>
            </div>

            <!-- New Password -->
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <div class="relative">
                <input [type]="showNew ? 'text' : 'password'" formControlName="newPassword"
                  class="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  [class.border-red-400]="isInvalid('newPassword')">
                <button type="button" (click)="showNew = !showNew"
                  class="absolute right-3 top-1/2 mt-2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path *ngIf="!showNew" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    <path *ngIf="showNew" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M3 3l18 18"/>
                  </svg>
                </button>
              </div>
              <p *ngIf="isInvalid('newPassword')" class="mt-1 text-xs text-red-500">
                {{ passwordForm.get('newPassword')?.hasError('required') ? 'New password is required.' : 'Min 8 characters required.' }}
              </p>
            </div>

            <!-- Confirm New Password -->
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
              <div class="relative">
                <input [type]="showConfirm ? 'text' : 'password'" formControlName="confirmPassword"
                  class="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  [class.border-red-400]="isInvalid('confirmPassword') || (passwordForm.hasError('passwordMismatch') && passwordForm.get('confirmPassword')?.touched)">
                <button type="button" (click)="showConfirm = !showConfirm"
                  class="absolute right-3 top-1/2 mt-2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path *ngIf="!showConfirm" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    <path *ngIf="showConfirm" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M3 3l18 18"/>
                  </svg>
                </button>
              </div>
              <p *ngIf="isInvalid('confirmPassword')" class="mt-1 text-xs text-red-500">Please confirm your new password.</p>
              <p *ngIf="!isInvalid('confirmPassword') && passwordForm.hasError('passwordMismatch') && passwordForm.get('confirmPassword')?.touched"
                class="mt-1 text-xs text-red-500">Passwords do not match.</p>
            </div>

            <p class="text-xs text-gray-400">Minimum 8 characters.</p>

            <button type="submit" [disabled]="passwordForm.invalid || saving"
              class="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed">
              <span *ngIf="saving" class="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span>
              {{ saving ? 'Updating...' : 'Update Password' }}
            </button>
          </form>
        </div>

        <!-- Notification Preferences -->
        <!-- <div class="mb-8 pb-8 border-b border-gray-200">
          <h2 class="text-xl font-semibold text-gray-800 mb-4">Notification Preferences</h2>
          <div class="space-y-4">
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" [formControl]="emailNotifications" class="w-4 h-4">
              <div>
                <p class="text-sm font-medium text-gray-700">Email Notifications</p>
                <p class="text-xs text-gray-500">Receive email updates about form submissions</p>
              </div>
            </label>
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" [formControl]="pushNotifications" class="w-4 h-4">
              <div>
                <p class="text-sm font-medium text-gray-700">Push Notifications</p>
                <p class="text-xs text-gray-500">Get real-time alerts on your devices</p>
              </div>
            </label>
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" [formControl]="smsNotifications" class="w-4 h-4">
              <div>
                <p class="text-sm font-medium text-gray-700">SMS Notifications</p>
                <p class="text-xs text-gray-500">Receive important updates via SMS</p>
              </div>
            </label>
          </div>
        </div> -->

        <!-- Privacy Settings -->
        <!-- <div class="mb-8 pb-8 border-b border-gray-200">
          <h2 class="text-xl font-semibold text-gray-800 mb-4">Privacy Settings</h2>
          <div class="space-y-4">
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" [formControl]="publicProfile" class="w-4 h-4">
              <div>
                <p class="text-sm font-medium text-gray-700">Make Profile Public</p>
                <p class="text-xs text-gray-500">Allow others to view your profile</p>
              </div>
            </label>
            <label class="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" [formControl]="allowComments" class="w-4 h-4">
              <div>
                <p class="text-sm font-medium text-gray-700">Allow Comments on Forms</p>
                <p class="text-xs text-gray-500">Let users comment on your published forms</p>
              </div>
            </label>
          </div>
        </div> -->

        <!-- Danger Zone -->
        <div class="p-4 bg-red-50 border border-red-200 rounded-lg">
          <h2 class="text-lg font-semibold text-red-800 mb-4">Danger Zone</h2>
          <button type="button" (click)="deleteAccount()"
            class="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium">
            Delete Account
          </button>
          <p class="text-xs text-red-700 mt-2">This action cannot be undone</p>
        </div>

      </div>
    </div>
  `,
  styles: []
})
export class AccountSettingsComponent {
  passwordForm: FormGroup;
  emailNotifications = new FormControl(true);
  pushNotifications  = new FormControl(true);
  smsNotifications   = new FormControl(false);
  publicProfile      = new FormControl(true);
  allowComments      = new FormControl(true);

  saving = false;
  showCurrent = false;
  showNew = false;
  showConfirm = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private envService: EnvService,
    private toastr: ToastrNotificationService,
    private router: Router
  ) {
    this.passwordForm = this.fb.group({
      currentPassword: [''],
      newPassword:     ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required]
    }, { validators: passwordMatchValidator });
  }

  isInvalid(control: string): boolean {
    const c = this.passwordForm.get(control);
    return !!(c && c.invalid && c.touched);
  }

  changePassword() {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const email = localStorage.getItem('userEmail');
    if (!email) {
      this.toastr.showError('Session expired. Please log in again.');
      return;
    }

    this.saving = true;
    const { currentPassword, newPassword } = this.passwordForm.value;

    const payload = { Email: email, CurrentPassword: currentPassword, NewPassword: newPassword };
    const url = `${this.envService.siteUrl}/api/UserRegistration/ChangePassword`;

    this.http.post<any>(url, payload, { headers: this.envService.getJwtToken() }).subscribe({
      next: (res) => {
        const result = res?.apiData;
        if (result?.ResultStatus === 'Success') {
          this.toastr.showSuccess(result.ResultMessage || 'Password changed successfully.');
          this.passwordForm.reset();
        } else {
          this.toastr.showError(result?.ResultMessage || 'Failed to change password.');
        }
        this.saving = false;
      },
      error: () => {
        this.toastr.showError('An error occurred. Please try again.');
        this.saving = false;
      }
    });
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  deleteAccount() {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      console.log('Account deletion initiated');
    }
  }
}



