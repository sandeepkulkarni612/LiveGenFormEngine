import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormControl } from '@angular/forms';

@Component({
  selector: 'app-account-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-6">Account Settings</h1>

        <!-- Password Change Section -->
        <div class="mb-8 pb-8 border-b border-gray-200">
          <h2 class="text-xl font-semibold text-gray-800 mb-4">Change Password</h2>
          <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Current Password</label>
              <input 
                type="password" 
                formControlName="currentPassword"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">New Password</label>
              <input 
                type="password" 
                formControlName="newPassword"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              <p class="text-xs text-gray-500 mt-1">Min 8 characters, include uppercase, lowercase, and numbers</p>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Confirm New Password</label>
              <input 
                type="password" 
                formControlName="confirmPassword"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>

            <button 
              type="submit" 
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium">
              Update Password
            </button>
          </form>
        </div>

        <!-- Notifications Settings -->
        <div class="mb-8 pb-8 border-b border-gray-200">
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
        </div>

        <!-- Privacy Settings -->
        <div class="mb-8 pb-8 border-b border-gray-200">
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
        </div>

        <!-- Danger Zone -->
        <div class="p-4 bg-red-50 border border-red-200 rounded-lg">
          <h2 class="text-lg font-semibold text-red-800 mb-4">Danger Zone</h2>
          <button 
            type="button"
            (click)="deleteAccount()"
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
  pushNotifications = new FormControl(true);
  smsNotifications = new FormControl(false);
  publicProfile = new FormControl(true);
  allowComments = new FormControl(true);

  constructor(private fb: FormBuilder) {
    this.passwordForm = this.fb.group({
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required]
    });
  }

  changePassword() {
    if (this.passwordForm.valid) {
      console.log('Password changed:', this.passwordForm.value);
      alert('Password updated successfully!');
      this.passwordForm.reset();
    }
  }

  deleteAccount() {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      console.log('Account deleted');
      alert('Account deletion initiated. You will receive a confirmation email.');
    }
  }
}
