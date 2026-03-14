import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-create-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-2">Create New Form</h1>
        <p class="text-gray-600 mb-6">Design and configure your custom form</p>

        <form [formGroup]="createFormForm" (ngSubmit)="onCreateForm()" class="space-y-6">
          <!-- Form Name -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Form Name</label>
            <input 
              type="text" 
              formControlName="formName"
              placeholder="e.g., Customer Registration Form"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            <p class="text-xs text-gray-500 mt-1">Give your form a clear, descriptive name</p>
          </div>

          <!-- Form Code -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Form Code</label>
            <input 
              type="text" 
              formControlName="formCode"
              placeholder="e.g., CUST-REG-001"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            <p class="text-xs text-gray-500 mt-1">Unique identifier for this form</p>
          </div>

          <!-- Form Description -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <textarea 
              formControlName="description"
              rows="4"
              placeholder="Describe what this form is for..."
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
          </div>

          <!-- Form Category -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Category</label>
            <select 
              formControlName="category"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              <option value="">Select a category</option>
              <option value="registration">Registration</option>
              <option value="feedback">Feedback</option>
              <option value="survey">Survey</option>
              <option value="support">Support Ticket</option>
              <option value="application">Application</option>
              <option value="other">Other</option>
            </select>
          </div>

          <!-- Layout Type -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Layout Type</label>
            <div class="grid grid-cols-3 gap-4">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" formControlName="layoutType" value="single" class="w-4 h-4">
                <span class="text-sm text-gray-700">Single Column</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" formControlName="layoutType" value="two" class="w-4 h-4">
                <span class="text-sm text-gray-700">Two Columns</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" formControlName="layoutType" value="three" class="w-4 h-4">
                <span class="text-sm text-gray-700">Three Columns</span>
              </label>
            </div>
          </div>

          <!-- Form Settings -->
          <div class="p-4 bg-gray-50 rounded-lg">
            <h3 class="text-sm font-semibold text-gray-800 mb-4">Form Settings</h3>
            <div class="space-y-4">
              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="requireLogin" class="w-4 h-4">
                <span class="text-sm text-gray-700">Require Login to Submit</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="collectEmail" class="w-4 h-4">
                <span class="text-sm text-gray-700">Collect Email</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="allowMultiple" class="w-4 h-4">
                <span class="text-sm text-gray-700">Allow Multiple Submissions</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="publicForm" class="w-4 h-4">
                <span class="text-sm text-gray-700">Make Form Public</span>
              </label>
            </div>
          </div>

          <!-- Submission Settings -->
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Submission Limit</label>
            <input 
              type="number" 
              formControlName="submissionLimit"
              placeholder="Leave empty for unlimited"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
          </div>

          <!-- Submit Buttons -->
          <div class="flex gap-4 pt-4">
            <button 
              type="submit" 
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium">
              Create Form
            </button>
            <button 
              type="button"
              (click)="goToDragDropBuilder()"
              class="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium">
              Drag & Drop Builder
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
export class CreateFormComponent {
  createFormForm: FormGroup;

  constructor(private fb: FormBuilder, private router: Router) {
    this.createFormForm = this.fb.group({
      formName: ['', Validators.required],
      formCode: ['', Validators.required],
      description: ['', Validators.required],
      category: ['', Validators.required],
      layoutType: ['single', Validators.required],
      requireLogin: [false],
      collectEmail: [true],
      allowMultiple: [true],
      publicForm: [true],
      submissionLimit: ['']
    });
  }

  onCreateForm() {
    if (this.createFormForm.valid) {
      console.log('Form created:', this.createFormForm.value);
      alert('Form created successfully! You can now add fields to your form.');
      this.createFormForm.reset({ layoutType: 'single', collectEmail: true, allowMultiple: true, publicForm: true });
    }
  }

  goToDragDropBuilder() {
    this.router.navigate(['/dashboard/form-designer']);
  }
}
