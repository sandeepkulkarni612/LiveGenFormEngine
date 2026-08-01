import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';

@Component({
  selector: 'app-field-setting',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-6">Field Settings</h1>

        <form [formGroup]="fieldSettingsForm" (ngSubmit)="onSave()" class="space-y-6">
          <!-- Field Type Configuration -->
          <div class="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Field Configuration</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Field Type</label>
                <select formControlName="fieldType" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="text">Text Input</option>
                  <option value="email">Email</option>
                  <option value="number">Number</option>
                  <option value="phone">Phone</option>
                  <option value="date">Date</option>
                  <option value="select">Select Dropdown</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="radio">Radio Button</option>
                  <option value="textarea">Text Area</option>
                  <option value="file">File Upload</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Field Label</label>
                <input 
                  type="text" 
                  formControlName="fieldLabel"
                  placeholder="e.g., First Name"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Placeholder Text</label>
                <input 
                  type="text" 
                  formControlName="placeholder"
                  placeholder="e.g., Enter your first name"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Help Text</label>
                <input 
                  type="text" 
                  formControlName="helpText"
                  placeholder="Additional help text for this field"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>
            </div>
          </div>

          <!-- Validation Rules -->
          <div class="p-4 bg-green-50 rounded-lg border border-green-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Validation Rules</h2>
            
            <div class="space-y-4">
              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="isRequired" class="w-4 h-4">
                <span class="text-sm text-gray-700">Mark as Required Field</span>
              </label>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Min Length</label>
                <input 
                  type="number" 
                  formControlName="minLength"
                  placeholder="Minimum characters allowed"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Max Length</label>
                <input 
                  type="number" 
                  formControlName="maxLength"
                  placeholder="Maximum characters allowed"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Validation Pattern (Regex)</label>
                <input 
                  type="text" 
                  formControlName="pattern"
                  placeholder="e.g., [A-Za-z0-9]+"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Error Message</label>
                <input 
                  type="text" 
                  formControlName="errorMessage"
                  placeholder="Custom error message"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>
            </div>
          </div>

          <!-- Appearance Settings -->
          <div class="p-4 bg-purple-50 rounded-lg border border-purple-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Appearance & Layout</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Column Width</label>
                <select formControlName="columnWidth" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="full">Full Width</option>
                  <option value="half">Half Width (1/2)</option>
                  <option value="third">Third Width (1/3)</option>
                  <option value="quarter">Quarter Width (1/4)</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Field Size</label>
                <select formControlName="fieldSize" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="showLabel" checked class="w-4 h-4">
                <span class="text-sm text-gray-700">Show Field Label</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="hideFromResults" class="w-4 h-4">
                <span class="text-sm text-gray-700">Hide from Results/Export</span>
              </label>
            </div>
          </div>

          <!-- Submit Buttons -->
          <div class="flex gap-4 pt-4">
            <button 
              type="submit" 
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium">
              Save Field Settings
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
export class FieldSettingComponent {
  fieldSettingsForm: FormGroup;

  constructor(private fb: FormBuilder, private toastr: ToastrNotificationService) {
    this.fieldSettingsForm = this.fb.group({
      fieldType: ['text', Validators.required],
      fieldLabel: ['', Validators.required],
      placeholder: [''],
      helpText: [''],
      isRequired: [false],
      minLength: [''],
      maxLength: [''],
      pattern: [''],
      errorMessage: [''],
      columnWidth: ['full'],
      fieldSize: ['medium'],
      showLabel: [true],
      hideFromResults: [false]
    });
  }

  onSave() {
    if (this.fieldSettingsForm.valid) {
      console.log('Field settings saved:', this.fieldSettingsForm.value);
      this.toastr.showSuccess('Field settings updated successfully!');
    }
  }
}
