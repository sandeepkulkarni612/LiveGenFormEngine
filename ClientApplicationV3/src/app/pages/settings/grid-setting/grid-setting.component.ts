import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-grid-setting',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
      <div class="bg-white rounded-lg shadow-md p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-6">Grid Settings</h1>

        <form [formGroup]="gridSettingsForm" (ngSubmit)="onSave()" class="space-y-6">
          <!-- Grid Display Options -->
          <div class="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Display Configuration</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Grid Type</label>
                <select formControlName="gridType" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="table">Table View</option>
                  <option value="card">Card View</option>
                  <option value="list">List View</option>
                  <option value="gallery">Gallery View</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Items Per Page</label>
                <input 
                  type="number" 
                  formControlName="itemsPerPage"
                  min="1"
                  max="100"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="pagination" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Pagination</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="sorting" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Sorting</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="filtering" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Filtering</span>
              </label>
            </div>
          </div>

          <!-- Column Settings -->
          <div class="p-4 bg-green-50 rounded-lg border border-green-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Column Configuration</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Default Sort Column</label>
                <select formControlName="defaultSortColumn" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="">Select column</option>
                  <option value="name">Name</option>
                  <option value="date">Date</option>
                  <option value="status">Status</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Default Sort Order</label>
                <select formControlName="defaultSortOrder" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Visible Columns (comma separated)</label>
                <textarea 
                  formControlName="visibleColumns"
                  rows="3"
                  placeholder="e.g., name, email, status, date"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="columnWidth" class="w-4 h-4">
                <span class="text-sm text-gray-700">Auto-adjust Column Width</span>
              </label>
            </div>
          </div>

          <!-- Row Actions -->
          <div class="p-4 bg-purple-50 rounded-lg border border-purple-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Row Actions</h2>
            
            <div class="space-y-4">
              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="enableEdit" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Edit Action</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="enableDelete" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Delete Action</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="enableView" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable View Action</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="enableExport" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Export Data</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="multiSelect" class="w-4 h-4">
                <span class="text-sm text-gray-700">Enable Multi-Select Rows</span>
              </label>
            </div>
          </div>

          <!-- Styling Options -->
          <div class="p-4 bg-orange-50 rounded-lg border border-orange-200">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Styling & Layout</h2>
            
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Row Stripe Color</label>
                <select formControlName="rowStripe" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="none">None</option>
                  <option value="light">Light Gray</option>
                  <option value="medium">Medium Gray</option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-700 mb-2">Border Style</label>
                <select formControlName="borderStyle" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                  <option value="none">No Border</option>
                  <option value="horizontal">Horizontal Lines</option>
                  <option value="full">Full Border</option>
                </select>
              </div>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="compactMode" class="w-4 h-4">
                <span class="text-sm text-gray-700">Compact Mode (Smaller Row Height)</span>
              </label>

              <label class="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" formControlName="freezeHeader" class="w-4 h-4">
                <span class="text-sm text-gray-700">Freeze Header on Scroll</span>
              </label>
            </div>
          </div>

          <!-- Submit Buttons -->
          <div class="flex gap-4 pt-4">
            <button 
              type="submit" 
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium">
              Save Grid Settings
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
export class GridSettingComponent {
  gridSettingsForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.gridSettingsForm = this.fb.group({
      gridType: ['table'],
      itemsPerPage: [10],
      pagination: [true],
      sorting: [true],
      filtering: [true],
      defaultSortColumn: ['name'],
      defaultSortOrder: ['asc'],
      visibleColumns: ['name, email, status, date'],
      columnWidth: [true],
      enableEdit: [true],
      enableDelete: [true],
      enableView: [true],
      enableExport: [true],
      multiSelect: [true],
      rowStripe: ['light'],
      borderStyle: ['horizontal'],
      compactMode: [false],
      freezeHeader: [true]
    });
  }

  onSave() {
    console.log('Grid settings saved:', this.gridSettingsForm.value);
    alert('Grid settings updated successfully!');
  }
}
