import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpEventType } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { DriveService } from '../../services/Drive.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { AIService } from '../../services/AI.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { MatIconModule } from '@angular/material/icon';

interface DriveFile {
  name: string;
  isFolder: boolean;
  size?: string;
  updatedAt?: string;
  mimeType?: string;
  encrypted?: boolean;
  selected?: boolean;
  trashedId?: string;      // set only for items in the trash
  originalPath?: string;   // original path before trash
}

interface DriveClipboardItem {
  path: string;
  name: string;
}

type DriveTransferMode = 'copy' | 'move';
type DriveFileAction =
  | 'preview'
  | 'share'
  | 'download'
  | 'edit'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'copyTo'
  | 'moveTo'
  | 'rename'
  | 'delete'
  | 'restore'
  | 'remove';

@Component({
  selector: 'app-cloud-drive',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
<div class="flex h-screen bg-gray-50 font-sans overflow-hidden">

  <!-- LEFT SIDEBAR -->
  <aside class="w-56 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col py-4 px-3 gap-1">
    <!-- Logo / Brand -->
    <div class="flex items-center gap-2 px-2 mb-4">
      <mat-icon class="text-blue-500" style="font-size:20px;width:20px;height:20px;line-height:20px;">cloud</mat-icon>
      <span class="font-bold text-gray-800 text-base">Cloud Drive</span>
    </div>

    <!-- Upload button -->
    <label class="flex items-center justify-center gap-2 w-full py-2 px-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition mb-2 shadow-sm">
      <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">upload</mat-icon> Upload file
      <input type="file" class="hidden" (change)="onFileSelected($event)" multiple>
    </label>

    <!-- Create button -->
    <button (click)="showNewFolder = !showNewFolder"
      class="flex items-center justify-center gap-2 w-full py-2 px-3 border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-xl text-sm font-semibold transition mb-3">
      <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">add</mat-icon> Create
    </button>

    <button (click)="openAiDocumentModal()"
      class="flex items-center justify-center gap-2 w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition mb-3 shadow-sm">
      <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">auto_awesome</mat-icon> AI Document
    </button>

    <!-- Nav items -->
    <nav class="flex flex-col gap-0.5">
      <!-- All Files -->
      <button (click)="navigateTo(''); sidebarSection='all'"
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition"
        [class.bg-violet-50]="sidebarSection==='all'"
        [class.text-violet-700]="sidebarSection==='all'"
        [class.font-semibold]="sidebarSection==='all'"
        [class.text-gray-700]="sidebarSection!=='all'"
        [class.hover:bg-gray-100]="sidebarSection!=='all'">
        <mat-icon class="text-violet-400" style="font-size:16px;width:16px;height:16px;line-height:16px;">folder_open</mat-icon> All files
      </button>

      <!-- Recent -->
      <button (click)="navigateTo(''); sidebarSection='recent'"
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition"
        [class.bg-violet-50]="sidebarSection==='recent'"
        [class.text-violet-700]="sidebarSection==='recent'"
        [class.font-semibold]="sidebarSection==='recent'"
        [class.text-gray-700]="sidebarSection!=='recent'"
        [class.hover:bg-gray-100]="sidebarSection!=='recent'">
        <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">history</mat-icon> Recent files
      </button>

      <div class="my-1 border-t border-gray-100"></div>

      <button
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition"
        [class.bg-violet-50]="sidebarSection==='docs'"
        [class.text-violet-700]="sidebarSection==='docs'"
        [class.font-semibold]="sidebarSection==='docs'"
        (click)="setSidebarSection('docs')">
        <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">description</mat-icon> Documents
      </button>
      <button
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition"
        [class.bg-violet-50]="sidebarSection==='images'"
        [class.text-violet-700]="sidebarSection==='images'"
        [class.font-semibold]="sidebarSection==='images'"
        (click)="setSidebarSection('images')">
        <mat-icon class="text-green-500" style="font-size:16px;width:16px;height:16px;line-height:16px;">image</mat-icon> Image
      </button>
      <button
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition"
        [class.bg-violet-50]="sidebarSection==='videos'"
        [class.text-violet-700]="sidebarSection==='videos'"
        [class.font-semibold]="sidebarSection==='videos'"
        (click)="setSidebarSection('videos')">
        <mat-icon class="text-purple-500" style="font-size:16px;width:16px;height:16px;line-height:16px;">movie</mat-icon> Videos
      </button>
      <button
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition"
        [class.bg-violet-50]="sidebarSection==='audios'"
        [class.text-violet-700]="sidebarSection==='audios'"
        [class.font-semibold]="sidebarSection==='audios'"
        (click)="setSidebarSection('audios')">
        <mat-icon class="text-yellow-500" style="font-size:16px;width:16px;height:16px;line-height:16px;">audiotrack</mat-icon> Audios
      </button>
      <button
        class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition"
        [class.bg-violet-50]="sidebarSection==='trash'"
        [class.text-violet-700]="sidebarSection==='trash'"
        [class.font-semibold]="sidebarSection==='trash'"
        (click)="setSidebarSection('trash')">
        <mat-icon class="text-red-400" style="font-size:16px;width:16px;height:16px;line-height:16px;">delete</mat-icon> Deleted files
      </button>
    </nav>
  </aside>

  <!--                                                       
       MAIN CONTENT AREA
                                                          -->
  <main class="flex-1 flex flex-col overflow-hidden">

    <!-- Top bar -->
    <div class="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 flex-shrink-0">
      <!-- User chip (left) -->
      <div class="flex items-center gap-2 flex-shrink-0 hidden">
        <div class="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center">
          <mat-icon class="text-violet-600" style="font-size:14px;width:14px;height:14px;line-height:14px;">person</mat-icon>
        </div>
        <span class="text-xs text-gray-500 max-w-36 truncate hidden sm:block">{{ userEmail || 'Guest' }}</span>
      </div>
      <!-- Search (centered, full width) -->
      <div class="flex-1 relative">
        <mat-icon class="absolute left-3 top-7 -translate-y-1/2 text-gray-400 pointer-events-none" style="font-size:16px;width:16px;height:16px;line-height:16px;">search</mat-icon>
        <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="filterFiles()"
          placeholder="Search files and folders..."
          class="w-full pl-9 pr-4 py-2 bg-gray-100 border border-transparent rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:bg-white transition">
      </div>
    </div>

    <!-- Scrollable body -->
    <div class="flex-1 overflow-y-auto flex">

      <!--     File list panel                                 -->
      <div class="flex-1 px-6 py-4 overflow-y-auto">

        <!-- Error banner -->
        <div *ngIf="errorMessage" class="mb-3 px-4 py-3 bg-red-50 border border-red-300 text-red-700 rounded-xl text-sm flex items-center justify-between">
          <span><mat-icon class="mr-2 align-middle" style="font-size:16px;width:16px;height:16px;line-height:16px;">error</mat-icon>{{ errorMessage }}</span>
          <div class="flex items-center gap-2">
            <button (click)="loadFiles()" class="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-xs font-medium transition">
              <mat-icon class="mr-1 align-middle" style="font-size:14px;width:14px;height:14px;line-height:14px;">refresh</mat-icon>Retry
            </button>
            <button (click)="errorMessage = ''" class="ml-1 text-red-500 hover:text-red-700 font-bold text-base">&times;</button>
          </div>
        </div>

        <!-- Upload progress -->
        <div *ngIf="uploadQueue.length > 0" class="mb-3 space-y-2">
          <div *ngFor="let u of uploadQueue" class="px-4 py-2 bg-violet-50 border border-violet-200 rounded-xl text-sm flex flex-col gap-1">
            <div class="flex justify-between">
              <span class="text-violet-800 font-medium truncate max-w-xs">{{ u.name }}</span>
              <span class="text-violet-600 text-xs">{{ u.progress }}%</span>
            </div>
            <div class="w-full bg-violet-200 rounded-full h-1">
              <div class="bg-violet-600 h-1 rounded-full transition-all" [style.width.%]="u.progress"></div>
            </div>
          </div>
        </div>

        <!-- New Folder Input -->
        <div *ngIf="showNewFolder" class="mb-4 flex gap-2">
          <input type="text" [(ngModel)]="newFolderName" (keyup.enter)="createFolder()"
            placeholder="Folder name..."
            class="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-violet-400 focus:border-transparent">
          <button (click)="createFolder()" class="px-4 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 text-sm font-medium">Create</button>
          <button (click)="showNewFolder = false; newFolderName = ''" class="px-4 py-2 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 text-sm">Cancel</button>
        </div>

        <!-- Breadcrumb -->
        <nav *ngIf="currentPath" class="flex items-center gap-1 mb-3 text-sm text-gray-500">
          <button (click)="navigateTo('')" class="hover:text-violet-600 font-medium">All files</button>
          <ng-container *ngFor="let crumb of breadcrumbs">
            <mat-icon class="text-gray-400" style="font-size:12px;width:12px;height:12px;line-height:12px;">chevron_right</mat-icon>
            <button (click)="navigateTo(crumb.path)" class="hover:text-violet-600">{{ crumb.label }}</button>
          </ng-container>
        </nav>

        <!-- Section heading -->
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base font-bold text-gray-800">{{ sectionTitle }}</h2>
          <div class="flex items-center gap-2">
            <!-- Clear trash button -->
            <button *ngIf="sidebarSection === 'trash' && deletedFiles.length > 0" (click)="clearTrash()"
              class="px-3 py-1 text-xs text-red-500 hover:bg-red-50 border border-red-200 rounded-lg transition font-medium flex items-center gap-1">
              <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">cleaning_services</mat-icon> Clear all
            </button>
            <!-- View toggle -->
            <button (click)="listView = false" title="Grid" class="p-1.5 rounded-lg transition"
              [class.bg-violet-100]="!listView" [class.text-violet-700]="!listView"
              [class.text-gray-400]="listView" [class.hover:bg-gray-100]="listView">
              <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">grid_view</mat-icon>
            </button>
            <button (click)="listView = true" title="List" class="p-1.5 rounded-lg transition"
              [class.bg-violet-100]="listView" [class.text-violet-700]="listView"
              [class.text-gray-400]="!listView" [class.hover:bg-gray-100]="!listView">
              <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">view_list</mat-icon>
            </button>
          </div>
        </div>

        <!-- Transfer actions are kept visible on touch screens, where row hover actions are unavailable. -->
        <div *ngIf="sidebarSection !== 'trash' && (selectedFiles.length > 0 || clipboardItems.length > 0)"
          class="mb-3 rounded-xl border border-violet-200 bg-violet-50 p-3 flex flex-wrap items-center gap-2">
          <span class="mr-1 text-xs font-medium text-violet-800">
            {{ selectedFiles.length }} selected
            <span *ngIf="clipboardItems.length > 0" class="ml-1 text-violet-600">
              · {{ clipboardMode === 'move' ? 'Cut' : 'Copied' }} {{ clipboardItems.length }}
            </span>
          </span>
          <button *ngIf="selectedFiles.length > 0" (click)="cutSelected()" [disabled]="isTransferring"
            class="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50">
            Cut
          </button>
          <button *ngIf="selectedFiles.length > 0" (click)="copySelected()" [disabled]="isTransferring"
            class="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50">
            Copy
          </button>
          <button *ngIf="selectedFiles.length > 0" (click)="openTransferDialog('copy')" [disabled]="isTransferring"
            class="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50">
            Copy to
          </button>
          <button *ngIf="selectedFiles.length > 0" (click)="openTransferDialog('move')" [disabled]="isTransferring"
            class="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50">
            Move to
          </button>
          <button *ngIf="clipboardItems.length > 0" (click)="pasteClipboard()" [disabled]="isTransferring"
            class="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
            {{ isTransferring ? 'Working...' : 'Paste here' }}
          </button>
          <button *ngIf="clipboardItems.length > 0" (click)="clearClipboard()" [disabled]="isTransferring"
            class="rounded-lg px-2 py-2 text-xs text-gray-600 hover:bg-white disabled:opacity-50">
            Clear
          </button>
        </div>

        <div *ngIf="transferError" role="alert"
          class="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ transferError }}
        </div>

        <!-- Type filter pills -->
        <!-- <div *ngIf="sidebarSection === 'all'" class="flex items-center gap-2 mb-4 flex-wrap">
          <span *ngFor="let pill of typePills" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-white" [style.background-color]="pill.color">
            {{ pill.label }}
          </span>
        </div> -->

        <!-- Loading -->
        <div *ngIf="isLoading" class="flex items-center justify-center py-20 text-gray-400">
          <mat-icon class="animate-spin mr-3 text-violet-400" style="font-size:24px;width:24px;height:24px;line-height:24px;">progress_activity</mat-icon>
          <span class="text-sm">Loading files...</span>
        </div>

        <!-- Empty state -->
        <div *ngIf="!isLoading && filteredFiles.length === 0 && sidebarSection !== 'trash'" class="flex flex-col items-center justify-center py-20 text-gray-400">
          <mat-icon class="mb-4 text-gray-300" style="font-size:48px;width:48px;height:48px;line-height:48px;">folder_open</mat-icon>
          <p class="text-sm font-medium">No files found</p>
          <p class="text-xs text-gray-400 mt-1">Upload files or create a folder to get started</p>
        </div>
        <!-- Trash empty state -->
        <div *ngIf="!isLoading && sidebarSection === 'trash' && deletedFiles.length === 0" class="flex flex-col items-center justify-center py-20 text-gray-400">
          <mat-icon class="mb-4 text-gray-300" style="font-size:48px;width:48px;height:48px;line-height:48px;">delete</mat-icon>
          <p class="text-sm font-medium">Trash is empty</p>
          <p class="text-xs text-gray-400 mt-1">Deleted files will appear here</p>
        </div>

        <!--          LIST VIEW          -->
        <div *ngIf="!isLoading && filteredFiles.length > 0 && listView">
          <!-- Table header -->
          <div class="grid text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 pb-2 mb-1"
            style="grid-template-columns:2.5rem 1fr 10rem 8rem 10rem 1rem">
            <div></div>
            <div>Name</div>
            <div>Owner</div>
            <div class="text-right pr-6">File Size</div>
            <div>Date modified</div>
            <div></div>
          </div>

          <div *ngFor="let file of filteredFiles"
            (click)="onItemClick(file)"
            class="grid items-center py-2 px-1 rounded-xl hover:bg-gray-100 cursor-pointer group transition"
            style="grid-template-columns:2.5rem 1fr 10rem 8rem 10rem 1rem">

            <!-- Checkbox -->
            <div class="flex items-center justify-center">
              <input type="checkbox" (click)="$event.stopPropagation()"
                [(ngModel)]="file.selected"
                class="w-3.5 h-3.5 accent-violet-600 rounded cursor-pointer">
            </div>

            <!-- Name + icon -->
            <div class="flex items-center gap-3 min-w-0 pr-2">
              <!-- Rename overlay -->
              <div *ngIf="renamingFile === file.name" class="flex items-center gap-1 w-full" (click)="$event.stopPropagation()">
                <input [(ngModel)]="renameValue" (keyup.enter)="confirmRename(file)" (keyup.escape)="renamingFile=''"
                  class="flex-1 px-2 py-1 border border-violet-400 rounded-lg text-xs" autofocus>
                <button (click)="confirmRename(file); $event.stopPropagation()" class="px-2 py-1 bg-violet-600 text-white rounded text-xs">OK</button>
                <button (click)="renamingFile=''; $event.stopPropagation()" class="px-2 py-1 bg-gray-100 rounded text-xs">&times;</button>
              </div>

              <ng-container *ngIf="renamingFile !== file.name">
                <mat-icon *ngIf="file.isFolder" class="text-amber-400 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">folder</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isImage(file.mimeType)" class="text-green-500 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">image</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isPdf(file.mimeType)" class="text-red-500 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">picture_as_pdf</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isExcel(file.mimeType)" class="text-green-700 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">table_chart</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isWord(file.mimeType)" class="text-blue-600 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">description</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isVideo(file.mimeType)" class="text-purple-500 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">video_file</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isAudio(file.mimeType)" class="text-pink-500 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">audio_file</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isZip(file.mimeType)" class="text-orange-400 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">folder_zip</mat-icon>
                <mat-icon *ngIf="!file.isFolder && isGeneric(file.mimeType)" class="text-gray-400 flex-shrink-0" style="font-size:20px;width:20px;height:20px;line-height:20px;">insert_drive_file</mat-icon>
                <span class="text-sm text-gray-800 truncate font-medium">{{ file.name }}</span>
                <span *ngIf="file['encrypted']" title="AES-256 Encrypted" class="ml-1 text-xs text-violet-400 flex-shrink-0">
                  <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">lock</mat-icon>
                </span>
              </ng-container>
            </div>

            <!-- Owner (email) -->
            <div class="text-sm text-gray-500 truncate pr-2">{{ ownerDisplay }}</div>

            <!-- Size -->
            <div class="text-sm text-gray-500 text-right pr-4">{{ file.size || '-' }}</div>

            <!-- Date -->
            <div class="text-sm text-gray-500">{{ file.updatedAt | date:'MMM d, yyyy' }}</div>

            <!-- Item action menu -->
            <div class="relative flex justify-end" (click)="$event.stopPropagation()">
              <button type="button" (click)="toggleActionMenu(file)"
                [attr.aria-expanded]="isActionMenuOpen(file)"
                [attr.aria-label]="'Actions for ' + file.name"
                class="flex h-6 w-6 items-center justify-center rounded-lg text-gray-500 hover:bg-violet-100 hover:text-violet-700">
                <mat-icon class="text-violet-600">more_vert</mat-icon>
              </button>
              <div *ngIf="isActionMenuOpen(file)" role="menu"
                class="absolute right-0 top-full z-50 max-h-80 w-45 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 text-sm shadow-xl">
                <ng-container *ngIf="sidebarSection !== 'trash'">
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('preview', file)"
                    class="drive-action-item"><mat-icon class="text-indigo-500">visibility</mat-icon>Preview</button>
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('share', file)"
                    class="drive-action-item"><mat-icon class="text-green-600">share</mat-icon>Share</button>
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('download', file)"
                    class="drive-action-item"><mat-icon class="text-blue-600">download</mat-icon>Download</button>
                  <button *ngIf="isAiEditable(file)" type="button" role="menuitem" (click)="runFileAction('edit', file)"
                    class="drive-action-item"><mat-icon class="text-violet-600">auto_awesome</mat-icon>Edit with AI</button>
                  <div class="my-1 border-t border-gray-100"></div>
                  <button type="button" role="menuitem" (click)="runFileAction('cut', file)"
                    class="drive-action-item"><mat-icon class="text-orange-500">content_cut</mat-icon>Cut</button>
                  <button type="button" role="menuitem" (click)="runFileAction('copy', file)"
                    class="drive-action-item"><mat-icon class="text-cyan-600">content_copy</mat-icon>Copy</button>
                  <button *ngIf="clipboardItems.length > 0" type="button" role="menuitem" (click)="runFileAction('paste', file)"
                    class="drive-action-item"><mat-icon class="text-emerald-600">content_paste</mat-icon>{{ file.isFolder ? 'Paste into folder' : 'Paste here' }}</button>
                  <button type="button" role="menuitem" (click)="runFileAction('copyTo', file)"
                    class="drive-action-item"><mat-icon class="text-teal-600">drive_file_move</mat-icon>Copy to</button>
                  <button type="button" role="menuitem" (click)="runFileAction('moveTo', file)"
                    class="drive-action-item"><mat-icon class="text-amber-600">drive_file_move</mat-icon>Move to</button>
                  <div class="my-1 border-t border-gray-100"></div>
                  <button type="button" role="menuitem" (click)="runFileAction('rename', file)"
                    class="drive-action-item"><mat-icon class="text-yellow-600">edit</mat-icon>Rename</button>
                  <button type="button" role="menuitem" (click)="runFileAction('delete', file)"
                    class="drive-action-item text-red-600"><mat-icon class="text-red-600">delete</mat-icon>Delete</button>
                </ng-container>
                <ng-container *ngIf="sidebarSection === 'trash'">
                  <button type="button" role="menuitem" (click)="runFileAction('restore', file)"
                    class="drive-action-item"><mat-icon class="text-violet-600">restore</mat-icon>Restore</button>
                  <button type="button" role="menuitem" (click)="runFileAction('remove', file)"
                    class="drive-action-item text-red-600"><mat-icon class="text-red-600">delete_forever</mat-icon>Remove from list</button>
                </ng-container>
              </div>
            </div>
          </div>
        </div>

        <!--          GRID VIEW          -->
        <div *ngIf="!isLoading && filteredFiles.length > 0 && !listView"
          class="grid gap-3" style="grid-template-columns: repeat(auto-fill, minmax(130px, 1fr))">
          <div *ngFor="let file of filteredFiles"
            (click)="onItemClick(file)"
            class="relative flex flex-col items-center p-3 rounded-xl border border-gray-200 hover:bg-violet-50 hover:border-violet-300 transition cursor-pointer group bg-white shadow-sm">

            <input type="checkbox" [ngModel]="file.selected === true"
              (ngModelChange)="file.selected = $event"
              (click)="$event.stopPropagation()"
              [attr.aria-label]="'Select ' + file.name"
              class="absolute top-2 left-2 z-10 h-4 w-4 accent-violet-600">

            <!-- Rename overlay -->
            <div *ngIf="renamingFile === file.name" class="absolute inset-0 bg-white rounded-xl border-2 border-violet-400 flex flex-col items-center justify-center p-2 z-10">
              <input [(ngModel)]="renameValue" (keyup.enter)="confirmRename(file)" (keyup.escape)="renamingFile=''"
                (click)="$event.stopPropagation()"
                class="w-full px-2 py-1 border border-gray-300 rounded text-xs mb-2 text-center" autofocus>
              <div class="flex gap-1">
                <button (click)="confirmRename(file); $event.stopPropagation()" class="px-2 py-1 bg-violet-600 text-white rounded text-xs">OK</button>
                <button (click)="renamingFile=''; $event.stopPropagation()" class="px-2 py-1 bg-gray-200 rounded text-xs">&times;</button>
              </div>
            </div>

            <!-- Lock badge -->
            <div *ngIf="!file.isFolder" class="absolute top-2 right-2 text-violet-300 text-xs" title="AES-256 Encrypted">
              <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">lock</mat-icon>
            </div>

            <!-- Icon -->
            <div class="mb-2 flex items-center justify-center" style="height:52px">
              <mat-icon *ngIf="file.isFolder" class="text-amber-400" style="font-size:46px;width:46px;height:46px;line-height:46px;">folder</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isImage(file.mimeType)" class="text-green-500" style="font-size:46px;width:46px;height:46px;line-height:46px;">image</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isPdf(file.mimeType)" class="text-red-500" style="font-size:46px;width:46px;height:46px;line-height:46px;">picture_as_pdf</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isExcel(file.mimeType)" class="text-green-700" style="font-size:46px;width:46px;height:46px;line-height:46px;">table_chart</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isWord(file.mimeType)" class="text-blue-600" style="font-size:46px;width:46px;height:46px;line-height:46px;">description</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isVideo(file.mimeType)" class="text-purple-500" style="font-size:46px;width:46px;height:46px;line-height:46px;">video_file</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isAudio(file.mimeType)" class="text-pink-500" style="font-size:46px;width:46px;height:46px;line-height:46px;">audio_file</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isZip(file.mimeType)" class="text-orange-400" style="font-size:46px;width:46px;height:46px;line-height:46px;">folder_zip</mat-icon>
              <mat-icon *ngIf="!file.isFolder && isGeneric(file.mimeType)" class="text-gray-400" style="font-size:46px;width:46px;height:46px;line-height:46px;">insert_drive_file</mat-icon>
            </div>

            <p class="text-xs text-gray-700 text-center break-all leading-tight font-medium" style="-webkit-line-clamp:2;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden">{{ file.name }}</p>
            <p *ngIf="file.size" class="text-xs text-gray-400 mt-0.5">{{ file.size }}</p>

            <!-- Item action menu -->
            <div class="absolute right-2 top-2 z-20" (click)="$event.stopPropagation()">
              <button type="button" (click)="toggleActionMenu(file)"
                [attr.aria-expanded]="isActionMenuOpen(file)"
                [attr.aria-label]="'Actions for ' + file.name"
                class="flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 text-gray-500 shadow-sm hover:bg-violet-100 hover:text-violet-700">
                <mat-icon class="text-violet-600">more_vert</mat-icon>
              </button>
              <div *ngIf="isActionMenuOpen(file)" role="menu"
                class="absolute right-0 top-full z-50 max-h-80 w-52 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 text-sm shadow-xl">
                <ng-container *ngIf="sidebarSection !== 'trash'">
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('preview', file)"
                    class="drive-action-item"><mat-icon class="text-indigo-500">visibility</mat-icon>Preview</button>
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('share', file)"
                    class="drive-action-item"><mat-icon class="text-green-600">share</mat-icon>Share</button>
                  <button *ngIf="!file.isFolder" type="button" role="menuitem" (click)="runFileAction('download', file)"
                    class="drive-action-item"><mat-icon class="text-blue-600">download</mat-icon>Download</button>
                  <button *ngIf="isAiEditable(file)" type="button" role="menuitem" (click)="runFileAction('edit', file)"
                    class="drive-action-item"><mat-icon class="text-violet-600">auto_awesome</mat-icon>Edit with AI</button>
                  <div class="my-1 border-t border-gray-100"></div>
                  <button type="button" role="menuitem" (click)="runFileAction('cut', file)"
                    class="drive-action-item"><mat-icon class="text-orange-500">content_cut</mat-icon>Cut</button>
                  <button type="button" role="menuitem" (click)="runFileAction('copy', file)"
                    class="drive-action-item"><mat-icon class="text-cyan-600">content_copy</mat-icon>Copy</button>
                  <button *ngIf="clipboardItems.length > 0" type="button" role="menuitem" (click)="runFileAction('paste', file)"
                    class="drive-action-item"><mat-icon class="text-emerald-600">content_paste</mat-icon>{{ file.isFolder ? 'Paste into folder' : 'Paste here' }}</button>
                  <button type="button" role="menuitem" (click)="runFileAction('copyTo', file)"
                    class="drive-action-item"><mat-icon class="text-teal-600">drive_file_move</mat-icon>Copy to</button>
                  <button type="button" role="menuitem" (click)="runFileAction('moveTo', file)"
                    class="drive-action-item"><mat-icon class="text-amber-600">drive_file_move</mat-icon>Move to</button>
                  <div class="my-1 border-t border-gray-100"></div>
                  <button type="button" role="menuitem" (click)="runFileAction('rename', file)"
                    class="drive-action-item"><mat-icon class="text-yellow-600">edit</mat-icon>Rename</button>
                  <button type="button" role="menuitem" (click)="runFileAction('delete', file)"
                    class="drive-action-item text-red-600"><mat-icon class="text-red-600">delete</mat-icon>Delete</button>
                </ng-container>
                <ng-container *ngIf="sidebarSection === 'trash'">
                  <button type="button" role="menuitem" (click)="runFileAction('restore', file)"
                    class="drive-action-item"><mat-icon class="text-violet-600">restore</mat-icon>Restore</button>
                  <button type="button" role="menuitem" (click)="runFileAction('remove', file)"
                    class="drive-action-item text-red-600"><mat-icon class="text-red-600">delete_forever</mat-icon>Remove from list</button>
                </ng-container>
              </div>
            </div>
          </div>
        </div>

      </div><!-- end file list panel -->

      <!--     RIGHT STORAGE PANEL                            -->
      <aside class="w-64 flex-shrink-0 bg-white border-l border-gray-200 py-5 px-4 overflow-y-auto hidden xl:flex flex-col gap-5">

        <h3 class="text-sm font-bold text-gray-700">Storage usage</h3>

        <!-- Arc gauge - 220 arc (7 o'clock  5 o'clock over the top) -->
        <div class="flex flex-col items-center">
          <div class="relative mx-auto" style="width:160px;height:110px">
            <svg viewBox="0 0 120 85" class="w-full h-full" overflow="visible">
              <!-- Background track -->
              <path d="M13,77.1 A50,50 0 1,1 107,77.1"
                fill="none" stroke="#ede9fe" stroke-width="9" stroke-linecap="round"/>
              <!-- Filled arc -->
              <path d="M13,77.1 A50,50 0 1,1 107,77.1"
                fill="none" stroke="#7c3aed" stroke-width="9" stroke-linecap="round"
                stroke-dasharray="192"
                [attr.stroke-dashoffset]="192 - (storagePercent/100)*192"
                style="transition:stroke-dashoffset 0.6s ease"/>
            </svg>
            <!-- Text overlay centered on arc circle (center at ~60,60  ~71% down) -->
            <div class="absolute inset-0 flex flex-col items-center" style="padding-top:30%">
              <mat-icon class="text-gray-300 mb-0.5" style="font-size:14px;width:14px;height:14px;line-height:14px;">database</mat-icon>
              <span class="text-base font-bold text-gray-800 leading-none">{{ storageSummary.used }}</span>
              <span class="text-xs text-gray-400 mt-0.5">of {{ storageSummary.total }}</span>
            </div>
          </div>
          <!-- Usage bar -->
          <div class="w-full mt-1">
            <div class="w-full bg-violet-100 rounded-full h-1.5">
              <div class="bg-violet-600 h-1.5 rounded-full transition-all" [style.width.%]="storagePercent"></div>
            </div>
            <div class="flex justify-between text-xs text-gray-400 mt-1">
              <span>{{ storageSummary.used }}</span>
              <span>{{ storageSummary.total }}</span>
            </div>
          </div>
        </div>

        <!-- Type breakdown -->
        <div class="flex flex-col gap-2.5">
          <div *ngFor="let t of storageTypeBreakdown" class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" [style.background-color]="t.bgColor">
              <mat-icon class="text-sm" [style.color]="t.color" style="font-size:16px;width:16px;height:16px;line-height:16px;">{{ resolveMaterialIcon(t.icon) }}</mat-icon>
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-xs font-semibold text-gray-700">{{ t.label }}</div>
              <div class="text-xs text-gray-400">{{ t.count }} Files  {{ t.size }}</div>
            </div>
          </div>
        </div>

        <!-- <div class="mt-auto rounded-2xl bg-gray-50 border border-gray-200 p-4 text-center">
          <div class="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center mx-auto mb-2 shadow-sm">
            <mat-icon class="text-gray-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">paid</mat-icon>
          </div>
          <p class="text-sm font-semibold text-gray-700 mb-1">Get more space for your files</p>
          <p class="text-xs text-gray-400 mb-3">Upgrade your account to pro to get more storage</p>
          <button class="w-full py-2 bg-gray-900 text-white text-xs font-semibold rounded-xl hover:bg-gray-700 transition">
            Upgrade to pro
          </button>
        </div> -->

      </aside>

    </div><!-- end scrollable body -->
  </main><!-- end main -->

  <!--                                                       
       DOCUMENT VIEWER MODAL
                                                          -->
  <div *ngIf="viewerOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70" (click)="closeViewer()">
    <div class="relative bg-white rounded-2xl shadow-2xl flex flex-col p-3 pt-0" style="width:92vw;max-width:1100px;height:88vh" (click)="$event.stopPropagation()">
      <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 flex-shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <mat-icon class="text-violet-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">visibility</mat-icon>
          <span class="font-semibold text-gray-800 truncate text-sm">{{ viewerFile?.name }}</span>
          <span class="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{{ viewerFile?.size }}</span>
          <span class="text-xs text-violet-500 bg-violet-50 px-2 py-0.5 rounded-full flex items-center gap-1">
            <mat-icon style="font-size:12px;width:12px;height:12px;line-height:12px;">lock</mat-icon> AES-256
          </span>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <button (click)="shareFile(viewerFile!)" class="px-3 py-1.5 bg-green-50 text-green-600 border border-green-200 rounded-lg text-xs font-medium hover:bg-green-100 transition flex items-center gap-1">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">share</mat-icon> Share
          </button>
          <button (click)="downloadFile(viewerFile!)" class="px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg text-xs font-medium hover:bg-blue-100 transition flex items-center gap-1">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">download</mat-icon> Download
          </button>
          <button *ngIf="viewerFile && isAiEditable(viewerFile)" (click)="openAiEditModal(viewerFile)" class="px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg text-xs font-medium hover:bg-blue-100 transition flex items-center gap-1">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">auto_awesome</mat-icon> Edit with AI
          </button>
          <button (click)="closeViewer()" class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 text-lg leading-none">&times;</button>
        </div>
      </div>
      <div class="flex-1 overflow-auto bg-gray-50 flex items-center justify-center rounded-b-2xl">
        <img *ngIf="viewerType === 'image'" [src]="viewerUrl" alt="preview" class="max-w-full max-h-full object-contain rounded shadow">
        <iframe *ngIf="viewerType === 'pdf'" [src]="viewerSafeUrl" class="w-full h-full border-0 rounded-b-2xl" allow="fullscreen"></iframe>
        <video *ngIf="viewerType === 'video'" controls class="max-w-full max-h-full rounded shadow">
          <source [src]="viewerUrl" [type]="viewerFile?.mimeType">
        </video>
        <div *ngIf="viewerType === 'audio'" class="flex flex-col items-center gap-6 p-12">
          <mat-icon class="text-pink-400" style="font-size:56px;width:56px;height:56px;line-height:56px;">audio_file</mat-icon>
          <p class="text-gray-600 font-medium">{{ viewerFile?.name }}</p>
          <audio controls class="w-80"><source [src]="viewerUrl" [type]="viewerFile?.mimeType"></audio>
        </div>
        <pre *ngIf="viewerType === 'text'" class="w-full h-full overflow-auto p-6 text-xs text-gray-700 bg-white font-mono whitespace-pre-wrap">{{ viewerText }}</pre>
        <iframe *ngIf="viewerType === 'office'" [src]="viewerSafeUrl" class="w-full h-full border-0 rounded-b-2xl" allow="fullscreen"></iframe>
        <div *ngIf="viewerType === 'unsupported'" class="flex flex-col items-center gap-4 p-12 text-gray-400">
          <mat-icon style="font-size:56px;width:56px;height:56px;line-height:56px;">help</mat-icon>
          <p class="text-sm">Preview not available for this file type.</p>
          <button (click)="downloadFile(viewerFile!)" class="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm hover:bg-violet-700 flex items-center gap-2">
            <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">download</mat-icon> Download instead
          </button>
        </div>
      </div>
    </div>
  </div>

  <!--                                                       
       SHARE MODAL
                                                          -->
  <div *ngIf="shareModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60" (click)="shareModalOpen = false">
    <div class="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg mx-4" (click)="$event.stopPropagation()">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-bold text-gray-800 flex items-center gap-2">
          <mat-icon class="text-green-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">share</mat-icon> Share Document
        </h3>
        <button (click)="shareModalOpen = false" class="text-gray-400 hover:text-gray-700 text-xl leading-none">&times;</button>
      </div>
      <div *ngIf="shareGenerating" class="flex items-center justify-center py-8 text-gray-400">
        <mat-icon class="animate-spin text-violet-400 mr-3" style="font-size:24px;width:24px;height:24px;line-height:24px;">progress_activity</mat-icon>
        <span>Generating link...</span>
      </div>
      <div *ngIf="!shareGenerating && shareLink">
        <p class="text-sm text-gray-500 mb-3">
          <mat-icon class="mr-1 text-violet-400 align-middle" style="font-size:14px;width:14px;height:14px;line-height:14px;">lock</mat-icon>
          <strong>{{ shareFileName }}</strong>
          <span class="ml-2 text-xs bg-violet-50 text-violet-600 px-2 py-0.5 rounded-full">AES-256 encrypted</span>
        </p>
        <div class="flex gap-2 mb-3">
          <input readonly [value]="shareLink" class="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-sm bg-gray-50" (click)="$any($event.target).select()">
          <button (click)="downloadShareFile()" class="px-4 py-2 rounded-xl text-sm font-medium transition flex items-center gap-1 bg-blue-600 text-white hover:bg-blue-700">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">download</mat-icon>
            Download
          </button>
        </div>
        <div class="flex gap-2 mb-4">
          <input readonly [value]="shareViewerLink" class="flex-1 px-3 py-2 border border-indigo-200 rounded-xl text-sm bg-indigo-50 text-indigo-700" (click)="$any($event.target).select()">
          <button (click)="copyViewerLink()" class="px-4 py-2 rounded-xl text-sm font-medium transition flex items-center gap-1"
            [class]="viewerLinkCopied ? 'bg-indigo-100 text-indigo-700' : 'bg-indigo-600 text-white hover:bg-indigo-700'">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">{{ viewerLinkCopied ? 'check' : 'content_copy' }}</mat-icon>
            {{ viewerLinkCopied ? 'Copied!' : 'Copy View Link' }}
          </button>
        </div>
        <div class="flex items-center gap-3 text-sm text-gray-500 pt-3 border-t border-gray-100">
          <mat-icon class="text-gray-400" style="font-size:14px;width:14px;height:14px;line-height:14px;">schedule</mat-icon>
          <span>Expires in</span>
          <select [(ngModel)]="shareExpiryHours" (change)="reshareFile()" class="px-2 py-1 border border-gray-300 rounded-lg text-sm">
            <option [value]="1">1 hour</option>
            <option [value]="24">24 hours</option>
            <option [value]="48">48 hours</option>
            <option [value]="72">3 days</option>
            <option [value]="168">7 days</option>
            <option [value]="720">30 days</option>
          </select>
          <span class="text-xs text-gray-400">{{ shareExpiresAt }}</span>
        </div>
      </div>
    </div>
  </div>

  <!--                                                       
       COPY / MOVE DESTINATION MODAL
                                                          -->
  <div *ngIf="transferDialogOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
    (click)="closeTransferDialog()">
    <div class="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl mx-4"
      role="dialog" aria-modal="true" [attr.aria-label]="transferDialogMode === 'copy' ? 'Copy items' : 'Move items'"
      (click)="$event.stopPropagation()">
      <h3 class="mb-3 text-base font-bold text-gray-800">
        {{ transferDialogMode === 'copy' ? 'Copy to' : 'Move to' }}
      </h3>
      <nav aria-label="Destination folder" class="mb-3 flex flex-wrap items-center gap-1 text-sm">
        <button (click)="navigateDestinationTo('')" class="font-medium text-violet-700 hover:underline">
          All files
        </button>
        <ng-container *ngFor="let crumb of destinationBreadcrumbs">
          <mat-icon class="text-gray-400" style="font-size:12px;width:12px;height:12px;line-height:12px;">chevron_right</mat-icon>
          <button (click)="navigateDestinationTo(crumb.path)" class="text-violet-700 hover:underline">
            {{ crumb.label }}
          </button>
        </ng-container>
      </nav>

      <p class="mb-2 text-xs text-gray-500">
        Destination: <strong>{{ destinationPath || 'Drive root' }}</strong>
      </p>

      <div class="max-h-56 overflow-y-auto rounded-xl border border-gray-200">
        <div *ngIf="isLoadingDestination" class="p-4 text-center text-sm text-gray-500">
          Loading folders...
        </div>
        <div *ngIf="!isLoadingDestination && destinationFolders.length === 0" class="p-4 text-center text-sm text-gray-500">
          No folders here. You can create one below.
        </div>
        <button *ngFor="let folder of destinationFolders"
          (click)="navigateDestinationInto(folder.name)"
          [disabled]="isLoadingDestination || isTransferring"
          class="flex w-full items-center gap-2 border-b border-gray-100 px-3 py-3 text-left text-sm text-gray-700 hover:bg-violet-50 last:border-b-0 disabled:opacity-50">
          <mat-icon class="text-amber-400" style="font-size:18px;width:18px;height:18px;line-height:18px;">folder</mat-icon>
          <span class="min-w-0 flex-1 truncate">{{ folder.name }}</span>
          <mat-icon class="text-gray-400" style="font-size:16px;width:16px;height:16px;line-height:16px;">chevron_right</mat-icon>
        </button>
      </div>

      <div class="mt-3 flex gap-2">
        <input type="text" [(ngModel)]="newDestinationFolderName" (keyup.enter)="createDestinationFolder()"
          placeholder="New folder name"
          [disabled]="isLoadingDestination || isTransferring"
          class="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-200">
        <button (click)="createDestinationFolder()"
          [disabled]="isLoadingDestination || isTransferring || !newDestinationFolderName.trim()"
          class="rounded-xl border border-violet-300 px-3 py-2 text-sm font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-50">
          Create folder
        </button>
      </div>
      <p *ngIf="destinationError" role="alert" class="mt-2 text-sm text-red-600">
        {{ destinationError }}
      </p>

      <div class="mt-4 flex justify-end gap-2">
        <button (click)="closeTransferDialog()" [disabled]="isTransferring"
          class="rounded-xl bg-gray-100 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200 disabled:opacity-50">
          Cancel
        </button>
        <button (click)="confirmTransfer()" [disabled]="isTransferring || isLoadingDestination || !!destinationError"
          class="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
          {{ isTransferring ? 'Working...' : (transferDialogMode === 'copy' ? 'Copy here' : 'Move here') }}
        </button>
      </div>
    </div>
  </div>

  <!-- Delete confirmation modal -->
  <div *ngIf="confirmDeleteOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" (click)="cancelDelete()">
    <div class="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4" (click)="$event.stopPropagation()">
      <div class="flex flex-col items-center text-center gap-4">
        <div class="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center">
          <mat-icon class="text-red-500" style="font-size:24px;width:24px;height:24px;line-height:24px;">delete</mat-icon>
        </div>
        <div>
          <h3 class="text-base font-bold text-gray-800 mb-1">Delete file?</h3>
          <p class="text-sm text-gray-500">
            Are you sure you want to delete<br>
            <span class="font-semibold text-gray-700 break-all">"{{ confirmDeleteFile?.name }}"</span>?
          </p>
          <p class="text-xs text-gray-400 mt-2">This action cannot be undone.</p>
        </div>
        <div class="flex gap-3 w-full">
          <button (click)="cancelDelete()"
            class="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition">
            Cancel
          </button>
          <button (click)="confirmDelete()"
            class="flex-1 py-2.5 bg-red-500 text-white rounded-xl text-sm font-medium hover:bg-red-600 transition flex items-center justify-center gap-2">
            <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">delete</mat-icon> Delete
          </button>
        </div>
      </div>
    </div>
  </div>

  <!--                                                       
       AI DOCUMENT MODAL
                                                          -->
  <div *ngIf="aiDocModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" (click)="closeAiDocumentModal()">
    <div class="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-2xl mx-4" (click)="$event.stopPropagation()">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-bold text-gray-800 flex items-center gap-2">
          <mat-icon class="text-blue-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">auto_awesome</mat-icon> AI Document Generator
        </h3>
        <button (click)="closeAiDocumentModal()" class="text-gray-400 hover:text-gray-700 text-xl leading-none">&times;</button>
      </div>

      <div class="grid gap-4">
        <div class="flex flex-wrap gap-2">
          <button *ngFor="let t of aiDocTemplates" (click)="applyAiDocTemplate(t.prompt)"
            class="px-2 py-1 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition">
            {{ t.label }}
          </button>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">What do you want to generate?</label>
          <textarea
            [(ngModel)]="aiDocPrompt"
            rows="4"
            placeholder="Example: Create a project status report for sprint 14 with risks, completed work and next steps."
            class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-400 focus:border-transparent resize-y"></textarea>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Document Type</label>
            <select [(ngModel)]="aiDocType" class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
              <option value="report">Report</option>
              <option value="proposal">Proposal</option>
              <option value="email">Email Draft</option>
              <option value="minutes">Meeting Minutes</option>
              <option value="note">General Note</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Tone</label>
            <select [(ngModel)]="aiDocTone" class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
              <option value="professional">Professional</option>
              <option value="formal">Formal</option>
              <option value="friendly">Friendly</option>
              <option value="technical">Technical</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Word Limit</label>
            <input type="number" min="100" max="2500" step="50" [(ngModel)]="aiDocMaxWords"
              class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Format</label>
            <select [(ngModel)]="aiDocFormat" class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
              <option value="txt">.txt</option>
              <option value="md">.md</option>
              <option value="pdf">.pdf</option>
              <option value="docx">.docx</option>
            </select>
          </div>
        </div>

        <label class="inline-flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" [(ngModel)]="aiDocIncludeHeadings" class="w-4 h-4 accent-blue-600">
          Include section headings
        </label>
      </div>

      <div class="flex items-center justify-end gap-3 mt-5">
        <button (click)="closeAiDocumentModal()" [disabled]="aiDocGenerating"
          class="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 disabled:opacity-60">Cancel</button>
        <button (click)="generateAiDocument()" [disabled]="aiDocGenerating"
          class="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 flex items-center gap-2">
          <mat-icon *ngIf="aiDocGenerating" class="animate-spin" style="font-size:16px;width:16px;height:16px;line-height:16px;">progress_activity</mat-icon>
          <mat-icon *ngIf="!aiDocGenerating" style="font-size:16px;width:16px;height:16px;line-height:16px;">note_add</mat-icon>
          {{ aiDocGenerating ? 'Generating...' : 'Generate and Save' }}
        </button>
      </div>
    </div>
  </div>

  <!--                                                       
       EDIT WITH AI MODAL
                                                          -->
  <div *ngIf="aiEditModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" (click)="closeAiEditModal()">
    <div class="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-2xl mx-4" (click)="$event.stopPropagation()">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-bold text-gray-800 flex items-center gap-2">
          <mat-icon class="text-blue-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">edit_note</mat-icon> Edit with AI
        </h3>
        <button (click)="closeAiEditModal()" class="text-gray-400 hover:text-gray-700 text-xl leading-none">&times;</button>
      </div>

      <p class="text-sm text-gray-500 mb-3">Document: <span class="font-medium text-gray-700">{{ aiEditFileName }}</span></p>

      <div class="grid gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">How should AI edit this document?</label>
          <textarea
            [(ngModel)]="aiEditInstruction"
            rows="4"
            placeholder="Example: Rewrite this in a more formal tone and add a short executive summary at the top."
            class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-400 focus:border-transparent resize-y"></textarea>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Tone</label>
            <select [(ngModel)]="aiEditTone" class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
              <option value="professional">Professional</option>
              <option value="formal">Formal</option>
              <option value="friendly">Friendly</option>
              <option value="technical">Technical</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Word Limit</label>
            <input type="number" min="100" max="2500" step="50" [(ngModel)]="aiEditMaxWords"
              class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1 uppercase">Save As</label>
            <select [(ngModel)]="aiEditFormat" class="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
              <option value="txt">.txt</option>
              <option value="md">.md</option>
              <option value="pdf">.pdf</option>
              <option value="docx">.docx</option>
            </select>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 mt-5">
        <button (click)="closeAiEditModal()" [disabled]="aiEditProcessing"
          class="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 disabled:opacity-60">Cancel</button>
        <button (click)="submitAiEdit()" [disabled]="aiEditProcessing"
          class="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 flex items-center gap-2">
          <mat-icon *ngIf="aiEditProcessing" class="animate-spin" style="font-size:16px;width:16px;height:16px;line-height:16px;">progress_activity</mat-icon>
          <mat-icon *ngIf="!aiEditProcessing" style="font-size:16px;width:16px;height:16px;line-height:16px;">description</mat-icon>
          {{ aiEditProcessing ? 'Applying...' : 'Apply and Save' }}
        </button>
      </div>
    </div>
  </div>

</div>
  `,
  styles: [`
    .drive-action-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      width: 100%;
      padding: 0.5rem 0.75rem;
      color: #374151;
      text-align: left;
    }
    .drive-action-item:hover { background: #f5f3ff; }
    .drive-action-item mat-icon {
      width: 1.125rem;
      height: 1.125rem;
      font-size: 1.125rem;
      line-height: 1.125rem;
    }
  `]
})
export class CloudDriveComponent implements OnInit {
  files: DriveFile[] = [];
  filteredFiles: DriveFile[] = [];
  currentPath = '';
  breadcrumbs: { label: string; path: string }[] = [];
  searchQuery = '';
  isLoading = false;
  errorMessage = '';
  userEmail = '';
  listView = true;
  sidebarSection: 'all' | 'recent' | 'docs' | 'images' | 'videos' | 'audios' | 'trash' = 'all';

  //    Viewer state                                
  viewerOpen = false;
  viewerFile: DriveFile | null = null;
  viewerType: 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'office' | 'unsupported' = 'unsupported';
  viewerUrl = '';
  viewerSafeUrl: SafeResourceUrl = '';
  viewerText = '';

  //    Share state                                 
  shareModalOpen = false;
  shareGenerating = false;
  shareFile_: DriveFile | null = null;
  shareLink = '';
  shareViewerLink = '';
  shareFileName = '';
  shareExpiresAt = '';
  shareExpiryHours = 72;
  shareCopied = false;
  viewerLinkCopied = false;

  showNewFolder = false;
  newFolderName = '';
  renamingFile = '';
  renameValue = '';
  uploadQueue: { name: string; progress: number }[] = [];
  clipboardItems: DriveClipboardItem[] = [];
  clipboardMode: DriveTransferMode | null = null;
  transferDialogOpen = false;
  transferDialogMode: DriveTransferMode = 'copy';
  destinationPath = '';
  destinationFolders: DriveFile[] = [];
  isLoadingDestination = false;
  newDestinationFolderName = '';
  destinationError = '';
  transferSourcePaths: string[] = [];
  transferError = '';
  isTransferring = false;
  openActionMenuPath: string | null = null;

  //    Delete confirmation                         
  confirmDeleteOpen = false;
  confirmDeleteFile: DriveFile | null = null;

  //    Deleted files (trash)                      
  deletedFiles: DriveFile[] = [];

  //    Storage stats (computed after load)        
  storagePercent = 40;
  storageSummary = { used: '104.6 GB', total: '256 GB' };
  storageTypeBreakdown: { label: string; count: number; size: string; icon: string; color: string; bgColor: string }[] = [];

  aiDocModalOpen = false;
  aiDocGenerating = false;
  aiDocPrompt = '';
  aiDocType = 'report';
  aiDocTone = 'professional';
  aiDocIncludeHeadings = true;
  aiDocMaxWords = 500;
  aiDocFormat: 'txt' | 'md' | 'pdf' | 'docx' = 'txt';
  readonly aiDocTemplates = [
    { label: 'Status Report', prompt: 'Create a weekly project status report with completed work, in-progress items, blockers, risks, and next steps.' },
    { label: 'Meeting Minutes', prompt: 'Create meeting minutes with agenda, key discussion points, decisions, owners, and action items.' },
    { label: 'Proposal', prompt: 'Create a business proposal with problem statement, solution, scope, timeline, and estimated cost.' },
    { label: 'Formal Email', prompt: 'Draft a formal client email with context, summary, requested actions, and a polite closing.' }
  ];

  aiEditModalOpen = false;
  aiEditProcessing = false;
  aiEditFile: DriveFile | null = null;
  aiEditFileName = '';
  aiEditOriginalContent = '';
  aiEditInstruction = '';
  aiEditTone = 'professional';
  aiEditMaxWords = 500;
  aiEditFormat: 'txt' | 'md' | 'pdf' | 'docx' = 'txt';

  readonly typePills = [
    { label: 'Documents', color: '#3b82f6' },
    { label: 'Image',     color: '#7c3aed' },
    { label: 'Video',     color: '#a78bfa' },
    { label: 'Audio',     color: '#f59e0b' },
    { label: 'ZIP',       color: '#ef4444' }
  ];

  get ownerDisplay() { return this.userEmail || '-'; }
  get folderCount()  { return this.files.filter(f => f.isFolder).length; }
  get fileCount()    { return this.files.filter(f => !f.isFolder).length; }
  get selectedFiles() { return this.files.filter(file => file.selected === true); }
  get destinationBreadcrumbs() {
    if (!this.destinationPath) return [];
    const parts = this.destinationPath.split('/');
    return parts.map((label, index) => ({
      label,
      path: parts.slice(0, index + 1).join('/')
    }));
  }

  get sectionTitle(): string {
    const map: Record<string, string> = {
      all: 'All files', recent: 'Recent files', docs: 'Documents', images: 'Images',
      videos: 'Videos', audios: 'Audios', trash: 'Deleted files'
    };
    return map[this.sidebarSection] || 'All files';
  }

  constructor(
    private driveService: DriveService,
    private sanitizer: DomSanitizer,
    private pageTitleService: PageTitleService,
    private cdr: ChangeDetectorRef,
    private aiService: AIService,
    private toastr: ToastrNotificationService
  ) {}

  ngOnInit() {
    this.pageTitleService.setTitle('Cloud Drive');
    this.userEmail = localStorage.getItem('userEmail') || '';
    Promise.resolve().then(() => {
    this.loadDeletedFiles();
    this.loadFiles();
    });
  }

  @HostListener('document:click')
  closeActionMenuOnOutsideClick() {
    if (this.openActionMenuPath !== null) {
      this.openActionMenuPath = null;
      this.cdr.detectChanges();
    }
  }

  @HostListener('document:keydown.escape')
  closeActionMenuOnEscape() {
    if (this.openActionMenuPath !== null) {
      this.openActionMenuPath = null;
      this.cdr.detectChanges();
    }
  }

  toggleActionMenu(file: DriveFile) {
    const path = this.getDriveFilePath(file);
    this.openActionMenuPath = this.openActionMenuPath === path ? null : path;
    this.cdr.detectChanges();
  }

  isActionMenuOpen(file: DriveFile): boolean {
    return this.openActionMenuPath === this.getDriveFilePath(file);
  }

  runFileAction(action: DriveFileAction, file: DriveFile) {
    this.openActionMenuPath = null;
    switch (action) {
      case 'preview': this.openViewer(file); break;
      case 'share': this.shareFile(file); break;
      case 'download': this.downloadFile(file); break;
      case 'edit': this.openAiEditModal(file); break;
      case 'cut': this.captureItems([file], 'move'); break;
      case 'copy': this.captureItems([file], 'copy'); break;
      case 'paste': this.pasteClipboard(file.isFolder ? this.getDriveFilePath(file) : this.currentPath); break;
      case 'copyTo': this.openTransferDialog('copy', file); break;
      case 'moveTo': this.openTransferDialog('move', file); break;
      case 'rename': this.startRename(file); break;
      case 'delete': this.deleteFile(file); break;
      case 'restore': this.restoreFile(file); break;
      case 'remove': this.removeFromTrash(file); break;
    }
    this.cdr.detectChanges();
  }

  setSidebarSection(section: typeof this.sidebarSection) {
    this.sidebarSection = section;
    if (section === 'trash') this.loadDeletedFiles();
    this.filterFiles();
  }

  loadFiles() {
    this.isLoading = true;
    this.errorMessage = '';
    this.driveService.list(this.currentPath).subscribe({
      next: (data: any[]) => {
        this.files = (data || []).map((f: any) => ({
          name: f.name || 'Unnamed',
          isFolder: f.isFolder === true,
          size: f.size || '',
          updatedAt: f.updatedAt || '',
          mimeType: f.mimeType || '',
          encrypted: f.encrypted === true
        }));
        this.filterFiles();        
        this.loadStorageInfo();
        this.isLoading = false;
       // this.cdr.detectChanges();
      },
      error: (err: any) => {
        const status = err?.status;
        const msg    = err?.error?.message || err?.message || '';
        this.errorMessage = status === 401
          ? 'Session expired - please log in again.'
          : status === 500
            ? `Server error: ${msg || 'check server logs.'}`
            : `Failed to load files (${status || 'network error'}). ${msg}`;
        this.files = [];
        this.filteredFiles = [];
        this.isLoading = false;
       // this.cdr.detectChanges();
      },complete: () => {
         this.loadStorageInfo();
        this.cdr.detectChanges();
      }
    });
  }

  loadStorageInfo() {
    this.driveService.storageInfo().subscribe({
      next: (info: any) => {
        this.storagePercent  = Math.min(100, Math.round(info.percentUsed ?? 0));
        this.storageSummary  = { used: info.usedFormatted ?? '0 B', total: info.limitFormatted ?? '100.0 GB' };
        this.storageTypeBreakdown = (info.breakdown ?? []).map((b: any) => ({
          label:   b.label,
          count:   b.count,
          size:    b.size,
          icon:    b.icon,
          color:   b.color,
          bgColor: b.bgColor
        }));
      },
      error: () => {}, // storage panel stays at defaults on error
      complete: () => { this.cdr.detectChanges(); }
    });
  }

  resolveMaterialIcon(rawIcon: any): string {
    const value = String(rawIcon ?? '').trim();
    if (!value) return 'insert_drive_file';
    if (/^[a-z0-9_]+$/i.test(value)) return value;

    const lowered = value.toLowerCase();
    const map: Record<string, string> = {
      'fa-file-word': 'description',
      'fa-file-pdf': 'picture_as_pdf',
      'fa-image': 'image',
      'fa-film': 'movie',
      'fa-music': 'audiotrack',
      'fa-folder': 'folder',
      'fa-file-audio': 'audio_file',
      'fa-file-video': 'video_file',
      'fa-file-excel': 'table_chart',
      'fa-file-zipper': 'folder_zip',
      'fa-file': 'insert_drive_file'
    };

    for (const key of Object.keys(map)) {
      if (lowered.includes(key)) return map[key];
    }

    return 'insert_drive_file';
  }

  filterFiles() {
    let list = [...this.files];

    // Section filter
    if (this.sidebarSection === 'recent') {
      // Sort by date descending, show the 20 most recent files only
      list = list.filter(f => !f.isFolder)
        .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
        .slice(0, 20);
    }
    if (this.sidebarSection === 'docs')   list = list.filter(f => !f.isFolder && (this.isWord(f.mimeType) || this.isPdf(f.mimeType) || this.isExcel(f.mimeType)));
    if (this.sidebarSection === 'images') list = list.filter(f => !f.isFolder && this.isImage(f.mimeType));
    if (this.sidebarSection === 'videos') list = list.filter(f => !f.isFolder && this.isVideo(f.mimeType));
    if (this.sidebarSection === 'audios') list = list.filter(f => !f.isFolder && this.isAudio(f.mimeType));
    if (this.sidebarSection === 'trash')  list = [...this.deletedFiles];

    // Search
    const q = this.searchQuery.toLowerCase().trim();
    if (q) list = list.filter(f => f.name.toLowerCase().includes(q));

    this.filteredFiles = list;
  }

  // computeStorage() replaced by loadStorageInfo() which fetches real data from backend

  onItemClick(file: DriveFile) {
    if (this.sidebarSection === 'trash') return;
    if (this.renamingFile === file.name) return;
    if (file.isFolder) { this.navigateInto(file.name); }
    else { this.openViewer(file); }
  }

  //    Document Viewer                             
  openViewer(file: DriveFile) {
    this.viewerFile = file;
    this.viewerText = '';
    const path = this.currentPath ? `${this.currentPath}/${file.name}` : file.name;
    const previewUrl = this.driveService.getPreviewUrl(path);
    this.viewerUrl = previewUrl;

    if (this.isImage(file.mimeType))     { this.viewerType = 'image'; }
    else if (this.isPdf(file.mimeType))  { this.viewerType = 'pdf'; this.viewerSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(previewUrl); }
    else if (this.isVideo(file.mimeType)){ this.viewerType = 'video'; }
    else if (this.isAudio(file.mimeType)){ this.viewerType = 'audio'; }
    else if (this.isOffice(file.mimeType)) {
      this.viewerType = 'office';
      this.viewerSafeUrl = '';
      this.driveService.generateShareLink(path, 1).subscribe({
        next: (res: any) => {
          const inlineUrl = this.driveService.getSharedFileUrl(res.token, true);
          this.viewerSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
            `https://docs.google.com/gview?url=${encodeURIComponent(inlineUrl)}&embedded=true`);
        },
        error: () => { this.viewerType = 'unsupported'; }
      });
    } else if (this.isText(file.mimeType)) {
      this.viewerType = 'text';
      fetch(previewUrl).then(r => r.text()).then(t => { this.viewerText = t; }).catch(() => { this.viewerType = 'unsupported'; });
    } else { this.viewerType = 'unsupported'; }

    this.viewerOpen = true;
  }

  closeViewer() {
    this.viewerOpen = false; this.viewerFile = null;
    this.viewerUrl = ''; this.viewerSafeUrl = ''; this.viewerText = '';
  }

  //    Share                                       
  shareFile(file: DriveFile) {
    this.shareFile_ = file; this.shareFileName = file.name;
    this.shareLink = ''; this.shareViewerLink = '';
    this.shareCopied = false; this.viewerLinkCopied = false;
    this.shareModalOpen = true;
    this._doShare();
  }
  reshareFile() { if (this.shareFile_) { this.shareLink = ''; this.shareViewerLink = ''; this._doShare(); } }
  private _doShare() {
    if (!this.shareFile_) return;
    const path = this.currentPath ? `${this.currentPath}/${this.shareFile_.name}` : this.shareFile_.name;
    this.shareGenerating = true;
    this.driveService.generateShareLink(path, this.shareExpiryHours).subscribe({
      next: (res: any) => {
        this.shareLink = res.shareUrl;
        this.shareViewerLink = this.driveService.getSharedFileUrl(res.token, true);
        this.shareExpiresAt = new Date(res.expiresAt).toLocaleString();
        this.shareGenerating = false;
      },
      error: () => { this.errorMessage = 'Failed to generate share link.'; this.shareModalOpen = false; this.shareGenerating = false; }
    });
  }
  downloadShareFile() {
    const a = document.createElement('a');
    a.href = this.shareLink;
    a.target = '_blank';
    a.click();
  }
  copyViewerLink() { navigator.clipboard.writeText(this.shareViewerLink).then(() => { this.viewerLinkCopied = true; setTimeout(() => this.viewerLinkCopied = false, 2500); }); }

  //    Navigation                                  
  navigateInto(folderName: string) {
    this.currentPath = this.currentPath ? `${this.currentPath}/${folderName}` : folderName;
    this.buildBreadcrumbs(); this.searchQuery = ''; this.sidebarSection = 'all'; this.loadFiles();
  }
  navigateTo(path: string) {
    this.currentPath = path; this.buildBreadcrumbs(); this.searchQuery = ''; this.loadFiles();
  }
  buildBreadcrumbs() {
    if (!this.currentPath) { this.breadcrumbs = []; return; }
    const parts = this.currentPath.split('/');
    this.breadcrumbs = parts.map((label, i) => ({ label, path: parts.slice(0, i + 1).join('/') }));
  }

  //    Upload                                      
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    Array.from(input.files).forEach(f => this.uploadFile(f));
    input.value = '';
  }
  uploadFile(file: File) {
    const entry = { name: file.name, progress: 0 };
    this.uploadQueue.push(entry);
    this.driveService.upload(this.currentPath, file).subscribe({
      next: (event: any) => {
        if (event.type === HttpEventType.UploadProgress && event.total)
          entry.progress = Math.round((100 * event.loaded) / event.total);
        else if (event.type === HttpEventType.Response) {
          entry.progress = 100;
          setTimeout(() => { this.uploadQueue = this.uploadQueue.filter(u => u !== entry); this.loadFiles(); }, 1200);
        }
      },
      error: () => { this.errorMessage = `Failed to upload "${file.name}".`; this.uploadQueue = this.uploadQueue.filter(u => u !== entry); }
    });
  }

  uploadFileWithToast(file: File) {
    const entry = { name: file.name, progress: 0 };
    this.uploadQueue.push(entry);
    this.driveService.upload(this.currentPath, file).subscribe({
      next: (event: any) => {
        if (event.type === HttpEventType.UploadProgress && event.total)
          entry.progress = Math.round((100 * event.loaded) / event.total);
        else if (event.type === HttpEventType.Response) {
          entry.progress = 100;
          this.toastr.showSuccess(`${file.name} uploaded successfully`, 'AI Document Saved');
          setTimeout(() => { this.uploadQueue = this.uploadQueue.filter(u => u !== entry); this.loadFiles(); }, 1200);
        }
      },
      error: () => {
        this.errorMessage = `Failed to upload "${file.name}".`;
        this.uploadQueue = this.uploadQueue.filter(u => u !== entry);
      }
    });
  }

  //    CRUD                                        
  cutSelected() {
    this.captureSelectedItems('move');
  }

  copySelected() {
    this.captureSelectedItems('copy');
  }

  private captureSelectedItems(mode: DriveTransferMode) {
    const selected = this.selectedFiles;
    if (selected.length === 0) return;

    this.captureItems(selected, mode);
  }

  private captureItems(files: DriveFile[], mode: DriveTransferMode) {
    if (files.length === 0) return;
    this.clipboardItems = files.map(file => ({
      path: this.getDriveFilePath(file),
      name: file.name
    }));
    this.clipboardMode = mode;
    this.transferError = '';
    this.toastr.showSuccess(
      `${files.length} item(s) ${mode === 'move' ? 'cut' : 'copied'}.`,
      'Cloud Drive'
    );
    this.cdr.detectChanges();
  }

  pasteClipboard(targetFolder = this.currentPath) {
    if (this.clipboardItems.length === 0 || !this.clipboardMode) return;
    this.transferItems(
      this.clipboardItems.map(item => item.path),
      targetFolder,
      this.clipboardMode,
      this.clipboardMode === 'move'
    );
  }

  clearClipboard() {
    this.clipboardItems = [];
    this.clipboardMode = null;
    this.transferError = '';
    this.cdr.detectChanges();
  }

  openTransferDialog(mode: DriveTransferMode, file?: DriveFile) {
    const selected = file ? [file] : this.selectedFiles;
    if (selected.length === 0) return;

    this.transferDialogMode = mode;
    this.transferSourcePaths = selected.map(file => this.getDriveFilePath(file));
    this.destinationPath = '';
    this.destinationFolders = [];
    this.newDestinationFolderName = '';
    this.destinationError = '';
    this.transferError = '';
    this.transferDialogOpen = true;
    this.loadDestinationFolders();
    this.cdr.detectChanges();
  }

  closeTransferDialog() {
    if (this.isTransferring) return;
    this.transferDialogOpen = false;
    this.transferSourcePaths = [];
    this.destinationPath = '';
    this.destinationFolders = [];
    this.newDestinationFolderName = '';
    this.destinationError = '';
    this.transferError = '';
    this.cdr.detectChanges();
  }

  confirmTransfer() {
    if (this.destinationError || this.isLoadingDestination) return;
    this.transferItems(this.transferSourcePaths, this.destinationPath, this.transferDialogMode, false);
  }

  navigateDestinationTo(path: string) {
    this.destinationPath = path;
    this.loadDestinationFolders();
  }

  navigateDestinationInto(folderName: string) {
    this.navigateDestinationTo(this.joinDrivePath(this.destinationPath, folderName));
  }

  private loadDestinationFolders() {
    this.isLoadingDestination = true;
    this.destinationError = '';
    this.cdr.detectChanges();
    this.driveService.list(this.destinationPath).subscribe({
      next: (items: any[]) => {
        if (!Array.isArray(items)) {
          this.destinationFolders = [];
          this.destinationError = 'The server returned an invalid folder list.';
          return;
        }

        this.destinationFolders = items
          .filter(item => item?.isFolder === true && typeof item.name === 'string')
          .map(item => ({ name: item.name, isFolder: true }));
      },
      error: (err: any) => {
        this.destinationFolders = [];
        this.destinationError = err?.error?.message || 'Failed to load destination folders.';
        this.isLoadingDestination = false;
        this.cdr.detectChanges();
      },
      complete: () => {
        this.isLoadingDestination = false;
        this.cdr.detectChanges();
      }
    });
  }

  createDestinationFolder() {
    const name = this.newDestinationFolderName.trim();
    if (!name) return;
    if (name === '.' || name === '..' || /[\/\\\0]/.test(name)) {
      this.destinationError = 'Enter a folder name without path separators.';
      return;
    }

    const folderPath = this.joinDrivePath(this.destinationPath, name);
    this.destinationError = '';
    this.isLoadingDestination = true;
    this.cdr.detectChanges();
    this.driveService.createFolder(folderPath).subscribe({
      next: () => {
        this.destinationPath = folderPath;
        this.newDestinationFolderName = '';
        this.loadDestinationFolders();
      },
      error: (err: any) => {
        this.destinationError = err?.error?.message || 'Failed to create destination folder.';
        this.isLoadingDestination = false;
        this.cdr.detectChanges();
      }
    });
  }

  private joinDrivePath(parent: string, child: string): string {
    return parent ? `${parent}/${child}` : child;
  }

  private getDriveFilePath(file: DriveFile): string {
    return this.joinDrivePath(this.currentPath, file.name);
  }

  private transferItems(
    sources: string[],
    targetFolder: string,
    mode: DriveTransferMode,
    updateMoveClipboard: boolean
  ) {
    if (sources.length === 0) return;

    this.isTransferring = true;
    this.transferError = '';
    this.cdr.detectChanges();
    const request = mode === 'copy'
      ? this.driveService.copyBatch(sources, targetFolder)
      : this.driveService.moveBatch(sources, targetFolder);

    request.subscribe({
      next: response => {
        this.isTransferring = false;
        if (!Array.isArray(response?.succeeded) || !Array.isArray(response?.failed)) {
          this.transferError = 'The server returned an invalid transfer result.';
          this.cdr.detectChanges();
          return;
        }

        const succeeded = response.succeeded;
        const failed = response.failed;
        if (mode === 'move' && updateMoveClipboard && succeeded.length > 0) {
          const movedPaths = new Set(succeeded);
          this.clipboardItems = this.clipboardItems.filter(item => !movedPaths.has(item.path));
          if (this.clipboardItems.length === 0) this.clipboardMode = null;
        }

        if (succeeded.length > 0) {
          this.toastr.showSuccess(
            `${mode === 'copy' ? 'Copied' : 'Moved'} ${succeeded.length} item(s).`,
            'Cloud Drive'
          );
          this.transferDialogOpen = false;
          this.transferSourcePaths = [];
          this.loadFiles();
        }

        if (failed.length > 0) {
          this.transferError = `${failed.length} item(s) could not be ${mode === 'copy' ? 'copied' : 'moved'}.`;
          this.toastr.showWarning(this.transferError, 'Cloud Drive');
        } else if (succeeded.length === 0) {
          this.transferError = 'No items were transferred.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.isTransferring = false;
        this.transferError = err?.error?.message || `Failed to ${mode === 'copy' ? 'copy' : 'move'} items.`;
        this.toastr.showError(this.transferError, 'Cloud Drive');
        this.cdr.detectChanges();
      }
    });
  }

  deleteFile(file: DriveFile) {
    this.confirmDeleteFile = file;
    this.confirmDeleteOpen = true;
  }
  confirmDelete() {
    const file = this.confirmDeleteFile!;
    this.confirmDeleteOpen = false;
    this.confirmDeleteFile = null;
    const path = this.currentPath ? `${this.currentPath}/${file.name}` : file.name;
    this.driveService.moveToTrash(path).subscribe({
      next: (res: any) => {
        // Reload the active file list and refresh trash in the background
        this.loadFiles();
        if (this.sidebarSection === 'trash') this.loadDeletedFiles();
      },
      error: () => { this.errorMessage = `Failed to delete "${file.name}".`; }
    });
  }
  cancelDelete() {
    this.confirmDeleteOpen = false;
    this.confirmDeleteFile = null;
  }
  clearTrash() {
    this.driveService.emptyTrash().subscribe({
      next: () => { this.deletedFiles = []; this.filterFiles(); },
      error: () => { this.errorMessage = 'Failed to empty trash.'; }
    });
  }
  removeFromTrash(file: DriveFile) {
    // Permanently delete the single item from trash
    if (!file.trashedId) return;
    this.driveService.delete(`__trash__/${file.trashedId}` /* not used */ as any).subscribe();
    // Optimistically remove from local list (server cleans up on empty-trash)
    this.deletedFiles = this.deletedFiles.filter(f => f !== file);
    this.filterFiles();
  }
  restoreFile(file: DriveFile) {
    if (!file.trashedId) return;
    this.driveService.restore(file.trashedId).subscribe({
      next: () => {
        this.deletedFiles = this.deletedFiles.filter(f => f !== file);
        this.filterFiles();
        // Reload files in case the user is currently viewing the folder the file was restored to
        this.loadFiles();
      },
      error: () => { this.errorMessage = `Failed to restore "${file.name}".`; }
    });
  }
  private loadDeletedFiles() {
    this.driveService.listTrash().subscribe({
      next: (items: any[]) => {
        this.deletedFiles = (items || []).map((f: any) => ({
          name:         f.name         || 'Unnamed',
          isFolder:     false,
          size:         f.size         || '',
          updatedAt:    f.trashedAt    || '',
          mimeType:     f.mimeType     || '',
          trashedId:    f.trashedId    || '',
          originalPath: f.originalPath || ''
        }));
        if (this.sidebarSection === 'trash') this.filterFiles();
        this.cdr.detectChanges();
      },
      error: () => {} // non-critical - trash just stays empty
    });

    this.cdr.detectChanges();
  }
  createFolder() {
    const name = this.newFolderName.trim();
    if (!name) return;
    const path = this.currentPath ? `${this.currentPath}/${name}` : name;
    this.driveService.createFolder(path).subscribe({
      next: () => { this.showNewFolder = false; this.newFolderName = ''; this.loadFiles(); },
      error: (err: any) => { this.errorMessage = err?.error?.message || 'Failed to create folder.'; }
    });
  }
  startRename(file: DriveFile) { this.renamingFile = file.name; this.renameValue = file.name; }
  confirmRename(file: DriveFile) {
    const newName = this.renameValue.trim();
    if (!newName || newName === file.name) { this.renamingFile = ''; return; }
    const base = this.currentPath ? `${this.currentPath}/` : '';
    this.driveService.rename(`${base}${file.name}`, `${base}${newName}`).subscribe({
      next: () => { this.renamingFile = ''; this.loadFiles(); },
      error: () => { this.errorMessage = `Failed to rename.`; this.renamingFile = ''; }
    });
  }
  downloadFile(file: DriveFile) {
    const path = this.currentPath ? `${this.currentPath}/${file.name}` : file.name;
    this.driveService.download(path).subscribe({
      next: (blob: Blob) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); URL.revokeObjectURL(url); },
      error: () => { this.errorMessage = `Failed to download "${file.name}".`; }
    });
  }

  openAiDocumentModal() {
    this.aiDocModalOpen = true;
  }

  closeAiDocumentModal() {
    if (this.aiDocGenerating) return;
    this.aiDocModalOpen = false;
  }

  applyAiDocTemplate(prompt: string) {
    this.aiDocPrompt = prompt;
  }

  async generateAiDocument() {
    if (!this.aiDocPrompt.trim()) {
      this.errorMessage = 'Please enter a prompt for document generation.';
      return;
    }

    this.aiDocGenerating = true;
    this.errorMessage = '';

    try {
      const result = await this.aiService.generateDocument({
        prompt: this.aiDocPrompt.trim(),
        documentType: this.aiDocType,
        tone: this.aiDocTone,
        includeHeadings: this.aiDocIncludeHeadings,
        maxWords: this.aiDocMaxWords,
        outputFormat: this.aiDocFormat
      });

      const fileName = this.ensureFileExtension(result.fileName || 'ai-document', this.aiDocFormat);
      const file = await this.buildFileFromContent(result.content, fileName, this.aiDocFormat);

      this.uploadFileWithToast(file);
      this.aiDocModalOpen = false;
      this.aiDocPrompt = '';
    } catch (err: any) {
      this.errorMessage = err?.error?.error || 'Failed to generate AI document.';
    } finally {
      this.aiDocGenerating = false;
    }
  }

  private ensureFileExtension(name: string, ext: 'txt' | 'md' | 'pdf' | 'docx'): string {
    const normalized = name.trim();
    const hasExtension = /\.[a-z0-9]+$/i.test(normalized);
    if (!normalized) return `ai-document.${ext}`;
    if (hasExtension) return normalized;
    return `${normalized}.${ext}`;
  }

  private async buildFileFromContent(content: string, fileName: string, format: 'txt' | 'md' | 'pdf' | 'docx'): Promise<File> {
    if (format === 'md') {
      return new File([content], fileName, { type: 'text/markdown;charset=utf-8' });
    }

    if (format === 'pdf') {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const lines = doc.splitTextToSize(content, 520);
      let y = 50;
      lines.forEach((line: string) => {
        if (y > 780) {
          doc.addPage();
          y = 50;
        }
        doc.text(line, 40, y);
        y += 16;
      });
      const blob = doc.output('blob');
      return new File([blob], fileName, { type: 'application/pdf' });
    }

    if (format === 'docx') {
      const { Document, Packer, Paragraph } = await import('docx');
      const paragraphs = content.split('\n').map((line) => new Paragraph(line || ''));
      const doc = new Document({ sections: [{ children: paragraphs }] });
      const blob = await Packer.toBlob(doc);
      return new File([blob], fileName, {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
    }

    return new File([content], fileName, { type: 'text/plain;charset=utf-8' });
  }

  isAiEditable(file: DriveFile): boolean {
    const name = (file.name || '').toLowerCase();
    const m = (file.mimeType || '').toLowerCase();
    return !file.isFolder && (
      this.isText(file.mimeType)
      || name.endsWith('.txt')
      || name.endsWith('.md')
      || m.includes('text')
    );
  }

  async openAiEditModal(file: DriveFile) {
    if (!this.isAiEditable(file)) {
      this.toastr.showWarning('Edit with AI currently supports text documents (.txt, .md).', 'Unsupported File');
      return;
    }

    this.aiEditModalOpen = true;
    this.aiEditFile = file;
    this.aiEditFileName = file.name;
    this.aiEditInstruction = '';
    this.aiEditOriginalContent = '';
    this.aiEditFormat = this.inferEditFormat(file);

    try {
      const path = this.currentPath ? `${this.currentPath}/${file.name}` : file.name;
      const blob = await new Promise<Blob>((resolve, reject) => {
        this.driveService.download(path).subscribe({ next: resolve, error: reject });
      });
      this.aiEditOriginalContent = await blob.text();
    } catch {
      this.aiEditModalOpen = false;
      this.errorMessage = 'Unable to read file content for AI editing.';
    }
  }

  closeAiEditModal() {
    if (this.aiEditProcessing) return;
    this.aiEditModalOpen = false;
    this.aiEditFile = null;
    this.aiEditFileName = '';
    this.aiEditOriginalContent = '';
    this.aiEditInstruction = '';
  }

  async submitAiEdit() {
    if (!this.aiEditOriginalContent.trim()) {
      this.errorMessage = 'Document content is empty or unavailable.';
      return;
    }
    if (!this.aiEditInstruction.trim()) {
      this.errorMessage = 'Please enter edit instructions.';
      return;
    }

    this.aiEditProcessing = true;
    this.errorMessage = '';

    try {
      const result = await this.aiService.editDocument({
        content: this.aiEditOriginalContent,
        instruction: this.aiEditInstruction.trim(),
        tone: this.aiEditTone,
        maxWords: this.aiEditMaxWords,
        outputFormat: this.aiEditFormat
      });

      const baseName = (this.aiEditFileName || 'ai-edited-document').replace(/\.[a-z0-9]+$/i, '');
      const finalName = this.ensureFileExtension(`${baseName}-edited`, this.aiEditFormat);
      const file = await this.buildFileFromContent(result.content, finalName, this.aiEditFormat);
      this.uploadFileWithToast(file);
      this.closeAiEditModal();
    } catch (err: any) {
      this.errorMessage = err?.error?.error || 'Failed to edit document with AI.';
    } finally {
      this.aiEditProcessing = false;
    }
  }

  private inferEditFormat(file: DriveFile): 'txt' | 'md' | 'pdf' | 'docx' {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.md')) return 'md';
    if (name.endsWith('.pdf')) return 'pdf';
    if (name.endsWith('.docx')) return 'docx';
    return 'txt';
  }

  //    MIME helpers                                
  isImage(m?: string)  { return !!m?.startsWith('image/'); }
  isPdf(m?: string)    { return m === 'application/pdf'; }
  isExcel(m?: string)  { return !!m?.includes('excel') || !!m?.includes('spreadsheet'); }
  isWord(m?: string)   { return !!m?.includes('word') || !!m?.includes('document'); }
  isVideo(m?: string)  { return !!m?.startsWith('video/'); }
  isAudio(m?: string)  { return !!m?.startsWith('audio/'); }
  isZip(m?: string)    { return m === 'application/zip' || !!m?.includes('zip'); }
  isOffice(m?: string) { return this.isWord(m) || this.isExcel(m) || !!m?.includes('powerpoint') || !!m?.includes('presentation'); }
  isText(m?: string)   { return m === 'text/plain' || m === 'text/csv' || m === 'application/json' || m === 'application/xml' || m === 'text/xml'; }
  isGeneric(m?: string) {
    return !this.isImage(m) && !this.isPdf(m) && !this.isExcel(m) && !this.isWord(m)
        && !this.isVideo(m) && !this.isAudio(m) && !this.isZip(m);
  }
}
