import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-sticky-notes-file-upload',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
   <div class="mb-4">
  <label class="block text-sm font-medium text-slate-700 mb-2">
    Attach Files
  </label>

  <!-- Upload Area -->
  <div
    class="border-2 border-dashed border-slate-300 rounded-xl p-2 text-center bg-slate-50 hover:bg-slate-100 transition-all duration-200 cursor-pointer"
    (click)="fileInput.click()">

    <!-- <mat-icon class="text-slate-400 text-5xl mb-2">
      cloud_upload
    </mat-icon> -->

    <p class="text-sm font-medium text-slate-700">
      Click to upload files
    </p>

    <p class="text-xs text-slate-500 mt-1">
      Supports multiple files
    </p>

    <input
      #fileInput
      type="file"
      multiple
      class="hidden"
      (change)="onFilesSelected($event)" />
  </div>

  <!-- Selected Files -->
  <div *ngIf="showSelectedFiles && files.length > 0" class="mt-4 space-y-2">
    <div
      *ngFor="let file of files"
      class="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md transition">

      <div class="flex items-center gap-3 overflow-hidden">
        <div class="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
          <mat-icon class="text-blue-600">description</mat-icon>
        </div>

        <div class="overflow-hidden">
          <p class="text-sm font-medium text-slate-700 truncate">
            {{ file.name }}
          </p>

          <p class="text-xs text-slate-500">
            {{ (file.size / 1024).toFixed(2) }} KB
          </p>
        </div>
      </div>

      <button
        type="button"
        (click)="removeFile(file)"
        class="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-600 bg-rose-50 rounded-lg hover:bg-rose-100 transition">

        <mat-icon class="text-base">delete</mat-icon>
        Remove
      </button>
    </div>
  </div>
</div>
  `
})
export class StickyNotesFileUploadComponent implements OnChanges {
  @Input() files: File[] = [];
  @Input() showSelectedFiles = true;
  @Output() filesChange = new EventEmitter<File[]>();
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['files'] && Array.isArray(this.files) && this.files.length === 0 && this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.files = Array.from(input.files);
      this.filesChange.emit(this.files);
    }
  }

  removeFile(file: File) {
    this.files = this.files.filter(f => f !== file);
    this.filesChange.emit(this.files);
  }
}
