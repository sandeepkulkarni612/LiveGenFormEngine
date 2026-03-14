import { Component, OnInit, ChangeDetectorRef, Inject, ViewEncapsulation } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { DragDropModule, CdkDragDrop } from '@angular/cdk/drag-drop';

interface FormField {
  id: string;
  type: string;
  name: string;
  label: string;
  required?: boolean;
  options?: string[];
  multiple?: boolean;
  min?: number;
  max?: number;
  children?: FormField[];
}

interface FormSection {
  id: string;
  formCode: string;
  title: string;
  type: 'section' | 'repeatable-section' | 'conditional-section';
  layout?: string;
  fields: FormField[];
  children?: FormSection[];
}

@Component({
  selector: 'app-form-builder-drag-drop',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DragDropModule],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="h-screen flex gap-4 bg-gray-100 p-4">
      <!-- Left Side: Form Design Area -->
      <div class="flex-1 flex flex-col">
        <div class="bg-white rounded-lg shadow-md p-6 flex-1 overflow-auto">
          <h2 class="text-2xl font-bold text-gray-800 mb-4">Form Design Area</h2>
          
          <!-- Form Configuration -->
          <div class="bg-gray-50 p-4 rounded-lg mb-4 space-y-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Form Title</label>
              <input 
                type="text"
                [(ngModel)]="formConfig.title"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Form Code</label>
              <input 
                type="text"
                [(ngModel)]="formConfig.formCode"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Layout</label>
              <select 
                [(ngModel)]="formConfig.layout"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                <option value="vertical">Vertical</option>
                <option value="horizontal">Horizontal</option>
                <option value="grid">Grid</option>
              </select>
            </div>
          </div>

          <!-- Drop Zone -->
          <div 
            cdkDropList 
            id="formDropZone"
            [cdkDropListData]="designedFields"
            [cdkDropListConnectedTo]="['controlsList']"
            cdkDropListSortingDisabled
            (cdkDropListDropped)="drop($event)"
            (cdkDragMoved)="dragMoved($event)"
            [cdkDropListDisabled]="false"
            class="bg-blue-50 border-2 border-dashed border-blue-300 rounded-lg p-6 min-h-96 relative transition-all duration-200">
            
            <div *ngIf="designedFields.length === 0" class="text-center text-gray-500 py-12 pointer-events-none">
              <p class="text-lg font-medium">👇 Drag fields here to design your form</p>
            </div>

            <div *ngFor="let field of designedFields; let i = index" class="mb-4 animate-fadeIn">
              <!-- Regular Field -->
              <div *ngIf="field.type !== 'section'" [id]="'node-' + field.id" class="node-item flex items-center justify-between bg-white p-4 rounded-lg border border-gray-200 hover:border-blue-300 shadow-sm transition-all" [attr.data-id]="field.id">
                <div class="flex-1">
                  <p class="font-medium text-gray-800">{{ field.label || 'Untitled Field' }}</p>
                  <p class="text-sm text-gray-500">{{ field.type }} · {{ field.name || 'unnamed' }}</p>
                  <div *ngIf="field.required" class="text-xs text-red-600 mt-1">Required</div>
                </div>
                <div class="flex gap-2">
                  <button 
                    (click)="editField(i)"
                    class="px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600">
                    Edit
                  </button>
                  <button 
                    (click)="removeField(i)"
                    class="px-3 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600">
                    Remove
                  </button>
                </div>
              </div>

              <!-- Section Field with Nested Fields -->
              <div *ngIf="field.type === 'section'" [id]="'node-' + field.id" class="node-item bg-white border-2 border-purple-300 rounded-lg shadow-sm overflow-hidden transition-all" [attr.data-id]="field.id">
                <div class="flex items-center justify-between bg-purple-50 p-4">
                  <div class="flex-1 flex items-center gap-3">
                    <button 
                      (click)="toggleSection(field.id)"
                      class="px-2 py-1 bg-purple-500 text-white text-xs rounded hover:bg-purple-600">
                      {{ expandedSections.has(field.id) ? '▼' : '▶' }}
                    </button>
                    <div>
                      <p class="font-bold text-gray-800">📦 {{ field.label || 'Untitled Section' }}</p>
                      <p class="text-xs text-gray-600">{{ field.name || 'section' }} · {{ field.children?.length || 0 }} fields</p>
                    </div>
                  </div>
                  <div class="flex gap-2">
                    <button 
                      (click)="editField(i)"
                      class="px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600">
                      Edit
                    </button>
                    <button 
                      (click)="removeField(i)"
                      class="px-3 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600">
                      Remove
                    </button>
                  </div>
                </div>

                <!-- Nested Drop Zone for Section Children -->
                <div *ngIf="expandedSections.has(field.id)" class="p-4 bg-gray-50">
                  <div 
                    cdkDropList
                    [id]="'section_' + field.id"
                    [cdkDropListData]="field.children"
                    [cdkDropListConnectedTo]="['controlsList']"
                    [cdkDropListDisabled]="false"
                    cdkDropListSortingDisabled
                    (cdkDropListDropped)="drop($event)"
                    (cdkDragMoved)="dragMoved($event)"
                    class="border-2 border-dashed border-purple-300 rounded-lg p-4 min-h-32 bg-white transition-all">
                    
                    <div *ngIf="!field.children || field.children.length === 0" class="text-center text-gray-400 py-6">
                      <p class="text-sm">Drag fields here to add to this section</p>
                    </div>

                    <div *ngFor="let childField of field.children; let j = index" [id]="'node-' + childField.id" class="node-item mb-3 flex items-center justify-between bg-gray-100 p-3 rounded border border-gray-300 transition-all" [attr.data-id]="childField.id">
                      <div class="flex-1">
                        <p class="font-medium text-gray-800">{{ childField.label || 'Untitled Field' }}</p>
                        <p class="text-xs text-gray-600">{{ childField.type }}</p>
                      </div>
                      <div class="flex gap-2">
                        <button 
                          (click)="editChildField(i, j)"
                          class="px-2 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600">
                          Edit
                        </button>
                        <button 
                          (click)="removeChildField(i, j)"
                          class="px-2 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600">
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex gap-4 mt-4">
          <button 
            (click)="generateJSON()"
            class="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-lg">
            Create Form
          </button>
          <button 
            (click)="copyJSON()"
            [disabled]="!generatedJSON"
            class="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium text-lg disabled:opacity-50 disabled:cursor-not-allowed">
            Copy JSON
          </button>
        </div>
      </div>

      <!-- Right Side: Available Controls -->
      <div class="w-80 flex flex-col">
        <div class="bg-white rounded-lg shadow-md p-4 flex-1 overflow-auto">
          <h2 class="text-xl font-bold text-gray-800 mb-4">Available Fields</h2>
          
          <!-- Draggable Controls Container -->
          <div 
            cdkDropList
            id="controlsList"
            [cdkDropListConnectedTo]="['formDropZone']"
            [cdkDropListSortingDisabled]="true"
            (cdkDragMoved)="dragMoved($event)"
            class="space-y-4">
            <div>
              <h3 class="text-sm font-semibold text-gray-700 mb-2">Input Fields</h3>
              <div class="space-y-2">
                <div 
                  *ngFor="let control of availableControls.textFields"
                  cdkDrag
                  [cdkDragData]="control"
                  class="p-3 bg-blue-100 border border-blue-300 rounded-lg cursor-move hover:bg-blue-200 transition"
                  [cdkDragPreviewClass]="'cdk-drag-preview-custom'">
   
                  <p class="font-medium text-gray-800">{{ control.icon }} {{ control.label }}</p>
                  <p class="text-xs text-gray-600">{{ control.type }}</p>
                </div>
              </div>
            </div>

            <!-- Selection Fields -->
            <div>
              <h3 class="text-sm font-semibold text-gray-700 mb-2">Selection Fields</h3>
              <div class="space-y-2">
                <div 
                  *ngFor="let control of availableControls.selectionFields"
                  cdkDrag
                  [cdkDragData]="control"
                  class="p-3 bg-green-100 border border-green-300 rounded-lg cursor-move hover:bg-green-200 transition"
                  [cdkDragPreviewClass]="'cdk-drag-preview-custom'">
                 
                  <p class="font-medium text-gray-800">{{ control.icon }} {{ control.label }}</p>
                  <p class="text-xs text-gray-600">{{ control.type }}</p>
                </div>
              </div>
            </div>

            <!-- Other Fields -->
            <div>
              <h3 class="text-sm font-semibold text-gray-700 mb-2">Other Fields</h3>
              <div class="space-y-2">
                <div 
                  *ngFor="let control of availableControls.otherFields"
                  cdkDrag
                  [cdkDragData]="control"
                  class="p-3 bg-purple-100 border border-purple-300 rounded-lg cursor-move hover:bg-purple-200 transition"
                  [cdkDragPreviewClass]="'cdk-drag-preview-custom'">
                  
                  <p class="font-medium text-gray-800">{{ control.icon }} {{ control.label }}</p>
                  <p class="text-xs text-gray-600">{{ control.type }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Drag Instructions -->
          <div class="mt-6 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p class="text-sm text-yellow-800"><strong>💡 Tip:</strong> Drag fields from here to the design area on the left.</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Field Editor Modal -->
    <div *ngIf="isEditingField" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg p-6 max-w-md w-full max-h-96 overflow-auto">
        <h3 class="text-xl font-bold text-gray-800 mb-4">Edit Field</h3>
        
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Field Label</label>
            <input 
              type="text"
              [(ngModel)]="editingFieldData.label"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Field Name</label>
            <input 
              type="text"
              [(ngModel)]="editingFieldData.name"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
          </div>

          <label class="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" [(ngModel)]="editingFieldData.required" class="w-4 h-4">
            <span class="text-sm text-gray-700">Required Field</span>
          </label>

          <div *ngIf="['select', 'radio', 'checkbox'].includes(editingFieldData.type)">
            <label class="block text-sm font-medium text-gray-700 mb-1">Options (comma separated)</label>
            <textarea 
              [(ngModel)]="optionsText"
              rows="3"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"></textarea>
          </div>
        </div>

        <div class="flex gap-2 mt-6">
          <button 
            (click)="saveFieldEdit()"
            class="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Save
          </button>
          <button 
            (click)="cancelEdit()"
            class="flex-1 px-4 py-2 bg-gray-300 text-gray-800 rounded-lg hover:bg-gray-400">
            Cancel
          </button>
        </div>
      </div>
    </div>

    <!-- JSON Preview Modal -->
    <div *ngIf="showJSONPreview" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg p-6 max-w-2xl w-full max-h-96 overflow-auto">
        <h3 class="text-xl font-bold text-gray-800 mb-4">Generated JSON</h3>
        
        <div class="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm overflow-auto max-h-64">
          <pre>{{ generatedJSON | json }}</pre>
        </div>

        <div class="flex gap-2 mt-6">
          <button 
            (click)="copyToClipboard()"
            class="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Copy to Clipboard
          </button>
          <button 
            (click)="showJSONPreview = false"
            class="flex-1 px-4 py-2 bg-gray-300 text-gray-800 rounded-lg hover:bg-gray-400">
            Close
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      height: 100%;
    }
    ::ng-deep .cdk-drag-preview-custom {
      padding: 12px;
      background-color: #3b82f6;
      color: white;
      border-radius: 8px;
      box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
      opacity: 0.95;
      z-index: 10000;
      transition: transform 200ms cubic-bezier(0.4, 0, 0.2, 1);
      transition-duration: 200ms !important;
      pointer-events: none;
      border: 2px solid #1e40af;
    }
    ::ng-deep .cdk-drag {
      user-select: none;
    }
    ::ng-deep .cdk-drag-preview {
      transition-duration: 200ms !important;
      transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    }
    ::ng-deep .cdk-drop-list {
      transition: background-color 150ms cubic-bezier(0, 0, 0.2, 1), border-color 150ms cubic-bezier(0, 0, 0.2, 1);
    }
    ::ng-deep .cdk-drop-list.cdk-drop-list-dragging {
      background-color: rgba(59, 130, 246, 0.15);
      border-color: rgba(59, 130, 246, 0.5) !important;
      box-shadow: inset 0 0 0 2px rgba(59, 130, 246, 0.4);
    }
    /* Specific styling for section child drop zones */
    ::ng-deep [id^="section_"] {
      border: 2px dashed #9333ea;
      background: #f9ecff;
    }
    ::ng-deep [id^="section_"].cdk-drop-list-dragging {
      background-color: #f9ecff;
      border-color: #7c3aed;
      box-shadow: inset 0 0 8px rgba(124, 58, 237, 0.3);
      transform: scale(1.01);
    }
    /* Main drop zone styling */
    ::ng-deep #formDropZone {
      border: 2px dashed #3b82f6;
      background: #eff6ff;
    }
    ::ng-deep #formDropZone.cdk-drop-list-dragging {
      background-color: #dbeafe;
      border-color: #2563eb;
      box-shadow: inset 0 0 8px rgba(37, 99, 235, 0.2);
    }
    /* Nested drop indicators */
    ::ng-deep .node-item.drop-before {
      border-top: 3px solid #3b82f6;
      margin-top: 8px;
    }
    ::ng-deep .node-item.drop-after {
      border-bottom: 3px solid #3b82f6;
      margin-bottom: 8px;
    }
    ::ng-deep .node-item.drop-inside {
      background-color: #eff6ff;
      border-color: #3b82f6;
      box-shadow: inset 0 0 8px rgba(59, 130, 246, 0.3);
    }
  `]
})
export class FormBuilderDragDropComponent implements OnInit {
  designedFields: FormField[] = [];
  generatedJSON: any = null;
  showJSONPreview = false;
  isEditingField = false;
  editingFieldIndex = -1;
  editingParentIndex = -1;
  optionsText = '';

  formConfig = {
    id: 'customForm',
    formCode: 'CUSTOM-001',
    title: 'My Custom Form',
    type: 'section',
    layout: 'vertical'
  };

  editingFieldData: FormField = {
    id: '',
    type: '',
    name: '',
    label: '',
    required: false,
    children: []
  };

  expandedSections: Set<string> = new Set();
  isMainDropZoneActive = false;
  activeSectionId: string | null = null;

  // Nested dropping properties
  fieldLookup: { [id: string]: FormField } = {};
  dropActionTodo: any = null;

  availableControls = {
    textFields: [
      { icon: '📝', type: 'text', label: 'Text Input', name: '' },
      { icon: '📧', type: 'email', label: 'Email', name: '' },
      { icon: '🔒', type: 'password', label: 'Password', name: '' },
      { icon: '🔗', type: 'url', label: 'URL', name: '' },
      { icon: '📞', type: 'tel', label: 'Phone Number', name: '' },
      { icon: '🔢', type: 'number', label: 'Number', name: '' },
      { icon: '📅', type: 'date', label: 'Date', name: '' },
      { icon: '⏰', type: 'time', label: 'Time', name: '' },
      { icon: '💬', type: 'textarea', label: 'Text Area', name: '' }
    ],
    selectionFields: [
      { icon: '📋', type: 'select', label: 'Dropdown Select', name: '', options: [] },
      { icon: '🔘', type: 'radio', label: 'Radio Buttons', name: '', options: [] },
      { icon: '☑️', type: 'checkbox', label: 'Checkbox', name: '' },
      { icon: '🔀', type: 'multiselect', label: 'Multi-Select', name: '', options: [] }
    ],
    otherFields: [
      { icon: '�', type: 'section', label: 'Section (Container)', name: '' },
      { icon: '�🔗', type: 'toggle', label: 'Toggle Switch', name: '' },
      { icon: '📊', type: 'range', label: 'Range Slider', name: '', min: 0, max: 100 },
      { icon: '📁', type: 'file', label: 'File Upload', name: '', multiple: true },
      { icon: '📍', type: 'gps', label: 'GPS Location', name: '' },
      { icon: '👁️', type: 'hidden', label: 'Hidden Field', name: '' }
    ]
  };

  constructor(private fb: FormBuilder, private cdr: ChangeDetectorRef, @Inject(DOCUMENT) private document: Document) {
  }

  ngOnInit() {
    console.log('Form Builder Drag-Drop initialized with nested pointer-based dropping');
  }

  dragMoved(event: any) {
    let e = this.document.elementFromPoint(event.pointerPosition.x, event.pointerPosition.y);
    
    if (!e) {
      this.clearDragInfo();
      return;
    }
    
    // First try to find a node-item
    let container = e.classList.contains("node-item") ? e : e.closest(".node-item");
    
    // If no node-item found, check if we're hovering over a drop zone (for empty areas)
    if (!container) {
      let dropZone = e.classList.contains("cdk-drop-list") ? e : e.closest(".cdk-drop-list");
      if (dropZone && (dropZone.id === 'formDropZone' || dropZone.id.startsWith('section_'))) {
        // Set a default "inside" action for dropping on empty zones
        this.dropActionTodo = {
          targetId: null,  // Will append to end of list
          action: "append"
        };
        this.showDragInfo();
      } else {
        this.clearDragInfo();
      }
      return;
    }
    
    this.dropActionTodo = {
      targetId: container.getAttribute("data-id")
    };
    const targetRect = container.getBoundingClientRect();
    const oneThird = targetRect.height / 3;

    if (event.pointerPosition.y - targetRect.top < oneThird) {
      this.dropActionTodo["action"] = "before";
    } else if (event.pointerPosition.y - targetRect.top > 2 * oneThird) {
      this.dropActionTodo["action"] = "after";
    } else {
      this.dropActionTodo["action"] = "inside";
    }
    this.showDragInfo();
  }

  drop(event: CdkDragDrop<any>) {
    if (!this.dropActionTodo) return;

    const draggedControl = event.item?.data;
    const draggedItemId = `field_${Date.now()}`; // New field ID
    const parentContainerId = event.previousContainer.id;

    console.log(
      '\nDropping\n[' + draggedControl?.label + '] from [' + parentContainerId + ']',
      '\nAction: [' + this.dropActionTodo.action + ']',
      '\nTarget: [' + (this.dropActionTodo.targetId || 'end-of-list') + ']');

    if (!draggedControl || !draggedControl.type) {
      console.error('Invalid control data:', draggedControl);
      this.clearDragInfo(true);
      return;
    }

    // Create new field
    const newField: FormField = {
      id: draggedItemId,
      type: draggedControl.type,
      name: `field_${Date.now()}`,
      label: draggedControl.label || draggedControl.type,
      required: false
    };

    if (draggedControl.type === 'section') {
      newField.children = [];
      this.expandedSections.add(newField.id);
    }

    if (draggedControl.options && draggedControl.options.length > 0) {
      newField.options = [...draggedControl.options];
    }
    if (draggedControl.min !== undefined) {
      newField.min = draggedControl.min;
    }
    if (draggedControl.max !== undefined) {
      newField.max = draggedControl.max;
    }
    if (draggedControl.multiple) {
      newField.multiple = draggedControl.multiple;
    }

    // Determine target container
    let targetContainer: FormField[] | undefined = this.designedFields;
    
    if (this.dropActionTodo.targetId) {
      // Find the parent container for nested placement
      const targetListId = this.getParentContainerId(this.dropActionTodo.targetId, this.designedFields, 'main');
      targetContainer = targetListId !== 'main' && targetListId ? this.fieldLookup[targetListId]?.children : this.designedFields;
    }
    
    if (!targetContainer) {
      console.error('Target container not found');
      this.clearDragInfo(true);
      return;
    }

    // Handle the drop action
    if (this.dropActionTodo.action === 'append' || !this.dropActionTodo.targetId) {
      // Append to end of container
      targetContainer.push(newField);
      console.log('✓ Appended to end of list');
    } else {
      const targetField = this.fieldLookup[this.dropActionTodo.targetId];
      const targetIndex = targetContainer.findIndex(c => c.id === this.dropActionTodo.targetId);

      switch (this.dropActionTodo.action) {
        case 'before':
          if (targetIndex >= 0) {
            targetContainer.splice(targetIndex, 0, newField);
            console.log('✓ Inserted before target');
          }
          break;
        case 'after':
          if (targetIndex >= 0) {
            targetContainer.splice(targetIndex + 1, 0, newField);
            console.log('✓ Inserted after target');
          }
          break;
        case 'inside':
          if (targetField) {
            if (!targetField.children) {
              targetField.children = [];
            }
            targetField.children.push(newField);
            this.expandedSections.add(targetField.id);
            console.log('✓ Inserted inside target section');
          }
          break;
      }
    }

    // Update lookup
    this.fieldLookup[newField.id] = newField;
    if (newField.children) {
      newField.children.forEach(child => {
        this.fieldLookup[child.id] = child;
      });
    }

    this.cdr.markForCheck();
    this.clearDragInfo(true);
  }

  getParentContainerId(id: string, fieldsToSearch: FormField[], parentId: string): string | null {
    for (let field of fieldsToSearch) {
      if (field.id === id) return parentId;
      if (field.children && field.children.length > 0) {
        let ret = this.getParentContainerId(id, field.children, field.id);
        if (ret) return ret;
      }
    }
    return null;
  }

  showDragInfo() {
    this.clearDragInfo();
    if (this.dropActionTodo) {
      const elem = this.document.getElementById("node-" + this.dropActionTodo.targetId);
      if (elem) {
        elem.classList.add("drop-" + this.dropActionTodo.action);
      }
    }
  }

  clearDragInfo(dropped = false) {
    if (dropped) {
      this.dropActionTodo = null;
    }
    this.document
      .querySelectorAll(".drop-before")
      .forEach(element => element.classList.remove("drop-before"));
    this.document
      .querySelectorAll(".drop-after")
      .forEach(element => element.classList.remove("drop-after"));
    this.document
      .querySelectorAll(".drop-inside")
      .forEach(element => element.classList.remove("drop-inside"));
  }

  onFieldDropped(event: CdkDragDrop<any>) {
    try {
      // Legacy method - now using drop() instead
      this.drop(event);
    } catch (error) {
      console.error('Error in onFieldDropped:', error);
    }
  }

  handleSectionDrop(event: CdkDragDrop<any>, parentField: FormField, sectionIndex: number) {
    // Legacy method - now using drop() instead
    this.drop(event);
  }

  onMainDropZoneEntered() {
    this.isMainDropZoneActive = true;
  }

  onMainDropZoneExited() {
    this.isMainDropZoneActive = false;
  }

  onSectionDropZoneEntered(fieldId: string) {
    this.activeSectionId = fieldId;
  }

  onSectionDropZoneExited(fieldId: string) {
    if (this.activeSectionId === fieldId) {
      this.activeSectionId = null;
    }
  }

  onChildFieldDropped(event: CdkDragDrop<any>, parentField: FormField) {
    // Legacy method - now using drop() instead
    this.drop(event);
  }

  editField(index: number) {
    this.editingFieldIndex = index;
    const field = this.designedFields[index];
    this.editingFieldData = { ...field };
    this.optionsText = (field.options || []).join(', ');
    this.isEditingField = true;
  }

  saveFieldEdit() {
    if (this.editingFieldData.options) {
      this.editingFieldData.options = this.optionsText.split(',').map(o => o.trim()).filter(o => o);
    }
    if (this.editingFieldIndex >= 0) {
      if (this.editingParentIndex >= 0) {
        const parentField = this.designedFields[this.editingParentIndex];
        if (parentField.children) {
          parentField.children[this.editingFieldIndex] = { ...this.editingFieldData };
        }
      } else {
        this.designedFields[this.editingFieldIndex] = { ...this.editingFieldData };
      }
    }
    this.cancelEdit();
  }

  cancelEdit() {
    this.isEditingField = false;
    this.editingFieldIndex = -1;
    this.editingParentIndex = -1;
    this.editingFieldData = { id: '', type: '', name: '', label: '', required: false };
    this.optionsText = '';
  }

  removeField(index: number) {
    this.designedFields.splice(index, 1);
  }

  generateJSON() {
    const formJSON: FormSection = {
      id: this.formConfig.id,
      formCode: this.formConfig.formCode,
      title: this.formConfig.title,
      type: 'section',
      layout: this.formConfig.layout,
      fields: this.designedFields,
      children: []
    };

    this.generatedJSON = formJSON;
    this.showJSONPreview = true;
    console.log('Generated Form JSON:', formJSON);
  }

  copyJSON() {
    if (this.generatedJSON) {
      this.showJSONPreview = true;
    }
  }

  copyToClipboard() {
    const jsonString = JSON.stringify(this.generatedJSON, null, 2);
    navigator.clipboard.writeText(jsonString).then(() => {
      alert('JSON copied to clipboard!');
    }).catch(() => {
      alert('Failed to copy to clipboard');
    });
  }

  toggleSection(fieldId: string) {
    if (this.expandedSections.has(fieldId)) {
      this.expandedSections.delete(fieldId);
    } else {
      this.expandedSections.add(fieldId);
    }
  }

  editChildField(parentIndex: number, childIndex: number) {
    const parentField = this.designedFields[parentIndex];
    if (!parentField.children) return;
    
    const childField = parentField.children[childIndex];
    this.editingFieldData = { ...childField };
    this.optionsText = (childField.options || []).join(', ');
    this.editingFieldIndex = childIndex;
    this.editingParentIndex = parentIndex;
    this.isEditingField = true;
  }

  removeChildField(parentIndex: number, childIndex: number) {
    const parentField = this.designedFields[parentIndex];
    if (parentField.children) {
      parentField.children.splice(childIndex, 1);
    }
  }
}
