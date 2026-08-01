import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { EnvService } from '../../services/EnvService';
import { UtilityHelperService } from '../../utils/UtilityHelper.service';

@Component({
  selector: 'app-mobile-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  template: `
    <div class="min-h-screen bg-gray-50 flex flex-col">
      <!-- Header -->
      <div class="bg-blue-600 text-white px-4 py-3 flex items-center gap-3 shadow">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
        </svg>
        <span class="font-semibold text-lg">{{ formTitle || 'Mobile Form' }}</span>
      </div>

      <!-- Loading -->
      <div *ngIf="isLoading" class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <div class="inline-block w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
          <p class="text-gray-500 text-sm">Loading form...</p>
        </div>
      </div>

      <!-- Error -->
      <div *ngIf="!isLoading && errorMessage" class="flex-1 flex items-center justify-center p-6">
        <div class="bg-red-50 border border-red-200 text-red-700 rounded-lg p-5 text-center max-w-sm w-full">
          <svg class="w-8 h-8 mx-auto mb-2 text-red-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <p class="font-medium">{{ errorMessage }}</p>
        </div>
      </div>

      <!-- Success -->
      <div *ngIf="!isLoading && submitted" class="flex-1 flex items-center justify-center p-6">
        <div class="bg-green-50 border border-green-200 text-green-700 rounded-lg p-6 text-center max-w-sm w-full">
          <svg class="w-12 h-12 mx-auto mb-3 text-green-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <p class="text-lg font-semibold mb-1">Form Submitted!</p>
          <p class="text-sm text-green-600">Your data has been saved successfully.</p>
        </div>
      </div>

      <!-- QR Secret Key Verification Screen -->
      <div *ngIf="!isLoading && !errorMessage && !submitted && !licenseCodeVerified" class="flex-1 p-4 max-w-lg mx-auto w-full flex flex-col justify-center">
        <div class="bg-white rounded-lg shadow-md p-6 space-y-4">
          <div class="text-center">
            <svg class="w-16 h-16 mx-auto mb-3 text-blue-600" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            <h2 class="text-2xl font-bold text-gray-800 mb-1">Verify Secret Key</h2>
            <p class="text-gray-500 text-sm">Enter your QR secret key to proceed</p>
          </div>
          
          <div class="space-y-3">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">QR Secret Key</label>
              <input type="text" 
                [(ngModel)]="licenseCodeInput" 
                placeholder="Enter your QR secret key"
                (keyup.enter)="verifyLicenseCode()"
                class="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                [disabled]="isVerifying" />
            </div>
            
            <button type="button" 
              (click)="verifyLicenseCode()"
              [disabled]="isVerifying || !licenseCodeInput.trim()"
              class="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2.5 rounded-lg transition text-sm flex items-center justify-center gap-2">
              <div *ngIf="isVerifying" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>{{ isVerifying ? 'Verifying...' : 'Verify Secret Key' }}</span>
            </button>
          </div>
          
          <p *ngIf="licenseCodeError" class="text-xs text-red-500 bg-red-50 border border-red-200 rounded-lg p-3 text-center">
            {{ licenseCodeError }}
          </p>
        </div>
      </div>

      <!-- Form -->
      <div *ngIf="!isLoading && !errorMessage && !submitted && schema && form && licenseCodeVerified" class="flex-1 p-4 max-w-lg mx-auto w-full">
        <form [formGroup]="form" (ngSubmit)="submitForm()">  
          <input id="barcodeCaptureInput" type="file" accept="image/*" capture="environment" class="hidden"
            (change)="onBarcodeCaptureSelected($event)" />

          <ng-container *ngFor="let field of flatFields">
            <ng-container *ngIf="field.isVisible !== false">

              <!-- Section header -->
              <div *ngIf="field.type === 'section'" class="mt-4 mb-2">
                <h3 class="font-semibold text-gray-700 border-b border-gray-200 pb-1">{{ field.label }}</h3>
              </div>

              <!-- Regular fields -->
              <div *ngIf="field.type !== 'section'" class="mb-4">
                <label *ngIf="!isLabelLessType(field.type)" class="block text-sm font-medium text-gray-700 mb-1">
                  {{ field.label }}
                  <span *ngIf="field.isRequired" class="text-red-500 ml-0.5">*</span>
                </label>

                <!-- Heading -->
                <h3 *ngIf="field.type === 'heading'" class="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-1">
                  {{ field.label }}
                </h3>

                <!-- Text-like inputs -->
                <input *ngIf="isTextType(field.type)"
                  [type]="htmlInputType(field.type)"
                  [formControlName]="field.name"
                  [placeholder]="field.placeholder || field.label || ''"
                  class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  [class.border-red-400]="isInvalid(field.name)" />

                <!-- Textarea -->
                <textarea *ngIf="field.type === 'textarea'"
                  [formControlName]="field.name"
                  [placeholder]="field.placeholder || field.label || ''"
                  rows="3"
                  class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  [class.border-red-400]="isInvalid(field.name)"></textarea>

                <!-- Select -->
                <select *ngIf="field.type === 'select'"
                  [formControlName]="field.name"
                  class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  [class.border-red-400]="isInvalid(field.name)">
                  <option value="">-- Select --</option>
                  <option *ngFor="let opt of field.optionItems" [value]="opt.value">{{ opt.text }}</option>
                </select>

                <!-- Checkbox -->
                <div *ngIf="field.type === 'checkbox'" class="flex items-center gap-2 mt-1">
                  <input type="checkbox" [formControlName]="field.name"
                    class="w-4 h-4 accent-blue-600 cursor-pointer" />
                  <span class="text-sm text-gray-600">{{ field.label }}</span>
                </div>

                <!-- Toggle -->
                <div *ngIf="field.type === 'toggle'" class="flex items-center gap-2 mt-1">
                  <input type="checkbox" [formControlName]="field.name"
                    class="w-4 h-4 accent-blue-600 cursor-pointer" />
                  <span class="text-sm text-gray-600">{{ field.label }}</span>
                </div>

                <!-- Radio -->
                <div *ngIf="field.type === 'radio'" class="space-y-1 mt-1">
                  <label *ngFor="let opt of field.optionItems" class="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="radio" [formControlName]="field.name" [value]="opt.value"
                      class="w-4 h-4 accent-blue-600" />
                    {{ opt.text }}
                  </label>
                </div>

                <!-- Range -->
                <div *ngIf="field.type === 'range'" class="mt-1">
                  <input type="range" [formControlName]="field.name"
                    [min]="field.min ?? 0" [max]="field.max ?? 100"
                    class="w-full accent-blue-600" />
                  <div class="text-xs text-gray-500 text-right">{{ form.get(field.name)?.value }}</div>
                </div>

                <!-- Multi-Select (checkboxes) -->
                <div *ngIf="field.type === 'multiselect'" class="space-y-2 mt-1">
                  <label *ngFor="let opt of field.optionItems" class="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox"
                      [formControlName]="field.name + '_' + sanitizeKey(opt.value)"
                      class="w-4 h-4 accent-blue-600 cursor-pointer" />
                    {{ opt.text }}
                  </label>
                </div>

                <!-- File Upload -->
                <div *ngIf="field.type === 'file'" class="mt-1">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/>
                    </svg>
                    <span class="text-sm text-gray-500">
                      {{ fileNames[field.name] || 'Tap to select file' }}
                    </span>
                    <input type="file" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                  <p *ngIf="fileUploadStatus[field.name]" class="text-xs mt-1"
                    [class.text-green-600]="fileUploadStatus[field.name] === 'uploaded'"
                    [class.text-blue-500]="fileUploadStatus[field.name] === 'uploading'"
                    [class.text-red-500]="fileUploadStatus[field.name] === 'error'">
                    {{ fileUploadStatus[field.name] === 'uploaded' ? '✓ Uploaded' : fileUploadStatus[field.name] === 'uploading' ? 'Uploading...' : 'Upload failed' }}
                  </p>
                  <!-- Existing files -->
                  <div *ngIf="existingFiles[field.name]?.length" class="mt-2 space-y-1">
                    <p class="text-xs font-medium text-gray-500">Existing files:</p>
                    <div *ngFor="let doc of existingFiles[field.name]"
                      class="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
                      <span class="text-lg">{{ getFileIcon(doc) }}</span>
                      <span class="flex-1 text-xs text-gray-700 truncate">{{ getDocName(doc) }}</span>
                      <a [href]="getDocLink(doc)" target="_blank"
                        class="text-blue-600 text-xs font-medium shrink-0">View</a>
                    </div>
                  </div>
                </div>

                <!-- Photo with Comment -->
                <div *ngIf="field.type === 'photowithcomment'" class="mt-1 space-y-2">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
                      <path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
                    </svg>
                    <span class="text-sm text-gray-500">{{ fileNames[field.name] || 'Tap to take photo' }}</span>
                    <input type="file" accept="image/*" capture="environment" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                  <p *ngIf="fileUploadStatus[field.name]" class="text-xs"
                    [class.text-green-600]="fileUploadStatus[field.name] === 'uploaded'"
                    [class.text-blue-500]="fileUploadStatus[field.name] === 'uploading'"
                    [class.text-red-500]="fileUploadStatus[field.name] === 'error'">
                    {{ fileUploadStatus[field.name] === 'uploaded' ? '✓ Uploaded' : fileUploadStatus[field.name] === 'uploading' ? 'Uploading...' : 'Upload failed' }}
                  </p>
                  <textarea [formControlName]="field.name + '_comment'"
                    placeholder="Comment"
                    rows="2"
                    class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
                  <!-- Existing files -->
                  <div *ngIf="existingFiles[field.name]?.length" class="space-y-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p class="text-xs font-semibold text-gray-600">Existing photos:</p>
                    <div *ngFor="let doc of existingFiles[field.name]"
                      class="bg-white border border-gray-200 rounded-lg px-3 py-2 space-y-1">
                      <div class="flex items-center gap-2">
                        <span class="text-lg">{{ getFileIcon(doc) }}</span>
                        <span class="flex-1 text-xs text-gray-700 truncate">{{ getDocName(doc) }}</span>
                        <a [href]="getDocLink(doc)" target="_blank"
                          class="text-blue-600 text-xs font-medium shrink-0">View</a>
                      </div>
                      <div class="flex flex-col gap-1 mt-1">
                        <label class="text-xs text-gray-400 font-medium">💬 Comment:</label>
                        <textarea rows="2" placeholder="Add comment..."
                          class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                          [value]="getDocMeta(doc, 'FileComment')"
                          (blur)="saveDocumentMeta(doc, 'FileComment', $event)"></textarea>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Document with Expiration (Photo with Doc Expiration) -->
                <div *ngIf="field.type === 'documentwithexpiration' || field.type === 'photowithdocexpiration'" class="mt-1 space-y-2">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                    </svg>
                    <span class="text-sm text-gray-500">{{ fileNames[field.name] || 'Tap to select document' }}</span>
                    <input type="file" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                  <p *ngIf="fileUploadStatus[field.name]" class="text-xs"
                    [class.text-green-600]="fileUploadStatus[field.name] === 'uploaded'"
                    [class.text-blue-500]="fileUploadStatus[field.name] === 'uploading'"
                    [class.text-red-500]="fileUploadStatus[field.name] === 'error'">
                    {{ fileUploadStatus[field.name] === 'uploaded' ? '✓ Uploaded' : fileUploadStatus[field.name] === 'uploading' ? 'Uploading...' : 'Upload failed' }}
                  </p>
                  <!-- Existing files -->
                  <div *ngIf="existingFiles[field.name]?.length" class="space-y-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p class="text-xs font-semibold text-gray-600">Existing documents:</p>
                    <div *ngFor="let doc of existingFiles[field.name]"
                      class="bg-white border border-gray-200 rounded-lg px-3 py-2 space-y-1">
                      <div class="flex items-center gap-2">
                        <span class="text-lg">{{ getFileIcon(doc) }}</span>
                        <span class="flex-1 text-xs text-gray-700 truncate">{{ getDocName(doc) }}</span>
                        <a [href]="getDocLink(doc)" target="_blank"
                          class="text-blue-600 text-xs font-medium shrink-0">View</a>
                      </div>
                      <div class="grid grid-cols-2 gap-2 mt-1">
                        <div>
                          <label class="text-xs text-gray-400 font-medium block mb-0.5">📅 From:</label>
                          <input type="date"
                            class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                            [value]="getDocMetaDate(doc, 'FromDate')"
                            (blur)="saveDocumentMeta(doc, 'FromDate', $event)" />
                        </div>
                        <div>
                          <label class="text-xs text-gray-400 font-medium block mb-0.5">📅 To:</label>
                          <input type="date"
                            class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                            [value]="getDocMetaDate(doc, 'ToDate')"
                            (blur)="saveDocumentMeta(doc, 'ToDate', $event)" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="text-xs text-gray-500 mb-1 block">From Date</label>
                      <input type="date" [formControlName]="field.name + '_from_date'"
                        class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label class="text-xs text-gray-500 mb-1 block">To Date</label>
                      <input type="date" [formControlName]="field.name + '_to_date'"
                        class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                </div>

                <!-- Document with Expiration and Remark -->
                <div *ngIf="field.type === 'documentwithexpirationandremarknote'" class="mt-1 space-y-2">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                    </svg>
                    <span class="text-sm text-gray-500">{{ fileNames[field.name] || 'Tap to select document' }}</span>
                    <input type="file" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                  <p *ngIf="fileUploadStatus[field.name]" class="text-xs"
                    [class.text-green-600]="fileUploadStatus[field.name] === 'uploaded'"
                    [class.text-blue-500]="fileUploadStatus[field.name] === 'uploading'"
                    [class.text-red-500]="fileUploadStatus[field.name] === 'error'">
                    {{ fileUploadStatus[field.name] === 'uploaded' ? '✓ Uploaded' : fileUploadStatus[field.name] === 'uploading' ? 'Uploading...' : 'Upload failed' }}
                  </p>
                  <!-- Existing files -->
                  <div *ngIf="existingFiles[field.name]?.length" class="space-y-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p class="text-xs font-semibold text-gray-600">Existing documents:</p>
                    <div *ngFor="let doc of existingFiles[field.name]"
                      class="bg-white border border-gray-200 rounded-lg px-3 py-2 space-y-1">
                      <div class="flex items-center gap-2">
                        <span class="text-lg">{{ getFileIcon(doc) }}</span>
                        <span class="flex-1 text-xs text-gray-700 truncate">{{ getDocName(doc) }}</span>
                        <a [href]="getDocLink(doc)" target="_blank"
                          class="text-blue-600 text-xs font-medium shrink-0">View</a>
                      </div>
                      <div class="grid grid-cols-2 gap-2 mt-1">
                        <div>
                          <label class="text-xs text-gray-400 font-medium block mb-0.5">📅 From:</label>
                          <input type="date"
                            class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                            [value]="getDocMetaDate(doc, 'FromDate')"
                            (blur)="saveDocumentMeta(doc, 'FromDate', $event)" />
                        </div>
                        <div>
                          <label class="text-xs text-gray-400 font-medium block mb-0.5">📅 To:</label>
                          <input type="date"
                            class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                            [value]="getDocMetaDate(doc, 'ToDate')"
                            (blur)="saveDocumentMeta(doc, 'ToDate', $event)" />
                        </div>
                      </div>
                      <div class="flex flex-col gap-1 mt-1">
                        <label class="text-xs text-gray-400 font-medium">📝 Remark:</label>
                        <textarea rows="2" placeholder="Add remark..."
                          class="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                          [value]="getDocMeta(doc, 'RemarkNote')"
                          (blur)="saveDocumentMeta(doc, 'RemarkNote', $event)"></textarea>
                      </div>
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="text-xs text-gray-500 mb-1 block">From Date</label>
                      <input type="date" [formControlName]="field.name + '_from_date'"
                        class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label class="text-xs text-gray-500 mb-1 block">To Date</label>
                      <input type="date" [formControlName]="field.name + '_to_date'"
                        class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <textarea [formControlName]="field.name + '_remark'"
                    placeholder="Remark"
                    rows="2"
                    class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
                </div>

                <!-- Hidden -->
                <input *ngIf="field.type === 'hidden'" type="hidden" [formControlName]="field.name" />

                <!-- Color Picker -->
                <div *ngIf="field.type === 'colorpicker'" class="flex items-center gap-3">
                  <input type="color"
                    [formControlName]="field.name"
                    class="w-12 h-10 rounded border border-gray-300 bg-white" />
                  <input type="text"
                    [value]="form.get(field.name)?.value || ''"
                    (input)="setControlValue(field.name, $event)"
                    placeholder="#000000"
                    class="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>

                <!-- Currency -->
                <div *ngIf="field.type === 'currency'" class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">{{ getCurrencySymbol(field) }}</span>
                  <input type="number"
                    step="0.01"
                    [formControlName]="field.name"
                    [placeholder]="field.placeholder || field.label || '0.00'"
                    class="w-full border border-gray-300 rounded-lg pl-8 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    [class.border-red-400]="isInvalid(field.name)" />
                </div>

                <!-- OTP -->
                <div *ngIf="field.type === 'otp'" class="flex gap-2">
                  <input *ngFor="let i of getOtpIndexes(field); let idx = index"
                    type="text"
                    inputmode="numeric"
                    maxlength="1"
                    [value]="getOtpValue(field.name, idx)"
                    (input)="onOtpInput(field.name, idx, $event)"
                    class="w-10 h-11 text-center border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>

                <!-- Duration -->
                <div *ngIf="field.type === 'duration'" class="grid grid-cols-3 gap-2">
                  <div>
                    <label class="text-xs text-gray-500 mb-1 block">Hours</label>
                    <input type="number" min="0"
                      [formControlName]="field.name + '_h'"
                      (input)="onDurationPartChanged(field.name)"
                      class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label class="text-xs text-gray-500 mb-1 block">Minutes</label>
                    <input type="number" min="0" max="59"
                      [formControlName]="field.name + '_m'"
                      (input)="onDurationPartChanged(field.name)"
                      class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label class="text-xs text-gray-500 mb-1 block">Seconds</label>
                    <input type="number" min="0" max="59"
                      [formControlName]="field.name + '_s'"
                      (input)="onDurationPartChanged(field.name)"
                      class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                <!-- Date Range -->
                <div *ngIf="field.type === 'daterange'" class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="text-xs text-gray-500 mb-1 block">From</label>
                    <input type="date" [formControlName]="field.name + '_from'"
                      (change)="onDateRangeChanged(field.name)"
                      class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label class="text-xs text-gray-500 mb-1 block">To</label>
                    <input type="date" [formControlName]="field.name + '_to'"
                      (change)="onDateRangeChanged(field.name)"
                      class="w-full border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                <!-- Tags -->
                <div *ngIf="field.type === 'tags'" class="space-y-2">
                  <div class="flex flex-wrap gap-2" *ngIf="getTags(field.name).length">
                    <span *ngFor="let tag of getTags(field.name)"
                      class="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
                      {{ tag }}
                      <button type="button" (click)="removeTag(field.name, tag)" class="text-blue-700">x</button>
                    </span>
                  </div>
                  <div class="flex gap-2">
                    <input type="text"
                      [formControlName]="field.name + '_tag_input'"
                      [placeholder]="field.placeholder || 'Add a tag'"
                      (keydown.enter)="addTagFromInput(field.name, $event)"
                      class="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <button type="button" (click)="addTagFromInput(field.name)"
                      class="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm">Add</button>
                  </div>
                </div>

                <!-- Rating -->
                <div *ngIf="field.type === 'rating'" class="flex items-center gap-1 mt-1">
                  <button type="button" *ngFor="let star of getRatingValues(field)"
                    (click)="setRating(field.name, star)"
                    class="text-2xl leading-none"
                    [class.text-amber-500]="(form.get(field.name)?.value || 0) >= star"
                    [class.text-gray-300]="(form.get(field.name)?.value || 0) < star">★</button>
                </div>

                <!-- Button Group -->
                <div *ngIf="field.type === 'buttongroup'" class="flex flex-wrap gap-2">
                  <button type="button"
                    *ngFor="let opt of getOptions(field)"
                    (click)="setControlValue(field.name, opt.value)"
                    class="px-3 py-2 rounded-lg border text-sm"
                    [class.bg-blue-600]="form.get(field.name)?.value == opt.value"
                    [class.text-white]="form.get(field.name)?.value == opt.value"
                    [class.border-blue-600]="form.get(field.name)?.value == opt.value"
                    [class.border-gray-300]="form.get(field.name)?.value != opt.value">
                    {{ opt.text }}
                  </button>
                </div>

                <!-- Card Select -->
                <div *ngIf="field.type === 'cardselect'" class="grid grid-cols-2 gap-2">
                  <button type="button" *ngFor="let opt of getOptions(field)"
                    (click)="setControlValue(field.name, opt.value)"
                    class="text-left border rounded-lg p-3"
                    [class.border-blue-500]="form.get(field.name)?.value == opt.value"
                    [class.bg-blue-50]="form.get(field.name)?.value == opt.value"
                    [class.border-gray-300]="form.get(field.name)?.value != opt.value">
                    <div class="text-sm font-medium text-gray-800">{{ opt.text }}</div>
                    <div *ngIf="opt.description" class="text-xs text-gray-500 mt-1">{{ opt.description }}</div>
                  </button>
                </div>

                <!-- Autocomplete -->
                <div *ngIf="field.type === 'autocomplete'" class="space-y-2">
                  <input type="text"
                    [formControlName]="field.name"
                    [attr.list]="'ac_' + field.name"
                    [placeholder]="field.placeholder || field.label || ''"
                    class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <datalist [id]="'ac_' + field.name">
                    <option *ngFor="let opt of getOptions(field)" [value]="opt.value">{{ opt.text }}</option>
                  </datalist>
                </div>

                <!-- Cascade Select -->
                <div *ngIf="field.type === 'cascadeselect'" class="grid grid-cols-2 gap-2">
                  <select [formControlName]="field.name + '_parent'"
                    (change)="onCascadeParentChange(field)"
                    class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Parent --</option>
                    <option *ngFor="let p of getCascadeParents(field)" [value]="p.value">{{ p.text }}</option>
                  </select>
                  <select [formControlName]="field.name"
                    class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Child --</option>
                    <option *ngFor="let c of getCascadeChildren(field)" [value]="c.value">{{ c.text }}</option>
                  </select>
                </div>

                <!-- Formula -->
                <input *ngIf="field.type === 'formula'"
                  type="text"
                  [formControlName]="field.name"
                  [attr.readonly]="true"
                  class="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-gray-100 text-gray-700" />

                <!-- Counter -->
                <div *ngIf="field.type === 'counter'" class="flex items-center gap-3">
                  <button type="button" (click)="decrementCounter(field.name)"
                    class="w-10 h-10 rounded-lg border border-gray-300 text-lg">-</button>
                  <input type="number" [formControlName]="field.name"
                    class="w-24 border border-gray-300 rounded-lg px-3 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <button type="button" (click)="incrementCounter(field.name)"
                    class="w-10 h-10 rounded-lg border border-gray-300 text-lg">+</button>
                </div>

                <!-- QR Code Display -->
                <div *ngIf="field.type === 'qrcodedisplay'" class="flex flex-col items-center gap-2">
                  <img [src]="getQrImageUrl(form.get(field.name)?.value || '')" alt="QR"
                    class="w-28 h-28 border border-gray-200 rounded-lg bg-white p-1" />
                  <p class="text-xs text-gray-500 break-all text-center">{{ form.get(field.name)?.value || '' }}</p>
                </div>

                <!-- Status Badge -->
                <div *ngIf="field.type === 'statusbadge'" class="flex flex-wrap gap-2">
                  <button type="button" *ngFor="let opt of getStatusOptions(field)"
                    (click)="setControlValue(field.name, opt.value)"
                    class="px-3 py-1.5 rounded-full border text-xs font-medium"
                    [class.bg-blue-600]="form.get(field.name)?.value == opt.value"
                    [class.text-white]="form.get(field.name)?.value == opt.value"
                    [class.border-blue-600]="form.get(field.name)?.value == opt.value"
                    [class.border-gray-300]="form.get(field.name)?.value != opt.value">
                    {{ opt.text }}
                  </button>
                </div>

                <!-- Matrix -->
                <div *ngIf="isFieldType(field, 'matrix')" class="space-y-2">
                  <div class="flex flex-wrap gap-2">
                    <button type="button"
                      (click)="addMatrixRow(field)"
                      class="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium bg-white text-gray-700">
                      + Add Row
                    </button>
                    <button type="button"
                      (click)="addMatrixColumn(field)"
                      class="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium bg-white text-gray-700">
                      + Add Column
                    </button>
                    <button type="button"
                      (click)="removeMatrixRow(field)"
                      [disabled]="getMatrixData(field).length <= 1"
                      class="px-3 py-1.5 rounded-lg border border-red-300 text-xs font-medium bg-white text-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
                      - Remove Row
                    </button>
                    <button type="button"
                      (click)="removeMatrixColumn(field)"
                      [disabled]="(getMatrixData(field)[0]?.length || 0) <= 1"
                      class="px-3 py-1.5 rounded-lg border border-red-300 text-xs font-medium bg-white text-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
                      - Remove Column
                    </button>
                  </div>

                  <div class="overflow-x-auto border border-gray-200 rounded-lg">
                  <table class="min-w-full text-xs">
                    <thead class="bg-gray-50">
                      <tr>
                        <th class="p-2 text-left text-gray-500 w-12">#</th>
                        <th *ngFor="let col of getMatrixColHeaders(field); let c = index" class="p-2 text-left text-gray-500 min-w-24">
                          <input type="text"
                            [value]="col"
                            (blur)="onMatrixHeaderBlur($event, field, c)"
                            [placeholder]="'Col ' + (c + 1)"
                            class="w-full border border-gray-300 rounded px-2 py-1 text-xs font-medium bg-white focus:outline-none focus:ring-1 focus:ring-blue-400" />
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr *ngFor="let row of getMatrixData(field); let r = index" class="border-t border-gray-100">
                        <td class="p-2 text-gray-700">{{ r + 1 }}</td>
                        <td *ngFor="let cell of row; let c = index; trackBy: trackByIndex" class="p-2">
                          <input type="text"
                            [value]="matrixData[field.name][r][c]"
                            (input)="onMatrixCellChange($event, field.name, r, c)"
                            class="w-20 border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                </div>

                <!-- Progress Bar -->
                <div *ngIf="field.type === 'progressbar'" class="space-y-1">
                  <div class="w-full h-3 rounded-full bg-gray-200 overflow-hidden">
                    <div class="h-full bg-blue-600 transition-all"
                      [style.width.%]="toNumber(form.get(field.name)?.value)"></div>
                  </div>
                  <p class="text-xs text-gray-500 text-right">{{ toNumber(form.get(field.name)?.value) }}%</p>
                </div>

                <!-- Voice Input -->
                <div *ngIf="field.type === 'voiceinput'" class="flex gap-2">
                  <input type="text" [formControlName]="field.name"
                    class="flex-1 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <button type="button" (click)="startVoiceInput(field.name)"
                    class="px-3 py-2 rounded-lg border border-gray-300 text-sm">Mic</button>
                </div>

                <!-- Barcode Scanner -->
                <div *ngIf="field.type === 'barcodescanner'" class="space-y-2">
                  <div class="flex gap-2">
                    <input type="text" [formControlName]="field.name"
                      placeholder="Scan or enter barcode"
                      class="flex-1 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <button type="button" (click)="openBarcodeCamera(field.name)"
                      class="px-3 py-2 rounded-lg border border-gray-300 text-sm">Scan</button>
                  </div>
                </div>

                <!-- Signature -->
                <div *ngIf="isFieldType(field, 'signature')" class="space-y-2">
                  <canvas [id]="'sig_' + field.name"
                    class="w-full h-36 border border-gray-300 rounded-lg bg-white touch-none"
                    (pointerdown)="startSignature(field.name, $event)"
                    (pointermove)="moveSignature(field.name, $event)"
                    (pointerup)="endSignature(field.name)"
                    (pointerleave)="endSignature(field.name)"
                    (touchstart)="startSignature(field.name, $event)"
                    (touchmove)="moveSignature(field.name, $event)"
                    (touchend)="endSignature(field.name)"
                    (touchcancel)="endSignature(field.name)"></canvas>
                  <div class="flex justify-end">
                    <button type="button" (click)="clearSignature(field.name)"
                      class="px-3 py-1.5 rounded-lg border border-gray-300 text-xs">Clear</button>
                  </div>
                </div>

                <!-- GPS -->
                <div *ngIf="field.type === 'gps'" class="flex gap-2">
                  <input type="text" [formControlName]="field.name"
                    placeholder="Latitude,Longitude"
                    class="flex-1 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <button type="button" (click)="captureGps(field.name)"
                    class="px-3 py-2 rounded-lg border border-gray-300 text-sm">Use GPS</button>
                </div>

                <!-- Webcam Photo -->
                <div *ngIf="isFieldType(field, 'webcamphoto')" class="mt-1 space-y-2">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <span class="text-sm text-gray-500">{{ fileNames[field.name] || 'Tap to capture photo' }}</span>
                    <input type="file" accept="image/*" capture="environment" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                  <p *ngIf="fileUploadStatus[field.name]" class="text-xs"
                    [class.text-green-600]="fileUploadStatus[field.name] === 'uploaded'"
                    [class.text-blue-500]="fileUploadStatus[field.name] === 'uploading'"
                    [class.text-red-500]="fileUploadStatus[field.name] === 'error'">
                    {{ fileUploadStatus[field.name] === 'uploaded' ? '✓ Uploaded' : fileUploadStatus[field.name] === 'uploading' ? 'Uploading...' : 'Upload failed' }}
                  </p>
                  <div *ngIf="existingFiles[field.name]?.length" class="space-y-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p class="text-xs font-semibold text-gray-600">Existing photos:</p>
                    <div *ngFor="let doc of existingFiles[field.name]"
                      class="bg-white border border-gray-200 rounded-lg px-3 py-2 space-y-1">
                      <div class="flex items-center gap-2">
                        <span class="text-lg">{{ getFileIcon(doc) }}</span>
                        <span class="flex-1 text-xs text-gray-700 truncate">{{ getDocName(doc) }}</span>
                        <a [href]="getDocLink(doc)" target="_blank"
                          class="text-blue-600 text-xs font-medium shrink-0">View</a>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Image Annotation -->
                <div *ngIf="field.type === 'imageannotation'" class="mt-1 space-y-2">
                  <label class="flex items-center gap-2 cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 transition">
                    <span class="text-sm text-gray-500">{{ fileNames[field.name] || 'Tap to upload image' }}</span>
                    <input type="file" accept="image/*" class="hidden" (change)="onFileSelected($event, field.name)" />
                  </label>
                </div>

                <!-- Fallback text for unsupported control -->
                <p *ngIf="isUnsupportedType(field.type)" class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Control {{ field.type }} is not fully supported in mobile yet. Value can still be entered in this field if applicable.
                </p>

                <!-- Validation error -->
                <p *ngIf="isInvalid(field.name)" class="mt-1 text-xs text-red-500">
                  {{ field.errorMessage || (field.label + ' is required') }}
                </p>
              </div>

            </ng-container>
          </ng-container>

          <!-- Submit button -->
          <div class="mt-6 mb-8">
            <button type="submit"
              [disabled]="isSubmitting"
              class="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition text-sm flex items-center justify-center gap-2">
              <div *ngIf="isSubmitting" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>{{ isSubmitting ? 'Submitting...' : 'Submit Form' }}</span>
            </button>
            <p *ngIf="submitErrorMessage" class="mt-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {{ submitErrorMessage }}
            </p>
          </div>
        </form>
      </div>
    </div>
  `
})
export class MobileFormComponent implements OnInit, OnDestroy {
  formCode = '';
  recordId = '';
  userEmail = '';
  qrCode = '';
  formTitle = '';
  schema: any = null;
  form!: FormGroup;
  flatFields: any[] = [];

  isLoading = true;
  isSubmitting = false;
  submitted = false;
  errorMessage = '';
  submitErrorMessage = '';

  // License code verification
  licenseCodeInput = '';
  licenseCode = '';
  secretToken = '';
  licenseCodeVerified = false;
  isVerifying = false;
  licenseCodeError = '';
  
  // Mobile users for select options
  mobileUsersList: any[] = [];

  // File upload tracking
  pendingFiles: { [fieldName: string]: File } = {};
  fileNames: { [fieldName: string]: string } = {};
  imagePreviewUrls: { [fieldName: string]: string } = {};
  fileUploadStatus: { [fieldName: string]: 'uploading' | 'uploaded' | 'error' } = {};
  existingFiles: { [fieldName: string]: any[] } = {};
  uploadedDocumentRecordIds: { [fieldName: string]: string[] } = {};
  private uploadJoinGuid = '';
  private signatureDrawing: { [fieldName: string]: boolean } = {};
  private signatureLastPos: { [fieldName: string]: { x: number; y: number } | null } = {};
  matrixData: { [fieldName: string]: string[][] } = {};
  matrixColHeadersData: { [fieldName: string]: string[] } = {};
  private pendingBarcodeFieldName = '';

  private dataSaveTableName = '';

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private fb: FormBuilder,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.formCode = this.route.snapshot.queryParamMap.get('formCode') || '';
    this.recordId = this.route.snapshot.queryParamMap.get('recordId') || '';
    this.qrCode = (
      this.route.snapshot.queryParamMap.get('qrCode')
      || this.route.snapshot.queryParamMap.get('QRCode')
      || this.route.snapshot.queryParamMap.get('qrcode')
      || ''
    ).trim();

    if (!this.formCode) {
      this.errorMessage = 'No form code provided in the link.';
      this.isLoading = false;
      return;
    }

    try {
      await this.loadFormSchema();
      await this.loadMobileUsers(); // Load users for select options
    } catch (err) {
      console.error('Mobile form init error:', err);
      this.errorMessage = 'Failed to load the form. Please try again.';
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.isLoading = false;
    this.cdr.detectChanges();
  }

  ngOnDestroy(): void {
    Object.values(this.imagePreviewUrls).forEach(url => {
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    });
  }

  /// <summary>
  /// Verify QR secret key entered by user
  /// </summary>
  async verifyLicenseCode(): Promise<void> {
    if (!this.licenseCodeInput.trim()) {
      this.licenseCodeError = 'Please enter a QR secret key';
      this.cdr.detectChanges();
      return;
    }

    this.isVerifying = true;
    this.licenseCodeError = '';
    this.cdr.detectChanges();

    try {
      const url = `${this.envService.siteUrl}/api/MobileUsers/GenerateSecrateKeyToken/${encodeURIComponent(this.licenseCodeInput.trim())}`;
      const response: any = await firstValueFrom(this.http.get<any>(url));

      const isValidRaw = response?.IsValid ?? response?.isValid;
      const isValid = isValidRaw === true || String(isValidRaw).toLowerCase() === 'true';
      const secretToken = String(response?.SecretToken ?? response?.secretToken ?? '').trim();
      const verifiedEmail = String(response?.Email ?? response?.email ?? '').trim();

      if (isValid && secretToken) {
        this.licenseCode = this.licenseCodeInput.trim();
        if (verifiedEmail) {
          this.userEmail = verifiedEmail;
        }
        this.secretToken = secretToken;

        if (!this.schema || !this.form) {
          await this.loadFormSchema();
        }

        this.licenseCodeVerified = true;

        // Prefill record if recordId exists
        if (this.recordId) {
          this.uploadJoinGuid = this.recordId;
          try {
            await this.prefillRecord();
          } catch (err) {
            console.warn('Could not prefill record:', err);
          }
          try {
            await this.loadExistingFiles();
          } catch (err) {
            console.warn('Could not load existing files:', err);
          }
        }

        this.cdr.detectChanges();
      } else {
        this.licenseCodeError = response?.Message || response?.message || 'Invalid or inactive QR secret key';
        this.cdr.detectChanges();
      }
    } catch (err) {
      console.error('Error verifying license code:', err);
      this.licenseCodeError = 'Failed to verify QR secret key. Please try again.';
      this.cdr.detectChanges();
    } finally {
      this.isVerifying = false;
      this.cdr.detectChanges();
    }
  }

  /// <summary>
  /// Load all mobile users for select field options
  /// </summary>
  private async loadMobileUsers(): Promise<void> {
    try {
      const url = `${this.envService.siteUrl}/api/MobileUsers/GetListOfAllMobileUsers`;
      const response: any = await firstValueFrom(this.http.get<any>(url));
      
      if (response?.apiData) {
        this.mobileUsersList = Array.isArray(response.apiData) ? response.apiData : [];
        console.log('Mobile users loaded:', this.mobileUsersList.length);
      }
    } catch (err) {
      console.warn('Could not load mobile users for select options:', err);
      // This is non-blocking - form works without it
    }
  }

  /// <summary>
  /// Populate select fields that reference mobile_users table with user data
  /// </summary>
  private populateSelectOptionsFromMobileUsers(): void {
    if (!this.mobileUsersList || this.mobileUsersList.length === 0) {
      console.warn('Mobile users not loaded, skipping select population');
      return;
    }

    // Find all select fields that should be populated from mobile_users
    this.flatFields.forEach(field => {
      if (field.type !== 'select' && field.type !== 'multiselect') return;

      // Check if this field should be populated from mobile_users
      // Could be identified by field name containing 'user', 'mobile', or a metadata flag
      const fieldNameLower = String(field.name || '').toLowerCase();
      const shouldPopulate = fieldNameLower.includes('user') || 
                            fieldNameLower.includes('mobile') ||
                            fieldNameLower.includes('employee') ||
                            (field.dataSource && String(field.dataSource).toLowerCase().includes('mobile'));

      if (!shouldPopulate) return;

      // Populate options from mobile_users
      const options = this.mobileUsersList.map((user: any) => ({
        text: `${user.FirstName || user.first_name || ''} ${user.LastName || user.last_name || ''}`.trim() || user.Email || user.email || '',
        value: user.RecordId || user.record_id || user.Email || user.email || ''
      }));

      if (options.length > 0) {
        field.optionItems = options;
        console.log(`Populated ${field.name} with ${options.length} mobile users`);
      }
    });
  }

  private async loadFormSchema(): Promise<void> {
    // Use the form-code-specific endpoint — no auth token required (public endpoint).
    const url = `${this.envService.siteUrl}/api/FormCSS/GetFormDesignCssService/${encodeURIComponent(this.formCode)}`;
    const data: any = await firstValueFrom(this.http.get<any[]>(url));
    const list = Array.isArray(data) ? data : [];
    const camelList = this.utilityHelperService.toCamelCaseKeys(list);

    const found = camelList.length > 0 ? camelList[0] : null;

    if (!found) {
      throw new Error(`Form "${this.formCode}" not found.`);
    }

    this.formTitle = found.clientFormName || found.formName || this.formCode;
    this.dataSaveTableName = found.clientFormName || this.formCode;

    // Old mobile links may not carry userEmail. Resolve from form owner metadata.
    if (!this.userEmail) {
      this.userEmail = String(found.createdBy ?? found.created_by ?? found.userEmail ?? found.user_email ?? '').trim();
    }

    const parsed = typeof found.formJson === 'string' ? JSON.parse(found.formJson) : found.formJson;
    this.schema = parsed;
    this.flatFields = this.flattenFields(this.schema);
    
    // Populate select options from mobile users
    this.populateSelectOptionsFromMobileUsers();
    
    this.form = this.buildGroup(this.flatFields);
    this.syncAllFormulas();
  }

  private async prefillRecord(): Promise<void> {
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      FormCode: this.formCode,
      RecordId: this.recordId,
      UserEmail: this.userEmail || ''
    };
    const data: any = await this.callGetByRecord(payload);

    let record: any = null;
    try {
      if (data[0]?.apiData?.JsonData) {
        const parsed = typeof data[0].apiData.JsonData === 'string'
          ? JSON.parse(data[0].apiData.JsonData)
          : data[0].apiData.JsonData;
        record = Array.isArray(parsed) ? parsed[0] : parsed;
      } else if (Array.isArray(data) && data.length) {
        record = data[0].apiData?.[0];
      }
    } catch {
      // prefill is best-effort
    }

    if (record) {
      this.patchFormValues(record);
    }
  }

  async submitForm(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitErrorMessage = '';
    this.isSubmitting = true;
    try {
      // Upload any pending files first
      await this.uploadPendingFiles();

      // Collect form values; resolve multiselect into comma-separated strings
      const rawValues = this.form.value;
      const resolved: any = {};

      this.flatFields.forEach(field => {
        const fieldType = this.fieldType(field);
        if (fieldType === 'section') return;
        const name = field.name;
        if (!name) return;

        if (fieldType === 'multiselect') {
          const selected = (field.optionItems || [])
            .filter((opt: any) => rawValues[`${name}_${this.sanitizeKey(String(opt.value))}`])
            .map((opt: any) => String(opt.value));
          resolved[name] = selected.join(',');
          return;
        }

        if (fieldType === 'daterange') {
          const from = String(rawValues[name + '_from'] || '');
          const to = String(rawValues[name + '_to'] || '');
          resolved[name] = `${from}|${to}`;
          return;
        }

        if (fieldType === 'duration') {
          const h = Number(rawValues[name + '_h'] || 0);
          const m = Number(rawValues[name + '_m'] || 0);
          const s = Number(rawValues[name + '_s'] || 0);
          resolved[name] = (h * 3600) + (m * 60) + s;
          return;
        }

        if (fieldType === 'tags') {
          const tags = this.getTags(name);
          resolved[name] = tags.join(',');
          return;
        }

        if (fieldType === 'matrix') {
          resolved[name] = rawValues[name] || '[]';
          return;
        }

        if (fieldType === 'otp') {
          const len = this.getOtpLength(field);
          const parts = Array.from({ length: len }, (_, idx) => String(rawValues[`${name}_otp_${idx}`] || ''));
          resolved[name] = parts.join('');
          return;
        }

        // Include main field and any sub-controls
        if (Object.prototype.hasOwnProperty.call(rawValues, name)) {
          resolved[name] = rawValues[name] ?? '';
        }
        ['_comment', '_from_date', '_to_date', '_remark', '_from', '_to', '_h', '_m', '_s'].forEach(suffix => {
          const subKey = name + suffix;
          if (Object.prototype.hasOwnProperty.call(rawValues, subKey)) {
            resolved[subKey] = rawValues[subKey] ?? '';
          }
        });
      });

      const action = this.recordId ? 'UPDATE' : 'INSERT';
      const insertJson = Object.keys(resolved).map(key => ({ key, value: resolved[key] }));

      const payload = {
        TableName: this.dataSaveTableName,
        Action: action,
        RecordId: this.recordId || null,
        JsonData: JSON.stringify(insertJson),
        ClientCode: null,
        FormCode: this.formCode,
        UserEmail: this.userEmail || '',
        LicenseCode: null,
        QrSecrateKey: this.licenseCode || '',
        SecretToken: this.secretToken || '',
        QRCode: this.qrCode || '',
        CreatedBy: this.userEmail || '',
        FromDate: null,
        ToDate: null
      };

      const data: any = await firstValueFrom(
        this.http.post<any>(`${this.envService.siteUrl}/api/FormOperations/MobileExecuteOperation`, payload)
      );

      if (data[0]?.apiData?.Result?.includes('Success')) {
        const resultGuid = data[0]?.apiData?.ResultGuid;
        if (!this.recordId && resultGuid) {
          this.recordId = String(resultGuid);
          this.uploadJoinGuid = this.recordId;
        }
        this.submitted = true;
      } else {
        const resultMessage = String(data?.[0]?.apiData?.ResultMessage || '').trim();
        this.submitErrorMessage = resultMessage || 'Submission failed. Please try again.';
      }
    } catch (err) {
      console.error('Mobile form submit error:', err);
      this.submitErrorMessage = 'Submission failed. Please try again.';
    } finally {
      this.isSubmitting = false;
      this.cdr.detectChanges();
    }
  }

  onFileSelected(event: Event, fieldName: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const oldUrl = this.imagePreviewUrls[fieldName];
    if (oldUrl && oldUrl.startsWith('blob:')) {
      URL.revokeObjectURL(oldUrl);
    }
    this.pendingFiles[fieldName] = file;
    this.fileNames[fieldName] = file.name;
    if (file.type.startsWith('image/')) {
      this.imagePreviewUrls[fieldName] = URL.createObjectURL(file);
    } else {
      delete this.imagePreviewUrls[fieldName];
    }
    delete this.fileUploadStatus[fieldName];
    this.cdr.detectChanges();
  }

  private async uploadPendingFiles(): Promise<void> {
    const uploadUrl = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;
    const NEW_RECORD_GUID = '00000000-0000-0000-0000-000000000001';

    for (const fieldName of Object.keys(this.pendingFiles)) {
      const recordIdForUpload = this.recordId || this.uploadJoinGuid || NEW_RECORD_GUID;
      const file = this.pendingFiles[fieldName];
      this.fileUploadStatus[fieldName] = 'uploading';
      this.cdr.detectChanges();
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('FormCode', this.formCode);
        formData.append('UserEmail', this.userEmail || '');
        formData.append('RecordId', recordIdForUpload);
        formData.append('FileUploadColumnName', fieldName);
        formData.append('RecordGuid', this.recordId || NEW_RECORD_GUID);

        const response: any = await firstValueFrom(this.http.post<any>(uploadUrl, formData));
        if (response?.uploadStatus === 'Success' || response?.UploadStatus === 'Success') {
          const joinGuid = response.recordIdForTableJoin || response.RecordIdForTableJoin || '';
          const docRecordId = response.uniqueRecordId || response.UniqueRecordId || '';

          if (!this.recordId && joinGuid) {
            this.uploadJoinGuid = String(joinGuid);
          }

          // Important: backend insert/update logic expects the file field to hold the temp join guid.
          this.form.get(fieldName)?.setValue(joinGuid || recordIdForUpload);

          if (docRecordId) {
            if (!this.uploadedDocumentRecordIds[fieldName]) {
              this.uploadedDocumentRecordIds[fieldName] = [];
            }
            if (!this.uploadedDocumentRecordIds[fieldName].includes(String(docRecordId))) {
              this.uploadedDocumentRecordIds[fieldName].push(String(docRecordId));
            }
          }

          this.fileUploadStatus[fieldName] = 'uploaded';
        } else {
          this.fileUploadStatus[fieldName] = 'error';
        }
      } catch {
        this.fileUploadStatus[fieldName] = 'error';
      }
    }

    await this.applyPendingFileMetadata();
  }

  private async applyPendingFileMetadata(): Promise<void> {
    const fileFields = this.flatFields.filter(f =>
      ['photowithcomment', 'webcamphoto', 'photowithdocexpiration', 'documentwithexpiration', 'documentwithexpirationandremarknote'].includes(String(f.type || '').toLowerCase())
    );

    for (const field of fileFields) {
      const fieldName = field?.name;
      if (!fieldName) continue;

      const docIds = this.uploadedDocumentRecordIds[fieldName] || [];
      if (!docIds.length) continue;

      const fileComment = String(this.form.get(fieldName + '_comment')?.value || '').trim();
      const fromDate = String(this.form.get(fieldName + '_from_date')?.value || '').trim();
      const toDate = String(this.form.get(fieldName + '_to_date')?.value || '').trim();
      const remarkNote = String(this.form.get(fieldName + '_remark')?.value || '').trim();
      const isWebcamPhoto = this.fieldType(field) === 'webcamphoto';

      for (const docId of docIds) {
        if (!isWebcamPhoto && fileComment) {
          await this.saveDocumentMetaByRecordId(docId, 'FileComment', fileComment);
        }
        if (fromDate) {
          await this.saveDocumentMetaByRecordId(docId, 'FromDate', fromDate);
        }
        if (toDate) {
          await this.saveDocumentMetaByRecordId(docId, 'ToDate', toDate);
        }
        if (remarkNote) {
          await this.saveDocumentMetaByRecordId(docId, 'RemarkNote', remarkNote);
        }
      }
    }
  }

  private async saveDocumentMetaByRecordId(recordId: string, metaKey: string, value: string): Promise<void> {
    if (!recordId || !value) return;
    const url = `${this.envService.siteUrl}/api/FileUpload/SavePhotoComment/${encodeURIComponent(String(recordId))}/${metaKey}/${encodeURIComponent(value)}`;
    try {
      await firstValueFrom(this.http.post(url, {}, { responseType: 'text' }));
    } catch (err) {
      console.error(`Failed to save ${metaKey} for document ${recordId}:`, err);
    }
  }

  sanitizeKey(value: string): string {
    return String(value).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
  }

  private async callGetByRecord(payload: any): Promise<any> {
    const qrUrl = `${this.envService.siteUrl}/api/MobileDataOperation/GetByRecordForQr`;
    try {
      return await firstValueFrom(this.http.get<any>(qrUrl, {
        params: {
          tableName: payload.TableName,
          formCode: payload.FormCode,
          recordId: payload.RecordId
        }
      }));
    } catch {
      // fallback to user-email based APIs for backward compatibility
    }

    const newUrl = `${this.envService.siteUrl}/api/MobileDataOperation/GetByRecord`;
    try {
      return await firstValueFrom(this.http.post<any>(newUrl, payload));
    } catch {
      const legacyUrl = `${this.envService.siteUrl}/api/FormOperations/MobileExecuteOperation`;
      const legacyPayload = {
        TableName: payload.TableName,
        Action: 'GETBYRECORDID',
        RecordId: payload.RecordId,
        JsonData: null,
        ClientCode: null,
        FormCode: payload.FormCode,
        UserEmail: payload.UserEmail || '',
        FromDate: null,
        ToDate: null
      };
      return await firstValueFrom(this.http.post<any>(legacyUrl, legacyPayload));
    }
  }

  private async loadExistingFiles(): Promise<void> {
    const fileFieldTypes = new Set(['file', 'photowithcomment', 'photowithdocexpiration', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'webcamphoto', 'imageannotation']);
    const fileFields = this.flatFields.filter(f => fileFieldTypes.has(this.fieldType(f)) && f.name);
    if (!fileFields.length) return;

    const formName = this.dataSaveTableName || this.formCode;
    await Promise.all(fileFields.map(async (field) => {
      try {
        const url = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/${encodeURIComponent(this.formCode)}/${encodeURIComponent(formName)}/${encodeURIComponent(this.recordId)}/${encodeURIComponent(field.name)}`;
        const data: any = await firstValueFrom(this.http.get<any>(url));
        const list = Array.isArray(data?.apidata) ? data.apidata : [];
        if (list.length) {
          this.existingFiles[field.name] = list;
        }
      } catch {
        // silent — no existing files for this field
      }
    }));
    this.cdr.detectChanges();
  }

  getDocName(doc: any): string {
    return doc?.OriginalFileName ?? doc?.originalFileName ?? doc?.AzureFileName ?? doc?.azureFileName ?? 'Document';
  }

  getDocLink(doc: any): string {
    const link = doc?.DownloadLink ?? doc?.downloadLink ?? '';
    if (link) return link;
    const rid = doc?.RecordId ?? doc?.recordId ?? '';
    if (rid) return `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${encodeURIComponent(this.formCode)}/${encodeURIComponent(String(rid))}`;
    return '';
  }

  getFileIcon(doc: any): string {
    const name = this.getDocName(doc).toLowerCase();
    const ext = name.split('.').pop() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return '🖼️';
    if (ext === 'pdf') return '📄';
    if (['doc', 'docx'].includes(ext)) return '📝';
    if (['xls', 'xlsx', 'csv'].includes(ext)) return '📊';
    return '📎';
  }

  formatDate(val: any): string {
    if (!val) return '';
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return String(val);
    }
  }

  getDocMeta(doc: any, key: string): string {
    return String(doc?.[key] ?? doc?.[key.toLowerCase()] ?? '');
  }

  getDocMetaDate(doc: any, key: string): string {
    const val = doc?.[key] ?? doc?.[key.toLowerCase()];
    if (!val) return '';
    const match = String(val).match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
  }

  async saveDocumentMeta(doc: any, metaKey: string, event: Event): Promise<void> {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    const recordId = doc?.RecordId ?? doc?.recordId ?? '';
    if (!recordId) return;
    const url = `${this.envService.siteUrl}/api/FileUpload/SavePhotoComment/${encodeURIComponent(String(recordId))}/${metaKey}/${encodeURIComponent(value)}`;
    try {
      await firstValueFrom(this.http.post(url, {}, { responseType: 'text' }));
      doc[metaKey] = value;
    } catch (err) {
      console.error('Failed to save document meta:', err);
    }
  }

  private flattenFields(schema: any): any[] {
    const result: any[] = [];
    const seen = new Set<string>();

    const makeKey = (field: any): string => `${String(field?.name || '').toLowerCase()}::${String(field?.type || '').toLowerCase()}`;

    const visit = (node: any): void => {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (typeof node !== 'object') return;

      const type = String(node.type || '').toLowerCase();
      if (type === 'section' || type === 'repeater') {
        const sectionKey = makeKey(node);
        if (!seen.has(sectionKey)) {
          result.push(node);
          seen.add(sectionKey);
        }
      }

      if (node.name && type && type !== 'section' && type !== 'repeater') {
        const key = makeKey(node);
        if (!seen.has(key)) {
          result.push(node);
          seen.add(key);
        }
      }

      ['fields', 'children', 'columns', 'rows', 'sections', 'tabs', 'items'].forEach(k => {
        if (Array.isArray(node[k])) {
          node[k].forEach(visit);
        }
      });
    };

    visit(schema);
    return result;
  }

  private buildGroup(fields: any[]): FormGroup {
    const group: any = {};
    (fields || []).forEach((field: any) => {
      const fieldType = this.fieldType(field);

      if (fieldType === 'section' || fieldType === 'repeater') {
        return;
      }
      if (!field.name) return;

      const validators = [];
      if (field.isRequired) validators.push(Validators.required);
      if (fieldType === 'email') validators.push(Validators.email);
      if (field.regexPattern) validators.push(Validators.pattern(field.regexPattern));

      // Multiselect: one boolean control per option
      if (fieldType === 'multiselect') {
        (field.optionItems || []).forEach((opt: any) => {
          const key = `${field.name}_${this.sanitizeKey(String(opt.value))}`;
          group[key] = [false];
        });
        return;
      }

      if (fieldType === 'otp') {
        const len = this.getOtpLength(field);
        for (let i = 0; i < len; i++) {
          group[`${field.name}_otp_${i}`] = [''];
        }
        group[field.name] = ['', validators];
        return;
      }

      if (fieldType === 'duration') {
        group[field.name] = [0, validators];
        group[field.name + '_h'] = [0];
        group[field.name + '_m'] = [0];
        group[field.name + '_s'] = [0];
        return;
      }

      if (fieldType === 'daterange') {
        group[field.name] = ['', validators];
        group[field.name + '_from'] = [''];
        group[field.name + '_to'] = [''];
        return;
      }

      if (fieldType === 'tags') {
        group[field.name] = ['', validators];
        group[field.name + '_tag_input'] = [''];
        return;
      }

      if (fieldType === 'cascadeselect') {
        group[field.name] = ['', validators];
        group[field.name + '_parent'] = [''];
        return;
      }

      if (fieldType === 'matrix') {
        group[field.name] = ['[]', validators];
        return;
      }

      if (fieldType === 'progressbar') {
        group[field.name] = [field.value ?? 0, validators];
        return;
      }

      // File-upload types: main control + sub-controls
      if (['file', 'photowithcomment', 'photowithdocexpiration', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'webcamphoto', 'imageannotation'].includes(fieldType)) {
        group[field.name] = ['', validators]; // stores GUID after upload
        if (fieldType === 'photowithcomment') {
          group[field.name + '_comment'] = [''];
        }
        if (fieldType === 'photowithdocexpiration' || fieldType === 'documentwithexpiration') {
          group[field.name + '_from_date'] = [''];
          group[field.name + '_to_date'] = [''];
        }
        if (fieldType === 'documentwithexpirationandremarknote') {
          group[field.name + '_from_date'] = [''];
          group[field.name + '_to_date'] = [''];
          group[field.name + '_remark'] = [''];
        }
        return;
      }

      group[field.name] = [field.value ?? '', validators];
    });
    return this.fb.group(group);
  }

  private patchFormValues(data: any): void {
    if (!this.form || !data) return;
    const patch: any = {};
    this.flatFields.forEach(field => {
      const fieldType = this.fieldType(field);
      if (fieldType === 'section') return;
      if (fieldType === 'multiselect') {
        const storedValue = String(data[field.name] ?? '').trim();
        const selected = storedValue ? storedValue.split(',').map((v: string) => v.trim()).filter(Boolean) : [];
        (field.optionItems || []).forEach((opt: any) => {
          const key = `${field.name}_${this.sanitizeKey(String(opt.value))}`;
          if (this.form.get(key)) {
            patch[key] = selected.includes(String(opt.value).trim());
          }
        });
        return;
      }

      if (fieldType === 'daterange') {
        const v = String(data[field.name] ?? '');
        const parts = v.split('|');
        patch[field.name] = v;
        patch[field.name + '_from'] = parts[0] || '';
        patch[field.name + '_to'] = parts[1] || '';
        return;
      }

      if (fieldType === 'duration') {
        const total = Number(data[field.name] ?? 0);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        patch[field.name] = total;
        patch[field.name + '_h'] = h;
        patch[field.name + '_m'] = m;
        patch[field.name + '_s'] = s;
        return;
      }

      if (fieldType === 'otp') {
        const otp = String(data[field.name] ?? '');
        patch[field.name] = otp;
        const len = this.getOtpLength(field);
        for (let i = 0; i < len; i++) {
          patch[`${field.name}_otp_${i}`] = otp[i] || '';
        }
        return;
      }

      if (fieldType === 'tags') {
        patch[field.name] = String(data[field.name] ?? '');
        return;
      }

      if (fieldType === 'matrix') {
        delete this.matrixData[field.name];
        delete this.matrixColHeadersData[field.name];
        patch[field.name] = String(data[field.name] ?? '[]');
        return;
      }

      if (field.name && Object.prototype.hasOwnProperty.call(data, field.name)) {
        patch[field.name] = data[field.name] ?? '';
      }

      if (fieldType === 'photowithcomment') {
        patch[field.name + '_comment'] = data[field.name + '_comment'] ?? '';
      }
      if (fieldType === 'photowithdocexpiration' || fieldType === 'documentwithexpiration') {
        patch[field.name + '_from_date'] = data[field.name + '_from_date'] ?? '';
        patch[field.name + '_to_date'] = data[field.name + '_to_date'] ?? '';
      }
      if (fieldType === 'documentwithexpirationandremarknote') {
        patch[field.name + '_from_date'] = data[field.name + '_from_date'] ?? '';
        patch[field.name + '_to_date'] = data[field.name + '_to_date'] ?? '';
        patch[field.name + '_remark'] = data[field.name + '_remark'] ?? '';
      }
    });
    this.form.patchValue(patch);
    setTimeout(() => {
      this.syncAllFormulas();
      this.restoreSignatureValues();
    }, 0);
  }

  isLabelLessType(type: string): boolean {
    return ['heading', 'hidden', 'checkbox', 'toggle'].includes(String(type || '').toLowerCase());
  }

  getOptions(field: any): any[] {
    return Array.isArray(field?.optionItems) ? field.optionItems : [];
  }

  setControlValue(name: string, eventOrValue: any): void {
    const value = eventOrValue && eventOrValue.target
      ? (eventOrValue.target as HTMLInputElement).value
      : eventOrValue;
    this.form.get(name)?.setValue(value);
    this.syncAllFormulas();
  }

  getCurrencySymbol(field: any): string {
    return String(field?.currencySymbol || field?.prefix || 'Rs');
  }

  getOtpLength(field: any): number {
    const len = Number(field?.otpLength ?? field?.length ?? 6);
    return Number.isFinite(len) && len > 0 ? Math.min(len, 8) : 6;
  }

  getOtpIndexes(field: any): number[] {
    return Array.from({ length: this.getOtpLength(field) }, (_, i) => i);
  }

  getOtpValue(fieldName: string, idx: number): string {
    return String(this.form.get(`${fieldName}_otp_${idx}`)?.value || '');
  }

  onOtpInput(fieldName: string, idx: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = String(input.value || '').replace(/\D/g, '').slice(-1);
    this.form.get(`${fieldName}_otp_${idx}`)?.setValue(val);
    const len = this.flatFields.find(f => f?.name === fieldName)?.otpLength || 6;
    const code = Array.from({ length: Number(len) }, (_, i) => String(this.form.get(`${fieldName}_otp_${i}`)?.value || '')).join('');
    this.form.get(fieldName)?.setValue(code);
    if (val && input.nextElementSibling instanceof HTMLInputElement) {
      input.nextElementSibling.focus();
    }
  }

  onDurationPartChanged(fieldName: string): void {
    const h = Number(this.form.get(fieldName + '_h')?.value || 0);
    const m = Number(this.form.get(fieldName + '_m')?.value || 0);
    const s = Number(this.form.get(fieldName + '_s')?.value || 0);
    const total = (h * 3600) + (m * 60) + s;
    this.form.get(fieldName)?.setValue(total);
  }

  onDateRangeChanged(fieldName: string): void {
    const from = String(this.form.get(fieldName + '_from')?.value || '');
    const to = String(this.form.get(fieldName + '_to')?.value || '');
    this.form.get(fieldName)?.setValue(`${from}|${to}`);
  }

  getTags(fieldName: string): string[] {
    const raw = String(this.form.get(fieldName)?.value || '');
    return raw.split(',').map(v => v.trim()).filter(Boolean);
  }

  addTagFromInput(fieldName: string, event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const key = fieldName + '_tag_input';
    const next = String(this.form.get(key)?.value || '').trim();
    if (!next) return;
    const tags = this.getTags(fieldName);
    if (!tags.includes(next)) {
      tags.push(next);
      this.form.get(fieldName)?.setValue(tags.join(','));
    }
    this.form.get(key)?.setValue('');
  }

  removeTag(fieldName: string, tag: string): void {
    const next = this.getTags(fieldName).filter(t => t !== tag);
    this.form.get(fieldName)?.setValue(next.join(','));
  }

  getRatingValues(field: any): number[] {
    const max = Number(field?.max ?? 5);
    return Array.from({ length: Math.max(1, Math.min(max, 10)) }, (_, i) => i + 1);
  }

  setRating(fieldName: string, value: number): void {
    this.form.get(fieldName)?.setValue(value);
  }

  getCascadeParents(field: any): any[] {
    return Array.isArray(field?.optionItems) ? field.optionItems : [];
  }

  onCascadeParentChange(field: any): void {
    const parent = String(this.form.get(field.name + '_parent')?.value || '');
    const children = this.getCascadeChildren(field, parent);
    const current = String(this.form.get(field.name)?.value || '');
    if (!children.some(c => String(c.value) === current)) {
      this.form.get(field.name)?.setValue('');
    }
  }

  getCascadeChildren(field: any, parentOverride?: string): any[] {
    const parent = parentOverride ?? String(this.form.get(field.name + '_parent')?.value || '');
    const items = Array.isArray(field?.optionItems) ? field.optionItems : [];
    const match = items.find((x: any) => String(x?.value) === String(parent) || String(x?.text) === String(parent));
    if (match && Array.isArray(match.children)) return match.children;
    if (Array.isArray(field?.childOptionItems)) return field.childOptionItems;
    return [];
  }

  incrementCounter(fieldName: string): void {
    const v = Number(this.form.get(fieldName)?.value || 0);
    this.form.get(fieldName)?.setValue(v + 1);
    this.syncAllFormulas();
  }

  decrementCounter(fieldName: string): void {
    const v = Number(this.form.get(fieldName)?.value || 0);
    this.form.get(fieldName)?.setValue(v - 1);
    this.syncAllFormulas();
  }

  getQrImageUrl(value: string): string {
    const data = encodeURIComponent(String(value || ''));
    return `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${data}`;
  }

  getStatusOptions(field: any): any[] {
    if (Array.isArray(field?.optionItems) && field.optionItems.length) {
      return field.optionItems;
    }
    return [
      { text: 'Pending', value: 'pending' },
      { text: 'Approved', value: 'approved' },
      { text: 'Rejected', value: 'rejected' }
    ];
  }

  fieldType(fieldOrType: any): string {
    if (typeof fieldOrType === 'string') {
      return String(fieldOrType || '').trim().toLowerCase();
    }
    return String(fieldOrType?.type || '').trim().toLowerCase();
  }

  isFieldType(fieldOrType: any, ...types: string[]): boolean {
    const currentType = this.fieldType(fieldOrType);
    return types.some(type => currentType === this.fieldType(type));
  }

  getMatrixData(field: any): string[][] {
    const rows = Number(field?.matrixRows || field?.rowCount || 3);
    const cols = Number(field?.matrixCols || field?.columnCount || 3);
    if (!this.matrixData[field.name]) {
      try {
        const stored = JSON.parse(String(this.form.get(field.name)?.value || 'null'));
        if (stored && !Array.isArray(stored) && Array.isArray(stored.data)) {
          this.matrixData[field.name] = stored.data;
          this.matrixColHeadersData[field.name] = Array.isArray(stored.colHeaders) ? stored.colHeaders : [];
        } else if (Array.isArray(stored)) {
          this.matrixData[field.name] = stored;
        } else {
          this.matrixData[field.name] = Array.from({ length: rows }, () => Array(cols).fill(''));
        }
      } catch {
        this.matrixData[field.name] = Array.from({ length: rows }, () => Array(cols).fill(''));
      }
    }
    return this.matrixData[field.name];
  }

  getMatrixColHeaders(field: any): string[] {
    const cols = Number(field?.matrixCols || field?.columnCount || (this.matrixData[field.name]?.[0]?.length || 3));
    const saved = this.matrixColHeadersData[field.name];
    return Array.from({ length: cols }, (_, i) => saved?.[i] || field?.matrixColHeaders?.[i] || field?.colHeaders?.[i] || `Col ${i + 1}`);
  }

  saveMatrixData(field: any): void {
    const colHeaders = this.matrixColHeadersData[field.name] || [];
    this.form.get(field.name)?.setValue(
      JSON.stringify({ colHeaders, data: this.matrixData[field.name] }),
      { emitEvent: false }
    );
  }

  onMatrixHeaderBlur(event: FocusEvent, field: any, colIndex: number): void {
    const value = (event.target as HTMLInputElement).value;
    if (!this.matrixColHeadersData[field.name]) {
      this.matrixColHeadersData[field.name] = this.getMatrixColHeaders(field).slice();
    }
    this.matrixColHeadersData[field.name][colIndex] = value;
    this.saveMatrixData(field);
  }

  onMatrixCellChange(event: Event, fieldName: string, row: number, col: number): void {
    const value = (event.target as HTMLInputElement).value;
    if (this.matrixData[fieldName] && this.matrixData[fieldName][row]) {
      this.matrixData[fieldName][row][col] = value;
      const colHeaders = this.matrixColHeadersData[fieldName] || [];
      this.form.get(fieldName)?.setValue(
        JSON.stringify({ colHeaders, data: this.matrixData[fieldName] }),
        { emitEvent: false }
      );
    }
  }

  addMatrixRow(field: any): void {
    const data = this.getMatrixData(field);
    const cols = data[0]?.length || Number(field?.matrixCols || field?.columnCount || 3);
    data.push(Array(cols).fill(''));
    this.saveMatrixData(field);
  }

  addMatrixColumn(field: any): void {
    const data = this.getMatrixData(field);
    if (!data.length) {
      data.push(['']);
    } else {
      data.forEach(row => row.push(''));
    }

    const headers = this.matrixColHeadersData[field.name] || this.getMatrixColHeaders(field).slice();
    headers.push(`Col ${headers.length + 1}`);
    this.matrixColHeadersData[field.name] = headers;
    this.saveMatrixData(field);
  }

  removeMatrixRow(field: any): void {
    const data = this.getMatrixData(field);
    if (data.length <= 1) return;
    data.pop();
    this.saveMatrixData(field);
  }

  removeMatrixColumn(field: any): void {
    const data = this.getMatrixData(field);
    const cols = data[0]?.length || 0;
    if (cols <= 1) return;

    data.forEach(row => row.pop());
    const headers = this.matrixColHeadersData[field.name] || this.getMatrixColHeaders(field).slice();
    headers.pop();
    this.matrixColHeadersData[field.name] = headers;
    this.saveMatrixData(field);
  }

  trackByIndex(index: number): number {
    return index;
  }

  toNumber(value: any): number {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, n));
  }

  startVoiceInput(fieldName: string): void {
    try {
      const w: any = window as any;
      const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!SR) return;
      const rec = new SR();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (evt: any) => {
        const text = String(evt?.results?.[0]?.[0]?.transcript || '').trim();
        if (text) this.form.get(fieldName)?.setValue(text);
      };
      rec.start();
    } catch {
      // browser does not support speech recognition
    }
  }

  openBarcodeCamera(fieldName: string): void {
    this.pendingBarcodeFieldName = fieldName;
    const input = document.getElementById('barcodeCaptureInput') as HTMLInputElement | null;
    if (!input) {
      return;
    }
    input.value = '';
    input.click();
  }

  async onBarcodeCaptureSelected(event: Event): Promise<void> {
    const fieldName = this.pendingBarcodeFieldName;
    this.pendingBarcodeFieldName = '';
    if (!fieldName) return;

    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    const detectedValue = await this.detectBarcodeFromImage(file);
    if (detectedValue) {
      this.form.get(fieldName)?.setValue(detectedValue);
      return;
    }

    const manual = prompt('Barcode not detected. Enter barcode value manually');
    if (manual !== null) {
      this.form.get(fieldName)?.setValue(manual);
    }
  }

  private async detectBarcodeFromImage(file: File): Promise<string> {
    try {
      const BarcodeDetectorApi = (window as any).BarcodeDetector;
      if (!BarcodeDetectorApi) {
        return '';
      }

      const bitmap = await createImageBitmap(file);
      try {
        const detector = new BarcodeDetectorApi({ formats: ['qr_code', 'code_128', 'ean_13', 'upc_a'] });
        const result = await detector.detect(bitmap);
        return String(result?.[0]?.rawValue || '').trim();
      } finally {
        bitmap.close();
      }
    } catch {
      return '';
    }
  }

  private getSignatureCanvas(fieldName: string): HTMLCanvasElement | null {
    const canvas = document.getElementById('sig_' + fieldName) as HTMLCanvasElement | null;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const targetWidth = Math.max(1, Math.floor(rect.width));
    const targetHeight = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }
    return canvas;
  }

  private getCanvasPos(canvas: HTMLCanvasElement, evt: PointerEvent | TouchEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const touchEvent = evt as TouchEvent;
    const touch = touchEvent.touches?.[0] || touchEvent.changedTouches?.[0];
    if (touch) {
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    }
    const pointerEvent = evt as PointerEvent;
    return { x: pointerEvent.clientX - rect.left, y: pointerEvent.clientY - rect.top };
  }

  startSignature(fieldName: string, event: PointerEvent | TouchEvent): void {
    const canvas = this.getSignatureCanvas(fieldName);
    if (!canvas) return;
    event.preventDefault();
    this.signatureDrawing[fieldName] = true;
    this.signatureLastPos[fieldName] = this.getCanvasPos(canvas, event);
  }

  moveSignature(fieldName: string, event: PointerEvent | TouchEvent): void {
    if (!this.signatureDrawing[fieldName]) return;
    const canvas = this.getSignatureCanvas(fieldName);
    if (!canvas) return;
    event.preventDefault();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = this.signatureLastPos[fieldName] || this.getCanvasPos(canvas, event);
    const curr = this.getCanvasPos(canvas, event);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
    this.signatureLastPos[fieldName] = curr;
    this.form.get(fieldName)?.setValue(canvas.toDataURL('image/png'));
  }

  endSignature(fieldName: string): void {
    this.signatureDrawing[fieldName] = false;
    this.signatureLastPos[fieldName] = null;
  }

  clearSignature(fieldName: string): void {
    const canvas = this.getSignatureCanvas(fieldName);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.form.get(fieldName)?.setValue('');
  }

  getSignaturePreview(fieldName: string): string {
    const value = String(this.form?.get(fieldName)?.value || '').trim();
    return value.startsWith('data:image') ? value : '';
  }

  getWebcamPreview(fieldName: string): string {
    const pending = this.imagePreviewUrls[fieldName];
    if (pending) return pending;

    const controlValue = String(this.form?.get(fieldName)?.value || '').trim();
    if (controlValue.startsWith('data:image')) {
      return controlValue;
    }

    const docs = this.existingFiles[fieldName] || [];
    const firstImageDoc = docs.find((doc: any) => this.isImageDoc(doc));
    return firstImageDoc ? this.getDocLink(firstImageDoc) : '';
  }

  private isImageDoc(doc: any): boolean {
    const name = this.getDocName(doc).toLowerCase();
    return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'].some(ext => name.endsWith(ext));
  }

  private restoreSignatureValues(): void {
    const signatureFields = this.flatFields.filter(f => String(f?.type || '').toLowerCase() === 'signature');
    signatureFields.forEach(field => {
      const value = String(this.form.get(field.name)?.value || '');
      if (!value || !value.startsWith('data:image')) return;
      const canvas = this.getSignatureCanvas(field.name);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = value;
    });
  }

  captureGps(fieldName: string): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        this.form.get(fieldName)?.setValue(`${lat},${lng}`);
      },
      () => {
        // ignore gps errors
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  private syncAllFormulas(): void {
    const formulaFields = this.flatFields.filter(f => String(f?.type || '').toLowerCase() === 'formula');
    formulaFields.forEach(field => {
      const expression = String(field?.formula || field?.expression || '').trim();
      if (!expression) return;
      const value = this.evaluateFormula(expression);
      this.form.get(field.name)?.setValue(value, { emitEvent: false });
    });
  }

  private evaluateFormula(expression: string): number {
    try {
      const withValues = expression.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, name) => {
        const v = Number(this.form.get(String(name))?.value || 0);
        return Number.isFinite(v) ? String(v) : '0';
      });
      if (!/^[0-9+\-*/().\s]+$/.test(withValues)) return 0;
      return Number(Function(`"use strict"; return (${withValues});`)()) || 0;
    } catch {
      return 0;
    }
  }

  isUnsupportedType(type: string): boolean {
    const supported = new Set([
      'section', 'heading', 'hidden',
      'text', 'email', 'password', 'url', 'tel', 'number', 'date', 'time', 'datetime', 'textarea',
      'select', 'checkbox', 'toggle', 'radio', 'range', 'multiselect',
      'file', 'photowithcomment', 'photowithdocexpiration', 'documentwithexpiration', 'documentwithexpirationandremarknote',
      'colorpicker', 'currency', 'otp', 'duration', 'daterange', 'tags', 'rating', 'buttongroup', 'cardselect',
      'autocomplete', 'cascadeselect', 'formula', 'counter', 'qrcodedisplay', 'statusbadge', 'matrix', 'progressbar',
      'voiceinput', 'barcodescanner', 'signature', 'gps', 'webcamphoto', 'imageannotation'
    ]);
    return !supported.has(String(type || '').toLowerCase());
  }

  isTextType(type: string): boolean {
    return ['text', 'email', 'password', 'url', 'tel', 'number', 'date', 'time', 'datetime'].includes(String(type || '').toLowerCase());
  }

  htmlInputType(type: string): string {
    const map: Record<string, string> = {
      datetime: 'datetime-local',
      tel: 'tel',
      url: 'url',
      password: 'password',
      number: 'number',
      date: 'date',
      time: 'time',
      email: 'email'
    };
    return map[type] ?? 'text';
  }

  isInvalid(name: string): boolean {
    const ctrl = this.form?.get(name);
    return !!(ctrl && ctrl.invalid && ctrl.touched);
  }
}
