import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface EmployeeItem {
  email: string;
  firstName: string;
  lastName: string;
  roleName: string;
}

interface DocumentCategory {
  recordId: string;
  name: string;
  isRequired: boolean;
  requiresExpiry: boolean;
}

type ExpirationType =
  | 'no_expiration_date'
  | 'manual_effective_date'
  | 'manual_expiration_date'
  | 'both_manual';

type DialogName = 'category' | 'upload' | 'preview' | 'confirmation';

interface DialogOffset {
  x: number;
  y: number;
}

interface EmployeeDocument {
  recordId: string;
  documentGroupId: string;
  version: number;
  employeeEmail: string;
  categoryId: string;
  categoryName: string;
  title: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  status: string;
  reviewComment: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  uploadedAt: string;
  expirationType: ExpirationType;
  effectiveAt: string | null;
  expiresAt: string | null;
  isCurrent: boolean;
}

type DeleteTarget =
  | { kind: 'category'; category: DocumentCategory }
  | { kind: 'document'; document: EmployeeDocument };

@Component({
  selector: 'app-employee-documents',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <main class="w-full space-y-3 p-3">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <!-- <h1 class="text-2xl font-bold text-slate-900">Employee documents</h1> -->
          <p class="mt-1 text-md text-slate-600">Upload, review, and track employee documents and expiry dates.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button *ngIf="canManage" type="button" (click)="openCategoryForm()"
            class="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50">
            <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">category</mat-icon>
            Document categories
          </button>
          <button type="button" (click)="openUploadForm()"
            class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">upload_file</mat-icon>
            Upload a document
          </button>
          <button type="button" (click)="loadAll()" [disabled]="isLoading"
            class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <mat-icon aria-hidden="true" [class.animate-spin]="isLoading" class="!h-5 !w-5 !text-[20px]">refresh</mat-icon>
            {{ isLoading ? 'Loading...' : 'Refresh' }}
          </button>
        </div>
      </header>

      <p *ngIf="errorMessage" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {{ errorMessage }}
      </p>

      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label for="employeeSelect" class="block text-sm font-medium text-slate-700">
              {{ canManage ? 'Employee' : 'My documents' }}
            </label>
            <div class="mt-1 flex items-center gap-2">
              <select id="employeeSelect" [(ngModel)]="selectedEmployeeEmail" name="employeeEmail"
                [disabled]="!canManage || isLoading || isLoadingDocuments" (ngModelChange)="loadDocuments()"
                class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option *ngFor="let employee of employees" [value]="employee.email">
                  {{ employee.firstName }} {{ employee.lastName }} · {{ employee.email }}
                </option>
              </select>
              <button *ngIf="canManage" type="button" (click)="selectPreviousEmployee()" [disabled]="!canSelectPreviousEmployee"
                aria-label="Previous employee" title="Previous employee"
                class="rounded-lg p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                <mat-icon aria-hidden="true" class="pt-1 !h-5 !w-5 !text-[20px]">skip_previous</mat-icon>
              </button>
              <p *ngIf="canManage" class="text-right text-md text-slate-500">
              {{ selectedEmployeePosition }} of {{ employees.length }}
              </p>
              <button *ngIf="canManage" type="button" (click)="selectNextEmployee()" [disabled]="!canSelectNextEmployee"
                aria-label="Next employee" title="Next employee"
                class="rounded-lg p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                <mat-icon aria-hidden="true" class="pt-1 !h-5 !w-5 !text-[20px]">skip_next</mat-icon>
              </button>
            </div>
            
          </div>
          <div class="rounded-lg bg-amber-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wide text-amber-800">Required documents missing</p>
            <p class="mt-1 text-2xl font-bold text-amber-900">{{ missingRequiredCount }}</p>
          </div>
          <div class="rounded-lg bg-sky-50 p-3">
            <p class="text-xs font-medium uppercase tracking-wide text-sky-800">Expired or expiring soon</p>
            <p class="mt-1 text-2xl font-bold text-sky-900">{{ expiringCount }}</p>
          </div>
        </div>
      </section>

      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <h2 class="font-semibold text-slate-900">Documents</h2>
            <p class="mt-1 text-xs text-slate-500">{{ documents.length }} {{ includeVersions ? 'version(s)' : 'current document(s)' }}</p>
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" [(ngModel)]="includeVersions" name="includeVersions" (change)="loadDocuments()">
            Show previous versions
          </label>
        </div>
        <p *ngIf="isLoadingDocuments" class="p-6 text-sm text-slate-500">Loading documents...</p>
        <p *ngIf="!isLoadingDocuments && documents.length === 0" class="p-6 text-sm text-slate-500">
          No documents uploaded for this employee yet.
        </p>
        <div *ngIf="!isLoadingDocuments && documents.length > 0" class="overflow-x-auto">
          <table class="w-full min-w-[1600px] border-collapse text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" class="px-4 py-3 font-semibold">Employee</th>
                <th scope="col" class="px-4 py-3 font-semibold">Email</th>
                <th scope="col" class="px-4 py-3 font-semibold">Document</th>
                <th scope="col" class="px-4 py-3 font-semibold">File name</th>
                <th scope="col" class="px-4 py-3 font-semibold">Size</th>
                <th scope="col" class="px-4 py-3 font-semibold">Category</th>
                <th scope="col" class="px-4 py-3 font-semibold">Status</th>
                <th scope="col" class="px-4 py-3 font-semibold">Uploaded</th>
                <th scope="col" class="px-4 py-3 font-semibold">Expiration type</th>
                <th scope="col" class="px-4 py-3 font-semibold">Effective date</th>
                <th scope="col" class="px-4 py-3 font-semibold">Expiration date</th>
                <th scope="col" class="px-4 py-3 font-semibold">Version</th>
                <th scope="col" class="px-4 py-3 font-semibold">Review</th>
                <th scope="col" class="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr *ngFor="let document of documents" class="align-top hover:bg-slate-50/70">
                <td class="whitespace-nowrap px-4 py-3">
                  <p class="font-medium text-slate-800">{{ employeeName(document.employeeEmail) }}</p>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">{{ document.employeeEmail }}</td>
                <td class="max-w-xs px-4 py-3">
                  <p class="truncate font-medium text-slate-900" [title]="document.title">{{ document.title }}</p>
                </td>
                <td class="max-w-xs truncate px-4 py-3 text-slate-600" [title]="document.fileName">
                  {{ document.fileName }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">{{ formatSize(document.fileSize) }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-700">{{ document.categoryName }}</td>
                <td class="whitespace-nowrap px-4 py-3">
                  <span class="rounded-full px-2 py-1 text-xs font-semibold"
                    [ngClass]="statusClass(document)">{{ statusLabel(document) }}</span>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">{{ document.uploadedAt | date:'mediumDate' }}</td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                  {{ expirationTypeLabel(document.expirationType) }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                  {{ document.effectiveAt ? (document.effectiveAt | date:'mediumDate') : '—' }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                  {{ document.expiresAt ? (document.expiresAt | date:'mediumDate') : '—' }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                  {{ document.version }}<span *ngIf="!document.isCurrent" class="ml-1 text-xs text-slate-400">history</span>
                </td>
                <td class="min-w-56 px-4 py-3">
                  <ng-container *ngIf="canManage && document.isCurrent && document.status === 'pending'; else reviewStatus">
                    <input [(ngModel)]="reviewComments[document.recordId]" [name]="'reviewComment' + document.recordId"
                      placeholder="Approval note / rejection reason"
                      class="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                    <div class="mt-1 flex gap-1">
                      <button type="button" (click)="reviewDocument(document, 'approved')" title="Approve"
                        class="rounded p-1 text-emerald-700 hover:bg-emerald-50">
                        <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">check_circle</mat-icon>
                      </button>
                      <button type="button" (click)="reviewDocument(document, 'rejected')" title="Reject"
                        class="rounded p-1 text-rose-700 hover:bg-rose-50">
                        <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">cancel</mat-icon>
                      </button>
                    </div>
                  </ng-container>
                  <ng-template #reviewStatus>
                    <span *ngIf="!document.reviewComment" class="text-xs text-slate-400">—</span>
                  </ng-template>
                  <p *ngIf="document.reviewComment" class="mt-2 max-w-xs break-words text-xs text-rose-700"
                    [title]="document.reviewComment">{{ document.reviewComment }}</p>
                </td>
                <td class="whitespace-nowrap px-4 py-3">
                  <div class="flex justify-end gap-1">
                    <button type="button" (click)="openPreview(document)" [disabled]="previewLoadingForId === document.recordId"
                      [attr.aria-label]="'View ' + document.title" title="View document"
                      class="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50">
                      <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">
                        {{ previewLoadingForId === document.recordId ? 'hourglass_top' : 'visibility' }}
                      </mat-icon>
                    </button>
                    <button type="button" (click)="downloadDocument(document)"
                      [attr.aria-label]="'Download ' + document.title" title="Download document"
                      class="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 hover:text-blue-700">
                      <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">download</mat-icon>
                    </button>
                    <button *ngIf="document.isCurrent" type="button" (click)="beginReplacement(document)"
                      [attr.aria-label]="'Replace ' + document.title" title="Upload a new version"
                      class="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 hover:text-amber-700">
                      <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">drive_file_rename_outline</mat-icon>
                    </button>
                    <button *ngIf="document.isCurrent" type="button" (click)="requestDeleteDocument(document)"
                      [attr.aria-label]="'Delete ' + document.title" title="Delete document"
                      class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                      <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">delete</mat-icon>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div *ngIf="showCategoryForm" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        (click)="showCategoryForm = false">
        <section role="dialog" aria-modal="true" aria-labelledby="categoryDialogTitle"
          class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          [style.transform]="dialogTransform('category')"
          (click)="$event.stopPropagation()">
          <header class="flex cursor-move select-none touch-none items-start justify-between gap-4"
            (pointerdown)="startDialogDrag($event, 'category')">
            <div>
              <h2 id="categoryDialogTitle" class="text-lg font-semibold text-slate-900">Document categories</h2>
              <p class="mt-1 text-sm text-slate-500">Set up categories and indicate required or expiry-tracked documents.</p>
            </div>
            <button type="button" (click)="showCategoryForm = false" aria-label="Close categories"
              class="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
              <mat-icon aria-hidden="true">close</mat-icon>
            </button>
          </header>
          <form *ngIf="!editingCategoryId" class="mt-5 space-y-4" (ngSubmit)="createCategory()">
            <h3 class="text-sm font-semibold text-slate-800">Add a category</h3>
            <label class="block text-sm font-medium text-slate-700">Category name
              <input [(ngModel)]="newCategoryName" name="newCategoryName" maxlength="100" required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            </label>
            <div class="flex flex-wrap gap-x-6 gap-y-3">
              <label class="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" [(ngModel)]="newCategoryRequired" name="newCategoryRequired">
                Required for employees
              </label>
              <label class="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" [(ngModel)]="newCategoryRequiresExpiry" name="newCategoryRequiresExpiry">
                Requires an expiry date
              </label>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="showCategoryForm = false"
                class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Close</button>
              <button type="submit" [disabled]="isSaving || !newCategoryName.trim()"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                {{ isSaving ? 'Saving...' : 'Add category' }}
              </button>
            </div>
          </form>
          <div class="mt-6 border-t border-slate-200 pt-4">
            <h3 class="text-sm font-semibold text-slate-800">
              {{ editingCategoryId ? 'Rename category' : 'Available categories · click a tag to rename' }}
            </h3>
            <div *ngIf="categories.length; else noCategories" class="mt-3 flex flex-wrap gap-2">
              <div *ngFor="let category of categories"
                class="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-1 transition"
                [ngClass]="editingCategoryId === category.recordId
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-200'
                  : 'border-slate-200 bg-slate-50 text-slate-700'">
                <button type="button" (click)="beginCategoryRename(category)" [disabled]="isSaving"
                  [attr.aria-label]="'Rename ' + category.name"
                  [attr.aria-pressed]="editingCategoryId === category.recordId"
                  [title]="'Click to rename ' + category.name"
                  class="inline-flex max-w-full items-center gap-2 rounded-full px-1 py-0.5 text-xs hover:text-indigo-700 disabled:opacity-50">
                  <span class="truncate font-medium">{{ category.name }}</span>
                  <span *ngIf="category.isRequired" class="shrink-0 text-[10px] text-slate-500">Required</span>
                  <span *ngIf="category.requiresExpiry" class="shrink-0 text-[10px] text-slate-500">Expiry</span>
                </button>
                <button *ngIf="canManage" type="button" (click)="requestDeleteCategory(category)" [disabled]="isSaving"
                  [attr.aria-label]="'Delete category ' + category.name"
                  [title]="'Delete ' + category.name + ' (only if no documents use it)'"
                  class="shrink-0 rounded-full p-1 text-rose-600 hover:bg-rose-100 disabled:opacity-50">
                  <mat-icon aria-hidden="true" class="!h-4 !w-4 !text-[16px]">delete</mat-icon>
                </button>
              </div>
            </div>
            <ng-template #noCategories><p class="mt-2 text-sm text-slate-500">No categories available.</p></ng-template>
            <div *ngIf="editingCategoryId" class="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3">
              <label class="block text-sm font-medium text-slate-700">Category name
                <input [(ngModel)]="editingCategoryName" name="editingCategoryName" maxlength="100"
                  (keydown.enter)="saveCategoryRename(); $event.preventDefault()"
                  class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              </label>
              <div class="mt-3 flex justify-end gap-2">
                <button type="button" (click)="cancelCategoryRename()" [disabled]="isSaving"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-white disabled:opacity-50">
                  Cancel
                </button>
                <button type="button" (click)="saveCategoryRename()"
                  [disabled]="isSaving || !editingCategoryName.trim()"
                  class="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  {{ isSaving ? 'Saving...' : 'Save rename' }}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div *ngIf="showUploadForm" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        (click)="closeUploadForm()">
        <section role="dialog" aria-modal="true" aria-labelledby="uploadDialogTitle"
          class="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          [style.transform]="dialogTransform('upload')"
          (click)="$event.stopPropagation()">
          <header class="flex cursor-move select-none touch-none items-start justify-between gap-4"
            (pointerdown)="startDialogDrag($event, 'upload')">
            <div>
              <h2 id="uploadDialogTitle" class="text-lg font-semibold text-slate-900">
                {{ replacementDocument ? 'Edit document' : 'Upload a document' }}
              </h2>
              <p class="mt-1 text-sm text-slate-500">PDF, Word, Excel, PNG, or JPG. Maximum 25 MB.</p>
            </div>
            <button type="button" (click)="closeUploadForm()" aria-label="Close upload form"
              class="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
              <mat-icon aria-hidden="true">close</mat-icon>
            </button>
          </header>
          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <label class="text-sm font-medium text-slate-700">Employee
              <select [(ngModel)]="selectedEmployeeEmail" name="uploadEmployeeEmail"
                [disabled]="!canManage || isSaving || !!replacementDocument" (ngModelChange)="loadDocuments()"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:bg-slate-100">
                <option *ngFor="let employee of employees" [value]="employee.email">
                  {{ employee.firstName }} {{ employee.lastName }} · {{ employee.email }}
                </option>
              </select>
            </label>
            <label class="text-sm font-medium text-slate-700">Category
              <select [(ngModel)]="uploadCategoryId" name="uploadCategoryId"
                [disabled]="!!replacementDocument"
                (ngModelChange)="onUploadCategoryChanged($event)"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="">Choose category</option>
                <option *ngFor="let category of categories" [value]="category.recordId">
                  {{ category.name }}{{ category.requiresExpiry ? ' *' : '' }}
                </option>
              </select>
            </label>
            <label class="text-sm font-medium text-slate-700">Expiration type
              <select [(ngModel)]="uploadExpirationType" name="uploadExpirationType"
                (ngModelChange)="onUploadExpirationTypeChanged($event)"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option *ngFor="let option of expirationTypeOptions" [value]="option.value"
                  [disabled]="!canChooseExpirationType(option.value)">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="text-sm font-medium text-slate-700">Document title
              <input [(ngModel)]="uploadTitle" name="uploadTitle" maxlength="150"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="For example, Signed employment contract">
            </label>
            <label *ngIf="uploadNeedsEffectiveDate" class="text-sm font-medium text-slate-700">
              Effective date
              <input [(ngModel)]="uploadEffectiveDate" name="uploadEffectiveDate" type="date" required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            </label>
            <label *ngIf="uploadNeedsExpirationDate" class="text-sm font-medium text-slate-700">
              Expiration date
              <input [(ngModel)]="uploadExpiryDate" name="uploadExpiryDate" type="date"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            </label>
            <p *ngIf="uploadExpirationType === 'no_expiration_date'"
              class="self-center text-sm text-slate-500">No effective or expiration date will be recorded.</p>
            <label class="text-sm font-medium text-slate-700 sm:col-span-2">
              {{ replacementDocument ? 'Replace file (optional)' : 'Select file' }}
              <span *ngIf="replacementDocument" class="mt-1 block text-xs font-normal text-slate-500">
                Current file: {{ replacementDocument.fileName }} · {{ formatSize(replacementDocument.fileSize) }}.
                Leave this blank to keep the current file.
              </span>
              <input #fileInput type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                (change)="onFileSelected($event)"
                class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <span *ngIf="selectedFile" class="mt-1 block text-xs text-slate-500">{{ selectedFile.name }}</span>
            </label>
          </div>
          <div class="mt-5 flex justify-end gap-2">
            <button type="button" (click)="closeUploadForm()"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="button" (click)="uploadDocument()"
              [disabled]="isSaving || (!selectedFile && !replacementDocument)"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
              {{ isSaving ? 'Saving...' : (replacementDocument ? (selectedFile ? 'Upload new version' : 'Save changes') : 'Upload document') }}
            </button>
          </div>
        </section>
      </div>

      <div *ngIf="previewDocument" class="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-3 sm:p-6"
        (click)="closePreview()">
        <section role="dialog" aria-modal="true" aria-labelledby="previewDialogTitle"
          class="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          [style.transform]="dialogTransform('preview')"
          (click)="$event.stopPropagation()">
          <header class="flex cursor-move select-none touch-none items-center justify-between gap-3 border-b border-slate-200 px-4 py-1.5"
            (pointerdown)="startDialogDrag($event, 'preview')">
            <div class="min-w-0">
              <h2 id="previewDialogTitle" class="truncate font-semibold text-slate-900">{{ previewDocument.title }}</h2>
              <p class="truncate text-xs text-slate-500">{{ previewDocument.fileName }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <button type="button" (click)="downloadDocument(previewDocument)" aria-label="Download document"
                title="Download document" class="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
                <mat-icon aria-hidden="true">download</mat-icon>
              </button>
              <button type="button" (click)="closePreview()" aria-label="Close preview"
                class="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
                <mat-icon aria-hidden="true">close</mat-icon>
              </button>
            </div>
          </header>
          <div class="flex min-h-[50vh] items-center justify-center overflow-auto bg-slate-100 p-3">
            <p *ngIf="previewIsLoading" class="text-sm text-slate-600">Loading preview...</p>
            <p *ngIf="previewError" class="max-w-lg text-center text-sm text-slate-600">{{ previewError }}</p>
            <img *ngIf="previewImageUrl" [src]="previewImageUrl" [alt]="previewDocument.title"
              class="max-h-[75vh] max-w-full rounded-lg object-contain shadow">
            <iframe *ngIf="previewFrameUrl" [src]="previewFrameUrl" [title]="previewDocument.title"
              class="h-[75vh] w-full rounded-lg border-0 bg-white"></iframe>
          </div>
        </section>
      </div>

      <div *ngIf="pendingDelete" class="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4"
        (click)="closeDeleteConfirmation()">
        <section role="dialog" aria-modal="true" aria-labelledby="deleteConfirmationTitle"
          class="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
          [style.transform]="dialogTransform('confirmation')"
          (click)="$event.stopPropagation()">
          <header class="flex cursor-move select-none touch-none items-start justify-between gap-3"
            (pointerdown)="startDialogDrag($event, 'confirmation')">
            <div>
              <h2 id="deleteConfirmationTitle" class="text-lg font-semibold text-slate-900">
                {{ deleteConfirmationTitle }}
              </h2>
              <p class="mt-1 text-sm text-slate-600">{{ deleteConfirmationMessage }}</p>
            </div>
            <button type="button" (click)="closeDeleteConfirmation()" [disabled]="isSaving"
              aria-label="Close confirmation" class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50">
              <mat-icon aria-hidden="true">close</mat-icon>
            </button>
          </header>
          <div class="mt-5 flex justify-end gap-2">
            <button type="button" (click)="closeDeleteConfirmation()" [disabled]="isSaving"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Cancel
            </button>
            <button type="button" (click)="confirmDelete()" [disabled]="isSaving"
              class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
              {{ isSaving ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </section>
      </div>
    </main>
  `
})
export class EmployeeDocumentsComponent implements OnInit, OnDestroy {
  employees: EmployeeItem[] = [];
  categories: DocumentCategory[] = [];
  documents: EmployeeDocument[] = [];
  selectedEmployeeEmail = '';
  uploadCategoryId = '';
  uploadExpirationType: ExpirationType = 'no_expiration_date';
  uploadTitle = '';
  uploadEffectiveDate = '';
  uploadExpiryDate = '';
  selectedFile: File | null = null;
  replacementDocument: EmployeeDocument | null = null;
  includeVersions = false;
  canManage = false;
  isLoading = false;
  isLoadingDocuments = false;
  isSaving = false;
  showUploadForm = false;
  showCategoryForm = false;
  newCategoryName = '';
  newCategoryRequired = false;
  newCategoryRequiresExpiry = false;
  editingCategoryId: string | null = null;
  editingCategoryName = '';
  readonly dialogOffsets: Record<DialogName, DialogOffset> = {
    category: { x: 0, y: 0 },
    upload: { x: 0, y: 0 },
    preview: { x: 0, y: 0 },
    confirmation: { x: 0, y: 0 }
  };
  pendingDelete: DeleteTarget | null = null;
  errorMessage = '';
  reviewComments: Record<string, string> = {};
  readonly expirationTypeOptions: { value: ExpirationType; label: string }[] = [
    { value: 'no_expiration_date', label: 'No Expiration Date' },
    { value: 'manual_effective_date', label: 'Manual Effective Date' },
    { value: 'manual_expiration_date', label: 'Manual Expiration Date' },    
    { value: 'both_manual', label: 'Both Manual' }
  ];
  previewDocument: EmployeeDocument | null = null;
  previewLoadingForId: string | null = null;
  previewIsLoading = false;
  previewError = '';
  previewImageUrl: string | null = null;
  previewFrameUrl: SafeResourceUrl | null = null;

  private readonly baseUrl: string;
  private previewObjectUrl: string | null = null;
  private previewRequestId = 0;
  private activeDialogDrag: {
    dialog: DialogName;
    pointerId: number;
    startX: number;
    startY: number;
    left: number;
    top: number;
    width: number;
    height: number;
    offsetX: number;
    offsetY: number;
  } | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
    envService: EnvService,
    private readonly pageTitleService: PageTitleService,
    private readonly toastr: ToastrNotificationService,
    private readonly cdr: ChangeDetectorRef,
    private readonly sanitizer: DomSanitizer
  ) {
    this.baseUrl = `${envService.siteUrl}/api/EmployeeDocuments`;
  }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Employee Documents');
    await this.loadAll();
  }

  ngOnDestroy(): void {
    this.previewRequestId++;
    this.releasePreviewObjectUrl();
  }

  openCategoryForm(): void {
    this.dialogOffsets.category = { x: 0, y: 0 };
    this.editingCategoryId = null;
    this.editingCategoryName = '';
    this.showCategoryForm = true;
  }

  openUploadForm(): void {
    this.dialogOffsets.upload = { x: 0, y: 0 };
    this.showUploadForm = true;
  }

  dialogTransform(dialog: DialogName): string {
    const offset = this.dialogOffsets[dialog];
    return `translate3d(${offset.x}px, ${offset.y}px, 0)`;
  }

  startDialogDrag(event: PointerEvent, dialog: DialogName): void {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button, input, select, textarea, a')) {
      return;
    }

    const dialogElement = (event.currentTarget as HTMLElement).closest('[role="dialog"]');
    if (!dialogElement) return;
    const bounds = dialogElement.getBoundingClientRect();
    const offset = this.dialogOffsets[dialog];
    this.activeDialogDrag = {
      dialog,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      offsetX: offset.x,
      offsetY: offset.y
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  @HostListener('document:pointermove', ['$event'])
  moveDialog(event: PointerEvent): void {
    const drag = this.activeDialogDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const left = this.clamp(
      drag.left + event.clientX - drag.startX,
      12,
      Math.max(12, window.innerWidth - drag.width - 12)
    );
    const top = this.clamp(
      drag.top + event.clientY - drag.startY,
      12,
      Math.max(12, window.innerHeight - drag.height - 12)
    );
    this.dialogOffsets[drag.dialog] = {
      x: drag.offsetX + left - drag.left,
      y: drag.offsetY + top - drag.top
    };
  }

  @HostListener('document:pointerup')
  @HostListener('document:pointercancel')
  endDialogDrag(): void {
    this.activeDialogDrag = null;
  }

  get selectedEmployeeIndex(): number {
    return this.employees.findIndex(employee =>
      employee.email.toLowerCase() === this.selectedEmployeeEmail.toLowerCase());
  }

  get selectedEmployeePosition(): number {
    const index = this.selectedEmployeeIndex;
    return index < 0 ? 0 : index + 1;
  }

  get canSelectPreviousEmployee(): boolean {
    return this.canManage && !this.isLoading && !this.isLoadingDocuments
      && this.selectedEmployeeIndex > 0;
  }

  get canSelectNextEmployee(): boolean {
    const index = this.selectedEmployeeIndex;
    return this.canManage && !this.isLoading && !this.isLoadingDocuments
      && index >= 0 && index < this.employees.length - 1;
  }

  selectPreviousEmployee(): void {
    this.selectEmployeeAtIndex(this.selectedEmployeeIndex - 1);
  }

  selectNextEmployee(): void {
    this.selectEmployeeAtIndex(this.selectedEmployeeIndex + 1);
  }

  private selectEmployeeAtIndex(index: number): void {
    const employee = this.employees[index];
    if (!employee || this.isLoading || this.isLoadingDocuments) return;
    this.selectedEmployeeEmail = employee.email;
    void this.loadDocuments();
  }

  get deleteConfirmationTitle(): string {
    return this.pendingDelete?.kind === 'category' ? 'Delete category?' : 'Delete document?';
  }

  get deleteConfirmationMessage(): string {
    if (this.pendingDelete?.kind === 'category') {
      return `Delete "${this.pendingDelete.category.name}"? This is only allowed when no documents use it.`;
    }
    if (this.pendingDelete?.kind === 'document') {
      return `Delete "${this.pendingDelete.document.title}"? The file will no longer be available.`;
    }
    return '';
  }

  requestDeleteCategory(category: DocumentCategory): void {
    this.dialogOffsets.confirmation = { x: 0, y: 0 };
    this.pendingDelete = { kind: 'category', category };
  }

  requestDeleteDocument(document: EmployeeDocument): void {
    this.dialogOffsets.confirmation = { x: 0, y: 0 };
    this.pendingDelete = { kind: 'document', document };
  }

  closeDeleteConfirmation(): void {
    if (this.isSaving) return;
    this.pendingDelete = null;
  }

  confirmDelete(): void {
    const target = this.pendingDelete;
    if (this.isSaving || !target) return;
    if (target.kind === 'category') {
      void this.deleteCategory(target.category);
    } else {
      void this.deleteDocument(target.document);
    }
  }

  get selectedCategory(): DocumentCategory | undefined {
    return this.categories.find(category => category.recordId === this.uploadCategoryId);
  }

  get uploadNeedsEffectiveDate(): boolean {
    return this.uploadExpirationType === 'both_manual'
      || this.uploadExpirationType === 'manual_effective_date';
  }

  get uploadNeedsExpirationDate(): boolean {
    return this.uploadExpirationType === 'both_manual'
      || this.uploadExpirationType === 'manual_expiration_date';
  }

  get missingRequiredCount(): number {
    const employeeDocuments = this.documents.filter(document =>
      document.isCurrent && document.employeeEmail.toLowerCase() === this.selectedEmployeeEmail.toLowerCase());
    return this.categories.filter(category =>
      category.isRequired && !employeeDocuments.some(document =>
        document.categoryId === category.recordId && document.status === 'approved' && !this.isExpired(document)
      )
    ).length;
  }

  get expiringCount(): number {
    return this.documents.filter(document =>
      document.isCurrent && this.isExpiredOrExpiring(document)).length;
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const [directoryResponse, categoryResponse] = await Promise.all([
        firstValueFrom(this.http.get<any>(`${this.baseUrl}/employees`, {
          headers: this.authService.getJwtToken()
        })),
        firstValueFrom(this.http.get<any>(`${this.baseUrl}/categories`, {
          headers: this.authService.getJwtToken()
        }))
      ]);
      const directory = directoryResponse?.apiData ?? directoryResponse?.ApiData;
      const categories = categoryResponse?.apiData ?? categoryResponse?.ApiData;
      this.canManage = !!(directory?.canManageDocuments ?? directory?.CanManageDocuments);
      this.employees = (directory?.employees ?? directory?.Employees ?? []).map((item: any) => ({
        email: item.email ?? item.Email ?? '',
        firstName: item.firstName ?? item.FirstName ?? '',
        lastName: item.lastName ?? item.LastName ?? '',
        roleName: item.roleName ?? item.RoleName ?? ''
      })).filter((item: EmployeeItem) => !!item.email);
      this.categories = (Array.isArray(categories) ? categories : []).map((item: any) => ({
        recordId: item.recordId ?? item.RecordId,
        name: item.name ?? item.Name,
        isRequired: item.isRequired ?? item.IsRequired ?? false,
        requiresExpiry: item.requiresExpiry ?? item.RequiresExpiry ?? false
      }));

      const currentEmail = (localStorage.getItem('userEmail') ?? '').toLowerCase();
      this.selectedEmployeeEmail = this.employees.find(item =>
        item.email.toLowerCase() === currentEmail)?.email ?? this.employees[0]?.email ?? '';
      await this.loadDocuments();
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error, 'Could not load employee documents.');
      this.toastr.showError(this.errorMessage);
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  async loadDocuments(): Promise<void> {
    if (!this.selectedEmployeeEmail) {
      this.documents = [];
      return;
    }

    this.isLoadingDocuments = true;
    this.errorMessage = '';
    try {
      const params = new URLSearchParams({
        employeeEmail: this.selectedEmployeeEmail,
        includeVersions: String(this.includeVersions)
      });
      const response = await firstValueFrom(this.http.get<any>(
        `${this.baseUrl}/documents?${params.toString()}`,
        { headers: this.authService.getJwtToken() }
      ));
      const rows = response?.apiData ?? response?.ApiData;
      this.documents = (Array.isArray(rows) ? rows : []).map((item: any) => ({
        recordId: item.recordId ?? item.RecordId,
        documentGroupId: item.documentGroupId ?? item.DocumentGroupId,
        version: item.version ?? item.Version ?? 1,
        employeeEmail: item.employeeEmail ?? item.EmployeeEmail,
        categoryId: item.categoryId ?? item.CategoryId,
        categoryName: item.categoryName ?? item.CategoryName,
        title: item.title ?? item.Title,
        fileName: item.fileName ?? item.FileName,
        contentType: item.contentType ?? item.ContentType ?? '',
        fileSize: Number(item.fileSize ?? item.FileSize ?? 0),
        status: String(item.status ?? item.Status ?? 'pending').toLowerCase(),
        reviewComment: item.reviewComment ?? item.ReviewComment ?? null,
        reviewedBy: item.reviewedBy ?? item.ReviewedBy ?? null,
        reviewedAt: item.reviewedAt ?? item.ReviewedAt ?? null,
        uploadedAt: item.uploadedAt ?? item.UploadedAt,
        expirationType: this.normalizeExpirationType(
          item.expirationType ?? item.ExpirationType,
          item.expiresAt ?? item.ExpiresAt
        ),
        effectiveAt: item.effectiveAt ?? item.EffectiveAt ?? null,
        expiresAt: item.expiresAt ?? item.ExpiresAt ?? null,
        isCurrent: item.isCurrent ?? item.IsCurrent ?? true
      }));
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error, 'Could not load documents.');
      this.toastr.showError(this.errorMessage);
    } finally {
      this.isLoadingDocuments = false;
      this.cdr.detectChanges();
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
  }

  async uploadDocument(): Promise<void> {
    if (!this.selectedEmployeeEmail || !this.uploadCategoryId) {
      this.toastr.showError('Choose an employee and category.');
      return;
    }
    if (!this.selectedFile && !this.replacementDocument) {
      this.toastr.showError('Choose a file to upload.');
      return;
    }
    if (this.selectedCategory?.requiresExpiry && !this.uploadNeedsExpirationDate) {
      this.toastr.showError('This document category requires an expiration date.');
      return;
    }
    if (this.uploadNeedsEffectiveDate && !this.uploadEffectiveDate) {
      this.toastr.showError('Enter an effective date for the selected expiration type.');
      return;
    }
    if (this.uploadNeedsExpirationDate && !this.uploadExpiryDate) {
      this.toastr.showError('Enter an expiration date for the selected expiration type.');
      return;
    }

    this.isSaving = true;
    try {
      const replacementDocument = this.replacementDocument;
      const selectedFile = this.selectedFile;
      if (replacementDocument && !selectedFile) {
        await firstValueFrom(this.http.patch(
          `${this.baseUrl}/documents/${encodeURIComponent(replacementDocument.recordId)}/metadata`,
          {
            title: this.uploadTitle.trim() || replacementDocument.title,
            expirationType: this.uploadExpirationType,
            effectiveAt: this.uploadNeedsEffectiveDate
              ? new Date(`${this.uploadEffectiveDate}T00:00:00`).toISOString()
              : null,
            expiresAt: this.uploadNeedsExpirationDate
              ? new Date(`${this.uploadExpiryDate}T23:59:59`).toISOString()
              : null
          },
          { headers: this.authService.getJwtToken() }
        ));
        this.toastr.showSuccess('Document updated.');
      } else {
        const file = selectedFile!;
        const body = new FormData();
        body.append('employeeEmail', this.selectedEmployeeEmail);
        body.append('categoryId', this.uploadCategoryId);
        body.append('title', this.uploadTitle.trim() || file.name);
        body.append('expirationType', this.uploadExpirationType);
        body.append('file', file, file.name);
        if (this.uploadNeedsEffectiveDate) {
          body.append('effectiveAt', new Date(`${this.uploadEffectiveDate}T00:00:00`).toISOString());
        }
        if (this.uploadNeedsExpirationDate) {
          body.append('expiresAt', new Date(`${this.uploadExpiryDate}T23:59:59`).toISOString());
        }
        if (replacementDocument) {
          body.append('documentGroupId', replacementDocument.documentGroupId);
        }
        await firstValueFrom(this.http.post(`${this.baseUrl}/documents/upload`, body, {
          headers: this.authService.getJwtToken()
        }));
        this.toastr.showSuccess(replacementDocument ? 'Document version uploaded.' : 'Document uploaded.');
      }
      this.closeUploadForm(true);
      await this.loadDocuments();
    } catch (error) {
      this.toastr.showError(this.getErrorMessage(error, 'Document upload failed.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  async createCategory(): Promise<void> {
    if (this.editingCategoryId) return;
    const name = this.newCategoryName.trim();
    if (!name) return;
    this.isSaving = true;
    try {
      await firstValueFrom(this.http.post(`${this.baseUrl}/categories`, {
        name,
        isRequired: this.newCategoryRequired,
        requiresExpiry: this.newCategoryRequiresExpiry
      }, { headers: this.authService.getJwtToken() }));
      this.newCategoryName = '';
      this.newCategoryRequired = false;
      this.newCategoryRequiresExpiry = false;
      this.showCategoryForm = false;
      this.toastr.showSuccess('Document category added.');
      await this.loadAll();
    } catch (error) {
      this.toastr.showError(this.getErrorMessage(error, 'Could not create document category.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  beginCategoryRename(category: DocumentCategory): void {
    this.editingCategoryId = category.recordId;
    this.editingCategoryName = category.name;
  }

  cancelCategoryRename(): void {
    this.editingCategoryId = null;
    this.editingCategoryName = '';
  }

  async saveCategoryRename(): Promise<void> {
    const categoryId = this.editingCategoryId;
    const name = this.editingCategoryName.trim();
    if (!categoryId || !name) return;
    const category = this.categories.find(item => item.recordId === categoryId);
    if (!category) {
      this.toastr.showError('The selected document category is no longer available.');
      this.cancelCategoryRename();
      return;
    }
    if (name === category.name) {
      this.cancelCategoryRename();
      return;
    }

    this.isSaving = true;
    try {
      await firstValueFrom(this.http.patch(
        `${this.baseUrl}/categories/${encodeURIComponent(categoryId)}`,
        { name },
        { headers: this.authService.getJwtToken() }
      ));
      this.cancelCategoryRename();
      this.toastr.showSuccess('Document category renamed.');
      await this.loadAll();
    } catch (error) {
      this.toastr.showError(this.getErrorMessage(error, 'Could not rename document category.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  async deleteCategory(category: DocumentCategory): Promise<void> {
    this.isSaving = true;
    try {
      await firstValueFrom(this.http.delete(
        `${this.baseUrl}/categories/${encodeURIComponent(category.recordId)}`,
        { headers: this.authService.getJwtToken() }
      ));
      if (this.editingCategoryId === category.recordId) {
        this.cancelCategoryRename();
      }
      this.pendingDelete = null;
      this.toastr.showSuccess('Document category deleted.');
      await this.loadAll();
    } catch (error) {
      this.pendingDelete = null;
      this.toastr.showError(this.getErrorMessage(error, 'Could not delete document category.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  beginReplacement(document: EmployeeDocument): void {
    this.replacementDocument = document;
    this.uploadCategoryId = document.categoryId;
    this.uploadTitle = document.title;
    this.uploadExpirationType = document.expirationType;
    this.onUploadCategoryChanged(document.categoryId);
    this.uploadEffectiveDate = this.uploadNeedsEffectiveDate
      ? document.effectiveAt?.slice(0, 10) ?? ''
      : '';
    this.uploadExpiryDate = this.uploadNeedsExpirationDate
      ? document.expiresAt?.slice(0, 10) ?? ''
      : '';
    this.dialogOffsets.upload = { x: 0, y: 0 };
    this.showUploadForm = true;
  }

  onUploadCategoryChanged(categoryId: string): void {
    this.uploadCategoryId = categoryId;
    if (this.selectedCategory?.requiresExpiry && !this.typeUsesExpirationDate(this.uploadExpirationType)) {
      this.uploadExpirationType = 'manual_expiration_date';
    }
    this.onUploadExpirationTypeChanged(this.uploadExpirationType);
  }

  onUploadExpirationTypeChanged(expirationType: ExpirationType): void {
    this.uploadExpirationType = expirationType;
    if (!this.uploadNeedsEffectiveDate) this.uploadEffectiveDate = '';
    if (!this.uploadNeedsExpirationDate) this.uploadExpiryDate = '';
  }

  canChooseExpirationType(expirationType: ExpirationType): boolean {
    return !this.selectedCategory?.requiresExpiry || this.typeUsesExpirationDate(expirationType);
  }

  employeeName(email: string): string {
    const employee = this.employees.find(item => item.email.toLowerCase() === email.toLowerCase());
    return `${employee?.firstName ?? ''} ${employee?.lastName ?? ''}`.trim() || email;
  }

  expirationTypeLabel(expirationType: ExpirationType): string {
    return this.expirationTypeOptions.find(option => option.value === expirationType)?.label ?? 'No Expiration Date';
  }

  closeUploadForm(force = false): void {
    if (this.isSaving && !force) return;
    this.showUploadForm = false;
    this.replacementDocument = null;
    this.uploadCategoryId = '';
    this.uploadExpirationType = 'no_expiration_date';
    this.uploadTitle = '';
    this.uploadEffectiveDate = '';
    this.uploadExpiryDate = '';
    this.selectedFile = null;
  }

  async openPreview(document: EmployeeDocument): Promise<void> {
    this.closePreview();
    const requestId = this.previewRequestId;
    this.dialogOffsets.preview = { x: 0, y: 0 };
    this.previewDocument = document;
    this.previewLoadingForId = document.recordId;
    this.previewIsLoading = true;
    this.cdr.detectChanges();

    try {
      const blob = await firstValueFrom(this.http.get(
        `${this.baseUrl}/documents/${encodeURIComponent(document.recordId)}/download`,
        { headers: this.authService.getJwtToken(), responseType: 'blob' }
      ));
      if (requestId !== this.previewRequestId) return;

      const contentType = (blob.type || document.contentType).split(';')[0].toLowerCase();
      if (contentType === 'application/pdf' || document.fileName.toLowerCase().endsWith('.pdf')) {
        this.previewObjectUrl = URL.createObjectURL(blob);
        this.previewFrameUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewObjectUrl);
      } else if (contentType === 'image/png' || contentType === 'image/jpeg') {
        this.previewObjectUrl = URL.createObjectURL(blob);
        this.previewImageUrl = this.previewObjectUrl;
      } else {
        this.previewError = 'Preview is available for PDF and image files only. Download this file to view it.';
      }
    } catch (error) {
      if (requestId === this.previewRequestId) {
        this.previewError = this.getErrorMessage(error, 'Could not load this document preview.');
      }
    } finally {
      if (requestId === this.previewRequestId) {
        this.previewIsLoading = false;
        this.previewLoadingForId = null;
        this.cdr.detectChanges();
      }
    }
  }

  closePreview(): void {
    this.previewRequestId++;
    this.releasePreviewObjectUrl();
    this.previewDocument = null;
    this.previewLoadingForId = null;
    this.previewIsLoading = false;
    this.previewError = '';
    this.previewImageUrl = null;
    this.previewFrameUrl = null;
    this.cdr.detectChanges();
  }

  private releasePreviewObjectUrl(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  async downloadDocument(document: EmployeeDocument): Promise<void> {
    try {
      const blob = await firstValueFrom(this.http.get(
        `${this.baseUrl}/documents/${encodeURIComponent(document.recordId)}/download`,
        { headers: this.authService.getJwtToken(), responseType: 'blob' }
      ));
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.fileName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.toastr.showError(this.getErrorMessage(error, 'Could not download this document.'));
    }
  }

  async reviewDocument(document: EmployeeDocument, status: 'approved' | 'rejected'): Promise<void> {
    const comment = this.reviewComments[document.recordId]?.trim() ?? '';
    if (status === 'rejected' && !comment) {
      this.toastr.showError('Enter a reason before rejecting a document.');
      return;
    }
    this.isSaving = true;
    try {
      await firstValueFrom(this.http.post(
        `${this.baseUrl}/documents/${encodeURIComponent(document.recordId)}/review`,
        { status, comment },
        { headers: this.authService.getJwtToken() }
      ));
      this.toastr.showSuccess(`Document ${status}.`);
      delete this.reviewComments[document.recordId];
      await this.loadDocuments();
    } catch (error) {
      this.toastr.showError(this.getErrorMessage(error, 'Could not update document review.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  async deleteDocument(document: EmployeeDocument): Promise<void> {
    this.isSaving = true;
    try {
      await firstValueFrom(this.http.delete(
        `${this.baseUrl}/documents/${encodeURIComponent(document.recordId)}`,
        { headers: this.authService.getJwtToken() }
      ));
      this.pendingDelete = null;
      this.toastr.showSuccess('Document deleted.');
      await this.loadDocuments();
    } catch (error) {
      this.pendingDelete = null;
      this.toastr.showError(this.getErrorMessage(error, 'Could not delete this document.'));
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  isExpired(document: EmployeeDocument): boolean {
    return !!document.expiresAt && new Date(document.expiresAt).getTime() < Date.now();
  }

  isExpiredOrExpiring(document: EmployeeDocument): boolean {
    if (!document.expiresAt) return false;
    const daysLeft = (new Date(document.expiresAt).getTime() - Date.now()) / 86400000;
    return daysLeft <= 30;
  }

  statusLabel(document: EmployeeDocument): string {
    if (this.isExpired(document)) return 'Expired';
    if (document.expiresAt && this.isExpiredOrExpiring(document)) return 'Expiring soon';
    return document.status;
  }

  statusClass(document: EmployeeDocument): string {
    if (this.isExpired(document)) return 'bg-rose-100 text-rose-800';
    if (document.expiresAt && this.isExpiredOrExpiring(document)) return 'bg-amber-100 text-amber-800';
    switch (document.status) {
      case 'approved': return 'bg-emerald-100 text-emerald-800';
      case 'rejected': return 'bg-rose-100 text-rose-800';
      default: return 'bg-sky-100 text-sky-800';
    }
  }

  formatSize(size: number): string {
    if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
  }

  private typeUsesEffectiveDate(expirationType: ExpirationType): boolean {
    return expirationType === 'both_manual' || expirationType === 'manual_effective_date';
  }

  private typeUsesExpirationDate(expirationType: ExpirationType): boolean {
    return expirationType === 'both_manual' || expirationType === 'manual_expiration_date';
  }

  private isExpirationType(value: unknown): value is ExpirationType {
    return this.expirationTypeOptions.some(option => option.value === value);
  }

  private normalizeExpirationType(value: unknown, expiresAt: unknown): ExpirationType {
    if (this.isExpirationType(value)) return value;
    return expiresAt ? 'manual_expiration_date' : 'no_expiration_date';
  }

  private getErrorMessage(error: any, fallback: string): string {
    return error?.error?.detail ?? error?.error?.title ?? error?.error?.message ?? error?.message ?? fallback;
  }
}
