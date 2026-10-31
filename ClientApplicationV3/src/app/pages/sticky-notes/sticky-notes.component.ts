import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon, MatIconModule } from '@angular/material/icon';
import { StickyNotesFileUploadComponent } from './sticky-notes-file-upload.component';
import { StickyNotesFileListPopupComponent } from './sticky-notes-file-list-popup.component';
import { PageTitleService } from '../../services/PageTitle.service';
import { StickyNotesService, StickyNotePayload } from '../../services/StickyNotes.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface StickyNoteItem {
  recordId: string;
  title: string;
  noteText: string;
  noteColor: string;
  isPinned: boolean;
  updatedDate?: string;
  hasFiles?: boolean;
  createdDate?: string;
}

interface StickyNoteTableFileRow {
  fileName: string;
  fileType: string;
  size: string;
  createdDate: string | Date | null;
  uploadedBy: string;
  isPending: boolean;
  source: any;
}

@Component({
  selector: 'app-sticky-notes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIcon,
    MatIconModule,
    StickyNotesFileUploadComponent,
    StickyNotesFileListPopupComponent
  ],
  template: `
    <div class="min-h-[calc(90vh-25px)] w-full bg-linear-to-br from-amber-50 via-lime-50 to-cyan-50 p-4 sm:p-3 md:p-4 rounded-lg border border-slate-200 shadow">
      <div class="w-full">
        <section
          *ngIf="showNoteEditor"
          #noteEditorPopup
          [ngStyle]="{ left: noteEditorLeft + 'px', top: noteEditorTop + 'px' }"
          class="fixed z-40 w-[min(46rem,calc(100vw-1rem))] max-h-[calc(100vh-6rem)] overflow-y-auto bg-white rounded-xl border border-amber-200 shadow-2xl p-4 flex flex-col"
          aria-label="Write note">
          <div class="flex items-center justify-between gap-3 mb-3 cursor-move select-none" (mousedown)="startNoteEditorDrag($event)">
            <h2 class="text-lg font-semibold text-slate-700">Write Note</h2>
            <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 flex items-center gap-2">
            <mat-icon class="text-emerald-700" style="font-size:18px;width:18px;height:18px;line-height:18px;">lock</mat-icon>
            <span class="text-xs font-medium text-emerald-800">AES Encryption Always Enabled</span>
          </div>
            <button
              type="button"
              (mousedown)="$event.stopPropagation()"
              (click)="closeNoteEditor()"
              title="Close note editor"
              aria-label="Close note editor"
              class="h-8 w-8 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center">
              <mat-icon>close</mat-icon>
            </button>
          </div>

          

          <label class="text-xs text-slate-600 mb-1">Title</label>
          <input
            [(ngModel)]="editModel.title"
            type="text" length="100"
            class="w-full mb-3 rounded border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
            placeholder="Note title" />

          <label class="text-xs text-slate-600 mb-1">Color</label>
          <div class="flex items-center gap-2 mb-2 w-40">
            <input
              [(ngModel)]="editModel.noteColor"
              type="text"
              class="w-24 rounded border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
              placeholder="#fef08a" />

            <div class="relative">
              <button
                type="button"
                (click)="toggleWriteColorMenu()"
                class="px-2 py-2 rounded border border-slate-300 bg-white text-xs text-slate-700 hover:bg-slate-50 transition flex items-center gap-1">
                <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">palette</mat-icon>
                All
                <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">arrow_drop_down</mat-icon>
              </button>

              <div
                *ngIf="showWriteColorMenu"
                class="absolute left-0 mt-1 z-20 bg-white border border-slate-200 rounded shadow-lg p-2 w-44 max-h-64 overflow-y-auto">
                <button
                  type="button"
                  class="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-slate-100 transition">
                  All colors
                </button>
                <button
                  *ngFor="let color of getWriteColorOptions()"
                  type="button"
                  (click)="selectWriteColor(color)"
                  [title]="color"
                  class="w-full flex items-center justify-center px-2 py-1.5 rounded hover:bg-slate-100 transition">
                  <span class="w-20 h-5 rounded border border-slate-300" [style.background]="color"></span>
                </button>
              </div>
            </div>

            <button
              type="button"
              (click)="applyRandomSuggestedColor()"
              class="px-2 py-2 rounded border border-slate-300 bg-white text-xs text-slate-700 hover:bg-slate-50 transition">
              Random
            </button>

            <div class="relative">
              <button
                type="button"
                (click)="toggleLightColorMenu()"
                class="w-24 px-2 py-2 rounded border border-slate-300 bg-white text-xs text-slate-700 hover:bg-slate-50 transition">
                Light Colour
              </button>

              <div
                *ngIf="showLightColorMenu"
                class="absolute left-0 mt-1 z-20 bg-white border border-slate-200 rounded shadow-lg p-2 w-35 max-h-80 overflow-y-scroll pr-1">
                <button
                  *ngFor="let color of lightPaletteColors"
                  type="button"
                  (click)="selectLightColor(color)"
                  [title]="color"
                  class="w-full flex items-center justify-center px-2 py-1.5 rounded hover:bg-slate-100 transition">
                  <span class="w-40 h-5 rounded border border-slate-300" [style.background]="color"></span>
                </button>
              </div>
            </div>

              <input [(ngModel)]="editModel.noteColor" type="color" class="h-11 w-16 min-w-16 rounded border border-slate-200" />
          </div>

          <div class="mb-3"></div>

          <label class="text-xs text-slate-600 mb-1">Note</label>
          <textarea
            [(ngModel)]="editModel.noteText"
            rows="5"
            class="w-full mb-3 rounded border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 resize-y overflow-auto min-h-45 max-h-[50vh]"
            placeholder="Type your secure note here..."></textarea>

          <label class="inline-flex items-center gap-2 text-sm text-slate-700 mb-4">
            <input [(ngModel)]="editModel.isPinned" type="checkbox" class="rounded" />
            Pin this note
          </label>

          <app-sticky-notes-file-upload
            [files]="uploadedFiles"
            [showSelectedFiles]="false"
            (filesChange)="onUploadFilesSelected($event)">
          </app-sticky-notes-file-upload>

          <div *ngIf="selectedRecordId || uploadedFiles.length > 0" class="mt-3 mb-3 border border-gray-200 overflow-y-auto ">
            <div class="bg-gray-100 px-3 py-2 border-b border-gray-200">
              <h3 class="text-xs font-semibold text-slate-900">Uploaded Documents ({{ noteFilesTableRows.length }})</h3>
            </div>

            <div *ngIf="noteFilesTableRows.length === 0" class="px-3 py-3 text-xs text-slate-500">
              No uploaded documents found for this note.
            </div>

            <div class="overflow-auto">
              <table *ngIf="noteFilesTableRows.length > 0" class="w-full text-sm border border-gray-200">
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
                  <tr *ngFor="let file of noteFilesTableRows" class="border border-gray-200">
                    <td class="px-3 py-2 border border-gray-200">{{ file.fileName }}</td>
                    <td class="px-3 py-2 border border-gray-200">{{ file.fileType || 'N/A' }}</td>
                    <td class="px-3 py-2 border border-gray-200">{{ file.size }}</td>
                    <td class="px-3 py-2 border border-gray-200">{{ file.createdDate | date:'dd/MM/yyyy' }}</td>
                    <td class="px-3 py-2 border border-gray-200">{{ file.uploadedBy || 'N/A' }}</td>
                    <td class="px-3 py-2 border border-gray-200">
                      <div class="flex items-center gap-3 text-base">
                        <button
                          type="button"
                          class="text-green-600 hover:text-green-700 transition-colors disabled:opacity-40"
                          [disabled]="file.isPending"
                          (click)="downloadFile(file.source)"
                          title="View">
                          <mat-icon>visibility</mat-icon>
                        </button>
                        <button
                          type="button"
                          class="text-blue-600 hover:text-blue-700 transition-colors disabled:opacity-40"
                          [disabled]="file.isPending"
                          (click)="copyFileLink(file.source)"
                          title="Copy link">
                          <mat-icon>link</mat-icon>
                        </button>
                        <button
                          type="button"
                          class="text-blue-600 hover:text-blue-700 transition-colors disabled:opacity-40"
                          [disabled]="file.isPending"
                          (click)="downloadFile(file.source)"
                          title="Download">
                          <mat-icon>download</mat-icon>
                        </button>
                        <button
                          type="button"
                          class="text-red-500 hover:text-red-600 transition-colors"
                          (click)="file.isPending ? removePendingUploadedFile(file.source) : deleteFileFromNote(file.source)"
                          [title]="file.isPending ? 'Remove pending file' : 'Delete'">
                          <mat-icon>delete</mat-icon>
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="flex gap-2 mt-auto">
            <button
              type="button"
              (click)="openPasswordGenerator()"
              class="rounded bg-indigo-100 text-indigo-700 px-3 py-2 text-sm hover:bg-indigo-200 transition whitespace-nowrap">
              Password Generator
            </button>
            <button
              type="button"
              (click)="saveNote()"
              [disabled]="isSaving"
              class="flex-1 rounded bg-emerald-600 text-white py-2 text-sm hover:bg-emerald-500 transition disabled:opacity-60">
              {{ selectedRecordId ? 'Update Note' : 'Save Note' }}
            </button>
            <button
              type="button"
              (click)="newNote()"
              class="rounded bg-slate-200 text-slate-700 px-3 py-2 text-sm hover:bg-slate-300 transition">
              Clear
            </button>
          </div>
        </section>

        <section class="w-full bg-white/70 rounded-xl border border-cyan-100 shadow-sm p-4 overflow-hidden flex flex-col">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div class="flex items-center gap-2">
              <h2 class="text-lg font-semibold text-slate-700">My Notes</h2>
              <span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">verified_user</mat-icon>
                AES Protected
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                (click)="openNoteEditor()"
                class="rounded bg-emerald-600 text-white px-3 py-1.5 text-sm hover:bg-emerald-500 transition whitespace-nowrap">
                <mat-icon class="mr-1 align-middle" style="font-size:16px;width:16px;height:16px;line-height:16px;">edit_note</mat-icon>
                Write Note
              </button>
              <input
                [(ngModel)]="searchQuery"
                (ngModelChange)="applyFilters()"
                type="text"
                placeholder="Search notes..."
                class="w-44 sm:w-52 rounded border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:border-cyan-400" />

              <div class="relative">
                <button
                  type="button"
                  (click)="toggleColorFilter()"
                  title="Filter by color"
                  class="h-8 px-2 rounded border border-slate-300 bg-white hover:bg-slate-50 transition flex items-center gap-1">
                  <mat-icon class="text-slate-600" style="font-size:18px;width:18px;height:18px;line-height:18px;">palette</mat-icon>
                  <span
                    *ngIf="selectedFilterColor !== 'ALL'"
                    class="w-4 h-4 rounded border border-slate-300"
                    [style.background]="selectedFilterColor">
                  </span>
                  <span *ngIf="selectedFilterColor === 'ALL'" class="text-xs text-slate-600">All</span>
                  <mat-icon class="text-slate-500" style="font-size:16px;width:16px;height:16px;line-height:16px;">arrow_drop_down</mat-icon>
                </button>

                <div
                  *ngIf="showColorFilterMenu"
                  class="absolute right-0 mt-1 z-20 bg-white border border-slate-200 rounded shadow-lg p-2 w-44">
                  <button
                    type="button"
                    (click)="setColorFilter('ALL')"
                    class="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-slate-100 transition">
                    All colors
                  </button>
                  <button
                    *ngFor="let color of noteColorOptions"
                    type="button"
                    (click)="setColorFilter(color)"
                    [title]="color"
                    class="w-full flex items-center justify-center px-2 py-1.5 rounded hover:bg-slate-100 transition">
                    <span class="w-20 h-5 rounded border border-slate-300" [style.background]="color"></span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                (click)="refreshNotes()"
                title="Refresh notes"
                aria-label="Refresh notes"
                class="h-8 w-8 inline-flex items-center justify-center rounded bg-cyan-600 text-white hover:bg-cyan-500 transition">
                <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">refresh</mat-icon>
              </button>

              <button
                type="button"
                (click)="downloadBackup()"
                class="text-md px-3 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-500 transition">
                Export
              </button>

              <button
                type="button"
                (click)="openImportDialog(importInput)"
                class="text-md px-3 py-1 rounded bg-violet-600 text-white hover:bg-violet-500 transition">
                Import
              </button>

              <input
                #importInput
                type="file"
                accept=".skf"
                (change)="onImportSelected($event)"
                class="hidden" />

              <input
                [(ngModel)]="backupEmail"
                type="email"
                placeholder="Email for backup"
                class="w-48 rounded border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:border-cyan-400" />

              <button
                type="button"
                (click)="sendBackupToEmail()"
                class="text-md px-3 py-1 rounded bg-emerald-700 text-white hover:bg-emerald-600 transition">
                Send Backup
              </button>
            </div>
          </div>

          <div class="overflow-y-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 pr-1 items-start pt-4">
            <article
              *ngFor="let note of filteredNotes"
               class="w-full min-h-[140px] rounded-2xl p-4 shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              [style.background]="note.noteColor || '#fef08a'">
              <div class="flex items-start justify-between gap-2 mb-2">
                <h3 class="font-semibold text-slate-800 text-sm line-clamp-2">{{ note.title || 'Untitled' }}</h3> 
                <mat-icon *ngIf="note.isPinned" class="text-amber-700" style="font-size:18px;width:18px;height:18px;line-height:18px;">push_pin</mat-icon>
              </div>
              <p class="text-sm text-slate-700 whitespace-pre-wrap wrap-break-word min-h-16 max-h-64 overflow-y-auto pr-1">{{ note.noteText }}</p>
              <div class="text-[11px] text-slate-600 mt-2" *ngIf="note.updatedDate">
                Updated: {{ note.updatedDate | date:'dd-MMM-yyyy hh:mm a' }}
              </div>
              <div class="mt-3 flex justify-end items-center gap-2">
                <button
                  type="button"
                  (click)="editNote(note)"
                  title="Edit note"
                  class="h-8 w-8 rounded-full bg-emerald-600 text-white hover:bg-emerald-500 transition flex items-center justify-center">
                  <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">edit</mat-icon>
                </button>
                <button
                  *ngIf="note.hasFiles"
                  type="button"
                  (click)="showFilesForNote(note)"
                  title="View attached files"
                  class="h-8 w-8 rounded-full bg-slate-200 text-slate-700 hover:bg-slate-300 transition flex items-center justify-center">
                  <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">attach_file</mat-icon>
                </button>
                <button
                  type="button"
                  (click)="deleteNote(note)"
                  title="Delete note"
                  class="h-8 w-8 rounded-full bg-rose-600 text-white hover:bg-rose-500 transition flex items-center justify-center">
                  <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">delete</mat-icon>
                </button>
              </div>
            </article>

            <div *ngIf="filteredNotes.length === 0" class="col-span-full py-10 text-center text-slate-500 text-sm">
              No notes yet. Create your first sticky note.
            </div>
          </div>
        </section>
      </div>

      <app-sticky-notes-file-list-popup
        *ngIf="showFileListPopup"
        [files]="popupFiles"
        [close]="popupCloseFn"
        [download]="downloadFile.bind(this)"
        [copyLink]="copyFileLink.bind(this)"
        [delete]="deleteFileFromNote.bind(this)">
      </app-sticky-notes-file-list-popup>

      <div *ngIf="showPasswordGenerator" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div class="w-full max-w-2xl rounded-xl bg-white p-6 shadow-2xl border border-slate-200">
          <h2 class="text-4xl font-semibold text-center text-slate-900 mb-5">Generate Password</h2>

          <div class="flex flex-wrap items-center gap-4 mb-4">
            <label class="inline-flex items-center gap-2 text-slate-800">
              <input type="checkbox" [(ngModel)]="includeUppercase" />
              Uppercase
            </label>
            <label class="inline-flex items-center gap-2 text-slate-800">
              <input type="checkbox" [(ngModel)]="includeLowercase" />
              Lowercase
            </label>
            <label class="inline-flex items-center gap-2 text-slate-800">
              <input type="checkbox" [(ngModel)]="includeNumbers" />
              Numbers
            </label>
            <label class="inline-flex items-center gap-2 text-slate-800">
              <input type="checkbox" [(ngModel)]="includeSymbols" />
              Symbols
            </label>
            <div class="flex items-center gap-2 ml-auto">
              <span class="text-slate-800">Length:</span>
              <input
                type="number"
                min="6"
                max="64"
                [(ngModel)]="passwordLength"
                class="w-16 rounded border border-slate-300 px-2 py-1 text-sm" />
            </div>
          </div>

          <div class="text-center mb-3 text-lg" [ngClass]="passwordStrengthClass">Strength: {{ passwordStrength }}</div>

          <input
            type="text"
            readonly
            [(ngModel)]="generatedPassword"
            class="w-full rounded border border-slate-400 px-3 py-2 text-lg mb-6" />

          <div class="flex justify-end gap-3">
            <button
              type="button"
              (click)="closePasswordGenerator()"
              class="px-6 py-2 rounded-lg border border-indigo-500 text-indigo-600 bg-white hover:bg-indigo-50 transition">
              Close
            </button>
            <button
              type="button"
              (click)="generatePassword()"
              class="px-6 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition">
              Generate
            </button>
            <button
              type="button"
              (click)="copyGeneratedPassword()"
              class="px-6 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition">
              Copy
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class StickyNotesComponent implements OnInit {
  @ViewChild('noteEditorPopup') noteEditorPopup?: ElementRef<HTMLElement>;

  notes: StickyNoteItem[] = [];
  filteredNotes: StickyNoteItem[] = [];
  selectedRecordId: string | null = null;
  showNoteEditor = false;
  noteEditorLeft = 16;
  noteEditorTop = 80;
  private isNoteEditorDragging = false;
  private noteEditorDragOffsetX = 0;
  private noteEditorDragOffsetY = 0;
  isSaving = false;
  searchQuery = '';
  selectedFilterColor = 'ALL';
  showColorFilterMenu = false;
  showWriteColorMenu = false;
  showLightColorMenu = false;
  backupEmail = '';

  uploadedFiles: File[] = [];
  currentNoteFiles: any[] = [];
  isInlineFileUploadInProgress = false;
  showFileListPopup = false;
  popupFiles: any[] = [];
  popupCloseFn = () => { this.showFileListPopup = false; };

  noteColorOptions: string[] = [];

  readonly defaultPaletteColors: string[] = [
    '#ff6368', '#ff8a00', '#f2c34a', '#12d26f', '#4f93df',
    '#9273df', '#df93c2', '#cf8a32', '#7a7a7a'
  ];

  readonly lightPaletteColors: string[] = [
    '#f7d7c1', '#f6e99c', '#c7e9a0', '#a8e6cf', '#9bd3e8', '#b8c1ec', '#d8bfd8', '#f3c6d3', '#e4e7eb',
    '#ffd9a8', '#ffeaa7', '#d4ef9f', '#b8f2e6', '#9ad9db', '#a9b8f4', '#cab8ff', '#f8c4d8', '#d6dde8',
    '#ffc4c4', '#ffd166', '#c2e812', '#59cd90', '#3fa7d6', '#5c7cfa', '#9d4edd', '#f15bb5', '#8d99ae',
    '#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff', '#dee2ff'
  ];

  editModel: StickyNotePayload = {
    title: '',
    noteText: '',
    noteColor: '#fef08a',
    isPinned: false
  };

  showPasswordGenerator = false;
  includeUppercase = true;
  includeLowercase = true;
  includeNumbers = true;
  includeSymbols = true;
  passwordLength = 13;
  generatedPassword = '';

  constructor(
    private stickyNotesService: StickyNotesService,
    private toastrNotificationService: ToastrNotificationService,
    private pageTitleService: PageTitleService,
    private elementRef: ElementRef<HTMLElement>,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Sticky Notes');
    this.backupEmail = localStorage.getItem('userEmail') ?? '';
    this.loadNotes();
  }

  async loadNotes(showToast: boolean = false): Promise<void> {
    try {
      const list = await this.stickyNotesService.listNotes();
      this.notes = (list ?? []).map((item: any) => ({
        recordId: String(item.recordId ?? ''),
        title: String(item.title ?? ''),
        noteText: String(item.noteText ?? ''),
        noteColor: this.normalizeColor(item.noteColor),
        isPinned: Boolean(item.isPinned),
        updatedDate: item.updatedDate ? String(item.updatedDate) : undefined,
        hasFiles: false
      }));

      // Check for files for each note
      await Promise.all(this.notes.map(async (note) => {
        try {
          const files = await this.stickyNotesService.getFilesForNote(`sticky_note_${note.recordId}`, note.recordId);
          note.hasFiles = Array.isArray(files) && files.length > 0;
        } catch {
          note.hasFiles = false;
        }
      }));

      this.noteColorOptions = this.extractDistinctColors(this.notes);

      if (this.noteColorOptions.length === 0) {
        this.noteColorOptions = [...this.defaultPaletteColors];
      }

      if (this.selectedFilterColor !== 'ALL' && !this.noteColorOptions.includes(this.selectedFilterColor)) {
        this.selectedFilterColor = 'ALL';
      }

      this.applyFilters();

      if (showToast) {
        this.toastrNotificationService.showSuccess('Notes refreshed successfully.');
      }
    } catch {
      this.toastrNotificationService.showError('Failed to load notes.');
    } finally {
      this.cdr.detectChanges();
    }
  }

  refreshNotes(): void {
    this.loadNotes(true);
  }

  openNoteEditor(): void {
    this.showNoteEditor = true;
    this.centerNoteEditor();
  }

  private centerNoteEditor(): void {
    requestAnimationFrame(() => {
      const popup = this.noteEditorPopup?.nativeElement;
      if (!popup) {
        return;
      }

      this.noteEditorLeft = Math.max(8, (window.innerWidth - popup.offsetWidth) / 2);
      this.noteEditorTop = Math.max(8, (window.innerHeight - popup.offsetHeight) / 2);
      this.cdr.detectChanges();
    });
  }

  closeNoteEditor(): void {
    this.showNoteEditor = false;
    this.isNoteEditorDragging = false;
  }

  startNoteEditorDrag(event: MouseEvent): void {
    if (event.button !== 0) {
      return;
    }

    this.isNoteEditorDragging = true;
    this.noteEditorDragOffsetX = event.clientX - this.noteEditorLeft;
    this.noteEditorDragOffsetY = event.clientY - this.noteEditorTop;
    event.preventDefault();
  }

  @HostListener('document:mousemove', ['$event'])
  onNoteEditorMouseMove(event: MouseEvent): void {
    if (!this.isNoteEditorDragging || !this.showNoteEditor) {
      return;
    }

    const popup = this.noteEditorPopup?.nativeElement;
    const popupWidth = popup?.offsetWidth ?? Math.min(736, window.innerWidth - 16);
    const popupHeight = popup?.offsetHeight ?? Math.min(window.innerHeight - 16, 800);
    this.noteEditorLeft = Math.max(8, Math.min(event.clientX - this.noteEditorDragOffsetX, window.innerWidth - popupWidth - 8));
    this.noteEditorTop = Math.max(8, Math.min(event.clientY - this.noteEditorDragOffsetY, window.innerHeight - popupHeight - 8));
  }

  @HostListener('document:mouseup')
  onNoteEditorMouseUp(): void {
    this.isNoteEditorDragging = false;
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (!this.showNoteEditor) {
      return;
    }

    const popup = this.noteEditorPopup?.nativeElement;
    const popupWidth = popup?.offsetWidth ?? Math.min(736, window.innerWidth - 16);
    const popupHeight = popup?.offsetHeight ?? Math.min(window.innerHeight - 16, 800);
    this.noteEditorLeft = Math.max(8, Math.min(this.noteEditorLeft, window.innerWidth - popupWidth - 8));
    this.noteEditorTop = Math.max(8, Math.min(this.noteEditorTop, window.innerHeight - popupHeight - 8));
  }

  applyFilters(): void {
    const query = this.searchQuery.trim().toLowerCase();
    const selectedColor = this.selectedFilterColor.trim().toLowerCase();

    this.filteredNotes = this.notes.filter((note) => {
      const title = (note.title ?? '').toLowerCase();
      const text = (note.noteText ?? '').toLowerCase();
      const noteColor = this.normalizeColor(note.noteColor).trim().toLowerCase();

      const matchesSearch = !query || title.includes(query) || text.includes(query);
      const matchesColor = selectedColor === 'all' || noteColor === selectedColor;

      return matchesSearch && matchesColor;
    });
  }

  toggleColorFilter(): void {
    this.showColorFilterMenu = !this.showColorFilterMenu;
  }

  setColorFilter(color: string): void {
    this.selectedFilterColor = color;
    this.showColorFilterMenu = false;
    this.applyFilters();
  }

  toggleWriteColorMenu(): void {
    this.showWriteColorMenu = !this.showWriteColorMenu;
    if (this.showWriteColorMenu) {
      this.showLightColorMenu = false;
    }
  }

  toggleLightColorMenu(): void {
    this.showLightColorMenu = !this.showLightColorMenu;
    if (this.showLightColorMenu) {
      this.showWriteColorMenu = false;
    }
  }

  selectWriteColor(color: string): void {
    this.editModel.noteColor = color;
    this.showWriteColorMenu = false;
  }

  selectLightColor(color: string): void {
    this.editModel.noteColor = color;
    this.showLightColorMenu = false;
  }

  getWriteColorOptions(): string[] {
    if (this.noteColorOptions.length > 0) {
      return this.noteColorOptions;
    }

    return this.defaultPaletteColors;
  }

  get noteFilesTableRows(): StickyNoteTableFileRow[] {
    const pendingRows: StickyNoteTableFileRow[] = this.uploadedFiles.map((file: File) => ({
      fileName: file.name,
      fileType: file.type || 'N/A',
      size: `${(file.size / 1024).toFixed(2)} KB`,
      createdDate: new Date(),
      uploadedBy: 'Pending upload',
      isPending: true,
      source: file
    }));

    const savedRows: StickyNoteTableFileRow[] = this.currentNoteFiles.map((file: any) => ({
      fileName: String(file?.fileName ?? file?.name ?? 'Attachment'),
      fileType: String(file?.fileType ?? 'N/A'),
      size: String(file?.size ?? 'N/A'),
      createdDate: file?.createdDate ?? null,
      uploadedBy: String(file?.uploadedBy ?? 'N/A'),
      isPending: false,
      source: file
    }));

    return [...pendingRows, ...savedRows];
  }

  async onUploadFilesSelected(files: File[]): Promise<void> {
    this.uploadedFiles = Array.isArray(files) ? files : [];

    // For new notes, keep pending files until save creates a record id.
    if (!this.selectedRecordId || this.uploadedFiles.length === 0) {
      return;
    }

    if (this.isInlineFileUploadInProgress) {
      return;
    }

    this.isInlineFileUploadInProgress = true;
    try {
      await this.stickyNotesService.uploadFilesForNote(this.selectedRecordId, this.uploadedFiles);
      this.uploadedFiles = [];
      this.currentNoteFiles = await this.stickyNotesService.getFilesForNote(`sticky_note_${this.selectedRecordId}`, this.selectedRecordId);
      await this.loadNotes();
      this.toastrNotificationService.showSuccess('File uploaded. You can copy the link from table now.');
    } catch {
      this.toastrNotificationService.showError('Failed to upload selected file(s).');
    } finally {
      this.isInlineFileUploadInProgress = false;
    }
  }

  async downloadBackup(): Promise<void> {
    try {
      const blob = await this.stickyNotesService.exportBackup();
      const fileName = `sticky-notes-${new Date().toISOString().replace(/[:.]/g, '-')}.skf`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      this.toastrNotificationService.showSuccess('Backup exported successfully.');
    } catch {
      this.toastrNotificationService.showError('Failed to export backup.');
    }
  }

  openImportDialog(input: HTMLInputElement): void {
    input.value = '';
    input.click();
  }

  async onImportSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith('.skf')) {
      this.toastrNotificationService.showError('Please select a valid .skf backup file.');
      return;
    }

    try {
      await this.stickyNotesService.importBackup(file);
      this.toastrNotificationService.showSuccess('Backup imported successfully.');
      await this.loadNotes();
    } catch {
      this.toastrNotificationService.showError('Failed to import backup file.');
    }
  }

  async sendBackupToEmail(): Promise<void> {
    const email = this.backupEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      this.toastrNotificationService.showWarning('Please enter a valid email address.');
      return;
    }

    try {
      await this.stickyNotesService.sendBackupToEmail(email);
      this.toastrNotificationService.showSuccess('Backup queued and will be emailed shortly.');
    } catch {
      this.toastrNotificationService.showError('Failed to queue backup email.');
    }
  }

  private extractDistinctColors(notes: StickyNoteItem[]): string[] {
    const unique = new Set<string>();
    for (const note of notes) {
      unique.add(this.normalizeColor(note.noteColor));
    }
    return [...unique];
  }

  private normalizeColor(color: unknown): string {
    const raw = String(color ?? '').trim();
    return raw || '#fef08a';
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.showColorFilterMenu && !this.showWriteColorMenu && !this.showLightColorMenu) {
      return;
    }

    const target = event.target as Node | null;
    if (target && !this.elementRef.nativeElement.contains(target)) {
      this.showColorFilterMenu = false;
      this.showWriteColorMenu = false;
      this.showLightColorMenu = false;
    }
  }

  async editNote(note: StickyNoteItem): Promise<void> {
    this.showNoteEditor = true;
    this.centerNoteEditor();
    this.selectedRecordId = note.recordId;
    this.editModel = {
      title: note.title,
      noteText: note.noteText,
      noteColor: note.noteColor || '#fef08a',
      isPinned: note.isPinned
    };
    this.uploadedFiles = [];
    await this.loadCurrentNoteFiles(note.recordId);
    this.centerNoteEditor();
    this.cdr.detectChanges();
  }

  newNote(): void {
    this.selectedRecordId = null;
    this.editModel = {
      title: '',
      noteText: '',
      noteColor: '#fef08a',
      isPinned: false
    };
    this.uploadedFiles = [];
    this.currentNoteFiles = [];
  }

  applyRandomSuggestedColor(): void {
    const source = this.getWriteColorOptions();
    const index = Math.floor(Math.random() * source.length);
    this.editModel.noteColor = source[index] || '#fef08a';
  }

  openPasswordGenerator(): void {
    this.showPasswordGenerator = true;
    if (!this.generatedPassword) {
      this.generatePassword();
    }
  }

  closePasswordGenerator(): void {
    this.showPasswordGenerator = false;
  }

  generatePassword(): void {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    const selectedPools: string[] = [];
    if (this.includeUppercase) selectedPools.push(upper);
    if (this.includeLowercase) selectedPools.push(lower);
    if (this.includeNumbers) selectedPools.push(numbers);
    if (this.includeSymbols) selectedPools.push(symbols);

    if (selectedPools.length === 0) {
      this.toastrNotificationService.showWarning('Select at least one character type.');
      return;
    }

    this.passwordLength = Math.max(6, Math.min(64, Number(this.passwordLength) || 13));

    let password = '';

    // Ensure at least one char from each selected pool.
    for (const pool of selectedPools) {
      const i = Math.floor(Math.random() * pool.length);
      password += pool[i];
    }

    const allChars = selectedPools.join('');
    while (password.length < this.passwordLength) {
      const i = Math.floor(Math.random() * allChars.length);
      password += allChars[i];
    }

    const chars = password.split('');
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = chars[i];
      chars[i] = chars[j];
      chars[j] = temp;
    }

    this.generatedPassword = chars.join('').slice(0, this.passwordLength);
  }

  async copyGeneratedPassword(): Promise<void> {
    if (!this.generatedPassword) {
      this.toastrNotificationService.showWarning('Generate a password first.');
      return;
    }

    try {
      await navigator.clipboard.writeText(this.generatedPassword);
      this.toastrNotificationService.showSuccess('Password copied.');
    } catch {
      this.toastrNotificationService.showError('Unable to copy password.');
    }
  }

  get passwordStrength(): string {
    const selectedTypes = [this.includeUppercase, this.includeLowercase, this.includeNumbers, this.includeSymbols]
      .filter(Boolean).length;
    const score = selectedTypes + (this.passwordLength >= 12 ? 1 : 0) + (this.passwordLength >= 16 ? 1 : 0);

    if (score >= 6) return 'Very Strong';
    if (score >= 5) return 'Strong';
    if (score >= 4) return 'Medium';
    return 'Weak';
  }

  get passwordStrengthClass(): string {
    switch (this.passwordStrength) {
      case 'Very Strong': return 'text-green-600';
      case 'Strong': return 'text-emerald-600';
      case 'Medium': return 'text-amber-600';
      default: return 'text-rose-600';
    }
  }

  async saveNote(): Promise<void> {
    if (!this.editModel.noteText.trim()) {
      this.toastrNotificationService.showWarning('Note text is required.');
      return;
    }

    this.isSaving = true;
    try {
      let recordId = this.selectedRecordId;
      const pendingFiles = [...this.uploadedFiles];

      if (this.selectedRecordId) {
        await this.stickyNotesService.updateNote(this.selectedRecordId, this.editModel);
        this.toastrNotificationService.showSuccess('Note updated successfully.');
      } else {
        const res = await this.stickyNotesService.addNote(this.editModel);
        // New note returns the created record_id as resultGuid
        recordId = res?.apiData?.resultGuid || res?.resultGuid || res?.apiData?.recordId || res?.recordId;
        this.toastrNotificationService.showSuccess('Note added successfully.');
      }

      // Upload files if any
      if (pendingFiles.length > 0 && recordId) {
        await this.stickyNotesService.uploadFilesForNote(String(recordId), pendingFiles);
      }

      await this.loadNotes();
      this.newNote();
 
      this.cdr.detectChanges();
    } catch {
      this.toastrNotificationService.showError('Unable to save note.');
    } finally {
      this.isSaving = false;
    }
  }

  private async loadCurrentNoteFiles(recordId: string): Promise<void> {
    try {
      this.currentNoteFiles = await this.stickyNotesService.getFilesForNote(`sticky_note_${recordId}`, recordId);
    } catch {
      this.currentNoteFiles = [];
    }
  }

  // Show file list popup for a note
  async showFilesForNote(note: StickyNoteItem) {
    try {
      this.popupFiles = await this.stickyNotesService.getFilesForNote(`sticky_note_${note.recordId}`, note.recordId);
      this.showFileListPopup = true;
      this.cdr.detectChanges();
    } catch {
      this.toastrNotificationService.showError('Unable to load files.');
    }
  }

  downloadFile(file: any): void {
    if (file.downloadLink) {
      window.open(file.downloadLink, '_blank');
    } else {
      this.toastrNotificationService.showWarning('Download link not available.');
    }
  }

  copyFileLink(file: any): void {
    if (file.downloadLink) {
      navigator.clipboard.writeText(file.downloadLink);
      this.toastrNotificationService.showSuccess('File link copied to clipboard.');
    } else {
      this.toastrNotificationService.showWarning('File link not available.');
    }
  }

  removePendingUploadedFile(file: File): void {
    this.uploadedFiles = this.uploadedFiles.filter((item) => item !== file);
  }

  async deleteFileFromNote(file: any): Promise<void> {
    if (!file.recordId) return;
    try {
      await this.stickyNotesService.deleteFile(file.recordId);
      this.toastrNotificationService.showSuccess('File deleted successfully.');

      if (this.showFileListPopup) {
        this.popupFiles = this.popupFiles.filter((item) => item.recordId !== file.recordId);
      }

      // Reload current files
      if (this.selectedRecordId) {
        await this.loadCurrentNoteFiles(this.selectedRecordId);
      }

      await this.loadNotes();
      this.cdr.detectChanges();
    } catch {
      this.toastrNotificationService.showError('Unable to delete file.');
    }
  }

  async deleteNote(note: StickyNoteItem): Promise<void> {
    if (!note.recordId) {
      return;
    }

    try {
      await this.stickyNotesService.deleteNote(note.recordId);
      this.toastrNotificationService.showSuccess('Note deleted successfully.');

      if (this.selectedRecordId === note.recordId) {
        this.newNote();
      }

      await this.loadNotes();
    } catch {
      this.toastrNotificationService.showError('Unable to delete note.');
    }
  }
}
