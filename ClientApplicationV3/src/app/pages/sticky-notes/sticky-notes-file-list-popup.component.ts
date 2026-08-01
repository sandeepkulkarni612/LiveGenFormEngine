import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { DragDropModule } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-sticky-notes-file-list-popup',
  standalone: true,
  imports: [CommonModule, MatIconModule, DragDropModule],
  template: `
    <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 py-8">
      <div cdkDrag class="relative w-full max-w-4xl mx-4 my-auto bg-white rounded-2xl shadow-2xl" (click)="$event.stopPropagation()">
        <div cdkDragHandle class="flex items-center justify-between gap-2 px-6 py-4 border-b border-gray-200 cursor-move select-none">
          <h2 class="text-xl font-semibold text-slate-900">Document List</h2>
          <button
            type="button"
            (click)="close()"
            class="text-red-500 hover:text-gray-600 transition rounded-full p-1 hover:bg-white/10"
            title="Close">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="px-6 py-5 max-h-[70vh] overflow-y-auto">
          <div *ngIf="files && files.length > 0; else noFiles">
            <table class="w-full text-sm border border-gray-200">
              <thead class="bg-gray-100">
                <tr>
                  <th class="px-3 py-2 border border-gray-200 text-left">File Name</th>
                  <th class="px-3 py-2 border border-gray-200 text-left">Type</th>
                  <th class="px-3 py-2 border border-gray-200 text-left">Size</th>
                  <th class="px-3 py-2 border border-gray-200 text-left">Uploaded On</th>
                  <th class="px-3 py-2 border border-gray-200 text-left">Uploaded By</th>
                  <th class="px-3 py-2 border border-gray-200 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let file of files" class="border border-gray-200">
                  <td class="px-3 py-2 border border-gray-200">{{ file.fileName }}</td>
                  <td class="px-3 py-2 border border-gray-200">{{ file.fileType || 'N/A' }}</td>
                  <td class="px-3 py-2 border border-gray-200">{{ file.size }}</td>
                  <td class="px-3 py-2 border border-gray-200">{{ file.createdDate | date:'dd/MM/yyyy' }}</td>
                  <td class="px-3 py-2 border border-gray-200">{{ file.uploadedBy || 'N/A' }}</td>
                  <td class="px-3 py-2 border border-gray-200">
                    <div class="flex items-center gap-3 text-base">
                      <button type="button"
                        class="text-green-600 hover:text-green-700 transition-colors"
                        (click)="download(file)"
                        title="View">
                        <mat-icon>visibility</mat-icon>
                      </button>
                      <button type="button"
                        class="text-blue-600 hover:text-blue-700 transition-colors"
                        (click)="copyLink(file)"
                        title="Copy link">
                        <mat-icon>link</mat-icon>
                      </button>
                      <button type="button"
                        class="text-blue-600 hover:text-blue-700 transition-colors"
                        (click)="download(file)"
                        title="Download">
                        <mat-icon>download</mat-icon>
                      </button>
                      <button type="button"
                        class="text-red-500 hover:text-red-600 transition-colors"
                        (click)="delete(file)"
                        title="Delete">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ng-template #noFiles>
            <div class="text-sm text-gray-500">No uploaded documents found for this column.</div>
          </ng-template>
        </div>

        <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <button type="button"
            class="px-4 py-2 rounded-lg bg-gray-100 text-slate-700 hover:bg-gray-200 transition"
            (click)="close()">
            Close
          </button>
        </div>
      </div>
    </div>
  `
})
export class StickyNotesFileListPopupComponent {
  @Input() files: any[] = [];
  @Input() close: () => void = () => {};
  @Input() download: (file: any) => void = () => {};
  @Input() copyLink: (file: any) => void = () => {};
  @Input() delete: (file: any) => void = () => {};
}
