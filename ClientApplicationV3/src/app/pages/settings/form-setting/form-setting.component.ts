import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-form-setting',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-6">Form Settings</h1>

        <form [formGroup]="settingsForm" (ngSubmit)="onSave()" class="space-y-6">
          <!-- Form Display Settings -->
          <div class="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Display Settings</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Form Title Display</label>
                <select formControlName="titleDisplay" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="show">Show Title</option>
                  <option value="hide">Hide Title</option>
                  <option value="center">Center Title</option>
                </select>
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="showProgressBar" class="w-4 h-4">
                <span class="text-sm text-gray-700">Show Progress Bar</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="showFieldNumbers" class="w-4 h-4">
                <span class="text-sm text-gray-700">Show Field Numbers</span>
              </label>
            </div>
          </div>

          <!-- Validation Settings -->
          <div class="p-4 bg-green-50 rounded-lg border border-green-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Validation Settings</h2>
            
            <div class="space-y-4">
              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="validateOnBlur" class="w-4 h-4">
                <span class="text-sm text-gray-700">Validate on Blur</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="validateOnChange" class="w-4 h-4">
                <span class="text-sm text-gray-700">Validate on Change</span>
              </label>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Error Message Style</label>
                <select formControlName="errorStyle" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="inline">Inline</option>
                  <option value="tooltip">Tooltip</option>
                  <option value="modal">Modal</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Submission Settings -->
          <div class="p-4 bg-purple-50 rounded-lg border border-purple-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Submission Settings</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">On Submit Action</label>
                <select formControlName="submitAction" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="save">Save to Database</option>
                  <option value="email">Send Email</option>
                  <option value="redirect">Redirect URL</option>
                  <option value="message">Show Message</option>
                </select>
              </div>

              <div *ngIf="settingsForm.get('submitAction')?.value === 'redirect'">
                <label class="block text-sm font-medium text-gray-700 mb-2">Redirect URL</label>
                <input 
                  type="url" 
                  formControlName="redirectUrl"
                  placeholder="https://example.com/thank-you"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div *ngIf="settingsForm.get('submitAction')?.value === 'message'">
                <label class="block text-sm font-medium text-gray-700 mb-2">Success Message</label>
                <textarea 
                  formControlName="successMessage"
                  rows="3"
                  placeholder="Thank you for submitting the form!"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="clearOnSuccess" class="w-4 h-4">
                <span class="text-sm text-gray-700">Clear Form on Success</span>
              </label>
            </div>
          </div>

          <!-- Submit Buttons -->
          <div class="flex gap-4 pt-4">
            <button 
              type="submit" 
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium">
              Save Settings
            </button>
            <button 
              type="button" 
              class="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-medium">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: []
})
export class FormSettingComponent implements OnInit {
  settingsForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.settingsForm = this.fb.group({
      titleDisplay: ['show'],
      showProgressBar: [true],
      showFieldNumbers: [false],
      validateOnBlur: [true],
      validateOnChange: [false],
      errorStyle: ['inline'],
      submitAction: ['save'],
      redirectUrl: [''],
      successMessage: ['Thank you for your submission!'],
      clearOnSuccess: [true]
    });
  }

  ngOnInit() {
    console.log('Form Settings component loaded');
  }

  onSave() {
    console.log('Settings saved:', this.settingsForm.value);
    alert('Form settings updated successfully!');
  }
}
