import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SafeResourceUrl, DomSanitizer } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { WhiteboardService } from '../../services/Whiteboard.service';

interface Point {
  x: number;
  y: number;
}

type ToolType = 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'comment' | 'move';

interface WhiteboardElement {
  id: string;
  type: 'path' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'image';
  color: string;
  size: number;
  points?: Point[];
  isEraser?: boolean;
  start?: Point;
  end?: Point;
  text?: string;
  imageDataUrl?: string;
}

interface WhiteboardState {
  elements: WhiteboardElement[];
  backgroundColor: string;
}

interface BoardAttachmentItem {
  name: string;
  fileType: string;
  size: string;
  createdDate: string;
  downloadLink: string;
}

type AttachmentPreviewType = 'image' | 'pdf' | 'other';

@Component({
  selector: 'app-whiteboard',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    
      <div class="flex h-full min-h-0 flex-col gap-3 p-2">
        <section class="flex-none rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div class="flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-2">
              <!-- <div>
                <h2 class="text-base font-semibold tracking-tight text-slate-900">Whiteboard</h2>
                <p class="text-[11px] text-slate-500">Create and organize ideas</p>
              </div> -->
              <input [(ngModel)]="boardTitle" type="text" maxlength="120" class="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="Project whiteboard" aria-label="Board title" />
              <button
                type="button"
                class="icon-btn icon-btn-sm toolbar-action-btn"
                aria-label="Rename whiteboard title"
                title="Rename whiteboard title"
                (click)="renameCurrentBoard()">
                <mat-icon>edit</mat-icon>
              </button>
              <button type="button" class="toolbar-action-btn inline-flex items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-200" title="New board" aria-label="New board" (click)="createNewBoard()"><mat-icon>add</mat-icon></button>
              <button type="button" class="toolbar-open-btn inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-200" title="Open saved boards" (click)="openSavedBoardsPopup()"><mat-icon>folder_open</mat-icon></button>
              <button type="button" class="save-btn toolbar-save-btn toolbar-action-btn" title="Save board" aria-label="Save board" (click)="saveBoard()"><mat-icon>save</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Export PNG" (click)="exportPng()"><mat-icon>image</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Export PDF" (click)="exportPdf()"><mat-icon>picture_as_pdf</mat-icon></button>
            </div>

            <div class="flex items-center gap-1 border-l border-slate-200 pl-3">
              <!-- <span class="mr-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Tools</span> -->
              <button type="button" class="icon-btn toolbar-icon-btn" title="Pen" [class.active]="tool==='pen'" (click)="setTool('pen')"><mat-icon>brush</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Line" [class.active]="tool==='line'" (click)="setTool('line')"><mat-icon>show_chart</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Rectangle" [class.active]="tool==='rect'" (click)="setTool('rect')"><mat-icon>rectangle</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Circle" [class.active]="tool==='circle'" (click)="setTool('circle')"><mat-icon>circle</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Arrow" [class.active]="tool==='arrow'" (click)="setTool('arrow')"><mat-icon>arrow_right_alt</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Text" [class.active]="tool==='text'" (click)="setTool('text')"><mat-icon>title</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Comment pin" [class.active]="tool==='comment'" (click)="setTool('comment')"><mat-icon>comment</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Move image" [class.active]="tool==='move'" (click)="setTool('move')"><mat-icon>open_with</mat-icon></button>
            </div>

            <div class="flex flex-wrap items-center gap-2 border-l border-slate-200 pl-3">
              <!-- <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Style</span> -->
              <label class="sr-only" for="whiteboard-stroke-color">Pen color</label>
              <input id="whiteboard-stroke-color" [(ngModel)]="strokeColor" type="color" class="h-8 w-10 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />
              <div class="flex items-center gap-1">
                <button *ngFor="let color of colorPresets" type="button" class="h-5 w-5 rounded-full border border-white shadow-sm ring-1 ring-slate-200 transition hover:scale-110" [style.background]="color" [attr.aria-label]="'Choose color ' + color" [title]="color" (click)="strokeColor=color"></button>
              </div>
              <label class="sr-only" for="whiteboard-stroke-size">Pen size</label>
              <input id="whiteboard-stroke-size" [(ngModel)]="strokeSize" type="range" min="1" max="20" class="w-20" />
              <span class="text-xs text-slate-600">{{ strokeSize }} px</span>
              <label class="sr-only" for="whiteboard-background-color">Canvas background</label>
              <input id="whiteboard-background-color" [(ngModel)]="backgroundColor" type="color" class="h-8 w-10 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" title="Canvas background" (change)="redrawAndSync()" />
            </div>

            <input #fileInput type="file" accept="image/*" class="hidden" (change)="onImageSelected($event)" />
            <input #attachmentInput type="file" multiple class="hidden" (change)="onAttachmentsSelected($event)" />

            <div class="flex items-center gap-1 border-l border-slate-200 pl-3">
              <!-- <span class="mr-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Edit</span> -->
              <button type="button" class="icon-btn toolbar-icon-btn" title="Undo" (click)="undo()"><mat-icon>undo</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Redo" (click)="redo()"><mat-icon>redo</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Eraser" aria-label="Eraser" [class.active]="tool==='eraser'" (click)="setTool('eraser')">
                <svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l8.6-8.6a2.4 2.4 0 0 1 3.4 0l6.6 6.6a2.4 2.4 0 0 1 0 3.4L14 21z"></path>
                  <path d="m5 11 9 9"></path>
                  <path d="M22 21H7"></path>
                </svg>
              </button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Upload image" (click)="fileInput.click()"><mat-icon>image</mat-icon></button>
              <button type="button" class="icon-btn toolbar-icon-btn" title="Attach files" (click)="attachmentInput.click()"><mat-icon>attach_file</mat-icon></button>
            </div>

            <div class="flex items-center gap-1 border-l border-slate-200 pl-3">
             
            </div>
          </div>
        </section>

        <div class="flex min-h-0 flex-1 flex-col gap-3 xl:flex-row">
          <section class="min-h-0 overflow-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:w-[320px] xl:flex-none">
          <div class="mb-4">
            <label class="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Attachments</span><span class="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{{ attachments.length }}</span>
            </label>
            <div class="max-h-40 overflow-auto rounded-xl border border-slate-200 bg-white">
              <div *ngIf="attachments.length === 0" class="px-3 py-3 text-xs text-slate-500">No attachments uploaded for this board.</div>
              <div *ngFor="let file of attachments" class="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 text-xs last:border-b-0">
                <div class="min-w-0">
                  <div class="truncate font-medium text-slate-700">{{ file.name }}</div>
                  <div class="text-slate-500">{{ file.fileType }} | {{ file.size }}</div>
                </div>
                <button
                  type="button"
                  class="icon-btn icon-btn-sm"
                  title="Open attachment"
                  (click)="openAttachment(file)">
                  <mat-icon>open_in_new</mat-icon>
                </button>
              </div>
            </div>
          </div>

          <div class="border-t border-slate-100 pt-4">
            <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Comments</h3>
            <div class="mb-2 flex gap-2">
              <input [(ngModel)]="newCommentText" type="text" class="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="Add comment" />
              <button type="button" class="rounded-lg bg-slate-900 px-3 text-sm font-medium text-white transition hover:bg-slate-700" (click)="addComment()">Add</button>
            </div>
            <div class="max-h-44 overflow-auto rounded-xl border border-slate-200 bg-white">
              <div *ngIf="comments.length === 0" class="px-3 py-3 text-xs text-slate-500">No comments yet.</div>
              <div *ngFor="let item of comments" class="border-b border-slate-100 px-3 py-2.5 text-xs text-slate-700 last:border-b-0">
                <div class="font-medium">{{ item.createdBy || 'User' }}</div>
                <div>{{ item.commentText }}</div>
              </div>
            </div>
          </div>
          </section>

          <section
            class="relative min-h-0 flex-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm xl:flex-none"
            [style.width.px]="canvasPanelWidth"
            [style.height.px]="canvasPanelHeight">
          <canvas
            #boardCanvas
            class="h-full w-full rounded-xl border border-slate-200 bg-white"
            [class.pen-cursor]="tool === 'pen'"
            style="touch-action: none"
            (pointerdown)="onPointerDown($event)"
            (pointermove)="onPointerMove($event)"
            (pointerup)="onPointerUp($event)"
            (pointercancel)="onPointerCancel($event)"
            (lostpointercapture)="onPointerCancel($event)"
            [style.backgroundColor]="backgroundColor">
          </canvas>

          <div
            class="absolute bottom-0 right-0 z-30 h-5 w-5 cursor-nwse-resize rounded-br-2xl border border-slate-300 bg-white shadow-sm transition hover:border-indigo-400"
            title="Resize canvas width and height"
            (mousedown)="startCanvasResize($event, 'both')">
          </div>

          <div
            class="absolute right-0 top-1/2 z-30 h-20 w-2 -translate-y-1/2 cursor-ew-resize rounded-full border border-slate-300 bg-white shadow-sm transition hover:border-indigo-400"
            title="Resize canvas width"
            (mousedown)="startCanvasResize($event, 'horizontal')">
          </div>

          <div
            class="absolute bottom-0 left-1/2 z-30 h-2 w-20 -translate-x-1/2 cursor-ns-resize rounded-full border border-slate-300 bg-white shadow-sm transition hover:border-indigo-400"
            title="Resize canvas height"
            (mousedown)="startCanvasResize($event, 'vertical')">
          </div>

          <div class="absolute right-5 top-5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur">
            {{ liveStatus }}
          </div>

          <div class="absolute left-5 top-5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur">
            {{ tool === 'move' ? 'Move image' : (tool | titlecase) }}
          </div>
          </section>
        </div>
      </div>

      <div *ngIf="showAttachmentPreviewPopup" class="fixed inset-0 z-60 bg-slate-950/60 p-4 backdrop-blur-sm">
        <div
          class="absolute overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          [style.width.px]="previewPopupWidth"
          [style.height.px]="previewPopupHeight"
          [style.left.px]="previewPopupLeft"
          [style.top.px]="previewPopupTop">
          <div
            class="flex cursor-move items-center justify-between border-b border-slate-200 bg-white px-5 py-4"
            (mousedown)="startPreviewPopupDrag($event)">
            <h4 class="truncate text-sm font-semibold text-slate-800">{{ previewAttachmentName || 'Document Preview' }}</h4>
            <button
              type="button"
              (click)="closeAttachmentPreview()"
              class="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              title="Close preview">
              <mat-icon>close</mat-icon>
            </button>
          </div>

          <div class="flex h-[calc(100%-58px)] items-center justify-center overflow-auto bg-slate-50 p-4">
            <img
              *ngIf="previewAttachmentType === 'image' && previewAttachmentUrl"
              [src]="previewAttachmentUrl"
              alt="Attachment preview"
              class="max-h-full max-w-full rounded-xl border border-slate-200 bg-white object-contain shadow-sm" />

            <iframe
              *ngIf="previewAttachmentType === 'pdf' && previewAttachmentSafeUrl"
              [src]="previewAttachmentSafeUrl"
              class="h-full w-full rounded-xl border border-slate-200 bg-white">
            </iframe>

            <div *ngIf="previewAttachmentType === 'other'" class="flex h-full flex-col items-center justify-center gap-3 text-slate-600">
              <mat-icon style="font-size: 36px; width: 36px; height: 36px;">insert_drive_file</mat-icon>
              <p class="text-sm">Preview is not available for this file type.</p>
              <button
                type="button"
                (click)="downloadPreviewAttachment()"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700">
                Download File
              </button>
            </div>
          </div>

          <div
            class="absolute bottom-2 right-2 h-5 w-5 cursor-nwse-resize rounded-md border border-slate-300 bg-white shadow-sm"
            title="Resize preview"
            (mousedown)="startPreviewPopupResize($event)">
          </div>
        </div>
      </div>

      <div *ngIf="showSavedBoardsPopup" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" (click)="closeSavedBoardsPopup()">
        <div class="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="saved-boards-title" (click)="$event.stopPropagation()">
          <div class="mb-4 flex items-center justify-between">
            <h4 id="saved-boards-title" class="text-base font-semibold tracking-tight text-slate-900">Saved boards</h4>
            <button type="button" class="icon-btn icon-btn-sm" aria-label="Close saved boards" title="Close" (click)="closeSavedBoardsPopup()"><mat-icon>close</mat-icon></button>
          </div>
          <div class="max-h-[60vh] overflow-auto rounded-xl border border-slate-200">
            <div *ngIf="boards.length === 0" class="px-4 py-8 text-center text-sm text-slate-500">No saved boards found.</div>
            <div *ngFor="let board of boards" class="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2.5 last:border-b-0">
              <span class="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{{ board.title || 'Untitled Whiteboard' }}</span>
              <div class="flex shrink-0 items-center gap-2">
                <button type="button" class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-700" (click)="onBoardRowClick(board)">
                  <mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">open_in_new</mat-icon>
                  Open
                </button>
                <button
                  type="button"
                  class="icon-btn icon-btn-sm text-slate-400 hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600"
                  [attr.aria-label]="'Delete ' + (board.title || 'Untitled Whiteboard')"
                  title="Delete board"
                  (click)="deleteSavedBoard(board, $event)">
                  <mat-icon aria-hidden="true">delete</mat-icon>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="showInputPopup" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
        <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
          <h4 class="mb-4 text-base font-semibold tracking-tight text-slate-900">{{ inputPopupTitle }}</h4>
          <input
            [(ngModel)]="inputPopupValue"
            [placeholder]="inputPopupPlaceholder"
            type="text"
            maxlength="200"
            class="mb-5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            (keydown.enter)="confirmInputPopup()"
            (keydown.escape)="cancelInputPopup()" />

          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              (click)="cancelInputPopup()">
              Cancel
            </button>
            <button
              type="button"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
              (click)="confirmInputPopup()">
              Save
            </button>
          </div>
        </div>
      </div>

      <div *ngIf="showSaveChoicePopup" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
        (click)="resolveSaveChoice('cancel')">
        <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" (click)="$event.stopPropagation()">
          <h4 class="mb-2 text-base font-semibold tracking-tight text-slate-900">Unsaved whiteboard changes</h4>
          <p class="mb-5 text-sm leading-6 text-slate-600">
            Save this whiteboard before creating a new one?
          </p>
          <div class="flex justify-end gap-2">
            <button type="button" class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              (click)="resolveSaveChoice('cancel')">Cancel</button>
            <button type="button" class="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
              (click)="resolveSaveChoice('discard')">Discard</button>
            <button type="button" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              (click)="resolveSaveChoice('save')">Save</button>
            </div>
          </div>
        </div>

      <div *ngIf="showDeleteBoardConfirmPopup" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
        <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" (click)="$event.stopPropagation()">
          <h4 class="mb-2 text-base font-semibold tracking-tight text-slate-900">Delete saved board?</h4>
          <p class="mb-5 text-sm leading-6 text-slate-600">
            Are you sure you want to delete
            <span class="font-semibold text-slate-900">{{ pendingDeleteBoardTitle || 'Untitled Whiteboard' }}</span>?
          </p>

          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              (click)="cancelDeleteSavedBoard()"
              [disabled]="isDeletingBoard">
              Cancel
            </button>
            <button
              type="button"
              class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
              (click)="confirmDeleteSavedBoard()"
              [disabled]="isDeletingBoard">
              {{ isDeletingBoard ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    
  `,
  styles: [`
    :host { display:block; }
    .pen-cursor {
      cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M3 29l2-8L22 4a3 3 0 014 0l2 2a3 3 0 010 4L11 27z' fill='%231e293b' stroke='%23ffffff' stroke-width='2' stroke-linejoin='round'/%3E%3Cpath d='M5 21l6 6M20 6l6 6' fill='none' stroke='%23ffffff' stroke-width='1.5'/%3E%3C/svg%3E") 3 29, crosshair;
    }
    .icon-btn {
      border: 1px solid rgb(226 232 240);
      border-radius: 0.625rem;
      background: rgb(255 255 255);
      color: rgb(71 85 105);
      height: 2.4rem;
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, box-shadow 150ms ease;
    }
    .icon-btn.active {
      background: rgb(238 242 255);
      color: rgb(79 70 229);
      border-color: rgb(165 180 252);
      box-shadow: inset 0 0 0 1px rgb(224 231 255);
    }
    .icon-btn:hover {
      background: rgb(248 250 252);
      border-color: rgb(203 213 225);
      color: rgb(30 41 59);
    }
    .icon-btn.active:hover {
      background: rgb(224 231 255);
      border-color: rgb(129 140 248);
      color: rgb(67 56 202);
    }
    .icon-btn:focus-visible, .save-btn:focus-visible {
      outline: 2px solid rgb(99 102 241);
      outline-offset: 2px;
    }
    .icon-btn-sm {
      width: 2rem;
      min-width: 2rem;
      height: 2rem;
    }
    .toolbar-icon-btn {
      width: 2.25rem;
      min-width: 2.25rem;
      height: 2.25rem;
      flex: none;
    }
    .save-btn {
      border-radius: 0.625rem;
      background: rgb(79 70 229);
      color: white;
      height: 2.4rem;
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      font-size: 0.75rem;
      font-weight: 600;
      transition: background-color 150ms ease;
    }
    .save-btn:hover { background: rgb(67 56 202); }
    .toolbar-save-btn {
      width: auto;
      padding: 0 0.75rem;
      flex: none;
    }
    .toolbar-action-btn {
      width: 2.5rem;
      min-width: 2.5rem;
      height: 2.5rem;
      padding: 0;
      flex: none;
    }
    .toolbar-open-btn {
      height: 2.5rem;
      flex: none;
    }
  `]
})
export class WhiteboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('boardCanvas', { static: true }) boardCanvas!: ElementRef<HTMLCanvasElement>;

  tool: ToolType = 'pen';
  strokeColor = '#0f172a';
  strokeSize = 3;
  backgroundColor = '#ffffff';
  boardTitle = 'Untitled Whiteboard';
  colorPresets = ['#0f172a', '#dc2626', '#2563eb', '#0891b2', '#16a34a', '#d97706', '#9333ea'];

  elements: WhiteboardElement[] = [];
  undoStack: WhiteboardElement[][] = [];
  redoStack: WhiteboardElement[][] = [];

  drawing = false;
  startPoint: Point | null = null;
  draftPath: Point[] = [];
  draggingImageId: string | null = null;
  dragOffset: Point = { x: 0, y: 0 };

  boards: any[] = [];
  comments: any[] = [];
  attachments: BoardAttachmentItem[] = [];
  newCommentText = '';
  pendingCommentPosition: Point | null = null;

  selectedBoardId = '';
  liveStatus = 'Collaboration offline';
  ws: WebSocket | null = null;

  showAttachmentPreviewPopup = false;
  previewAttachmentName = '';
  previewAttachmentType: AttachmentPreviewType = 'other';
  previewAttachmentUrl = '';
  previewAttachmentSafeUrl: SafeResourceUrl | null = null;
  previewPopupWidth = 960;
  previewPopupHeight = 700;
  previewPopupLeft = 80;
  previewPopupTop = 80;
  canvasPanelHeight = 620;
  canvasPanelWidth = 980;
  isDesktopLayout = false;
  showInputPopup = false;
  showSaveChoicePopup = false;
  showSavedBoardsPopup = false;
  inputPopupTitle = '';
  inputPopupPlaceholder = '';
  inputPopupValue = '';
  showDeleteBoardConfirmPopup = false;
  pendingDeleteBoardId = '';
  pendingDeleteBoardTitle = '';
  isDeletingBoard = false;
  private savedBoardSnapshot = '';
  private isNewBoardPromptOpen = false;

  private previewPopupDragging = false;
  private previewPopupResizing = false;
  private previewPopupOffset: Point = { x: 0, y: 0 };
  private previewPopupResizeStart: Point = { x: 0, y: 0 };
  private previewPopupResizeInitial = { width: 960, height: 700 };
  private canvasResizing = false;
  private canvasResizeDirection: 'horizontal' | 'vertical' | 'both' = 'both';
  private canvasResizeStart = { x: 0, y: 0 };
  private canvasResizeInitial = { width: 980, height: 620 };
  private activePointerId: number | null = null;
  private inputPopupResolver: ((value: string | null) => void) | null = null;
  private saveChoiceResolver: ((choice: 'save' | 'discard' | 'cancel') => void) | null = null;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private http: HttpClient,
    private whiteboardService: WhiteboardService,
    private authService: AuthService,
    private envService: EnvService,
    private sanitizer: DomSanitizer,
    private pageTitleService: PageTitleService,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Whiteboard');
    this.updateLayoutMode();
  }

  async ngAfterViewInit(): Promise<void> {
    this.setupCanvas();
    await this.refreshBoards();
    await this.createNewBoard(true);
    this.savedBoardSnapshot = this.getBoardSnapshot();
  }

  ngOnDestroy(): void {
    this.ws?.close();
    this.resizeObserver?.disconnect();
    this.closeAttachmentPreview();
  }

  private setupCanvas(): void {
    const canvas = this.boardCanvas.nativeElement;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(800, Math.floor(rect.width));
      canvas.height = Math.max(500, Math.floor(rect.height));
      this.redraw();
    };

    resize();
    this.resizeObserver = new ResizeObserver(() => resize());
    this.resizeObserver.observe(canvas);
  }

  setTool(tool: ToolType): void {
    this.tool = tool;
  }

  async renameCurrentBoard(): Promise<void> {
    const currentTitle = (this.boardTitle || '').trim() || 'Untitled Whiteboard';
    const nextTitle = await this.openInputPopup('Rename whiteboard title', currentTitle, 'Enter new title');
    if (!nextTitle || !nextTitle.trim()) {
      return;
    }

    this.boardTitle = nextTitle.trim();
    await this.saveBoard();
  }

  onBoardRowClick(board: any): void {
    const recordId = String(board?.recordId || board?.recordID || board?.recordid || board?.id || '').trim();
    if (!recordId) {
      this.toastr.showInfo('Board id not found for selected item.', 'Whiteboard');
      return;
    }
    this.closeSavedBoardsPopup();
    this.loadBoard(recordId);
  }

  openSavedBoardsPopup(): void {
    this.showSavedBoardsPopup = true;
  }

  closeSavedBoardsPopup(): void {
    this.showSavedBoardsPopup = false;
  }

  async deleteSavedBoard(board: any, event?: Event): Promise<void> {
    event?.stopPropagation();

    const recordId = String(board?.recordId || board?.recordID || board?.recordid || board?.id || '').trim();
    if (!recordId) {
      this.toastr.showInfo('Board id not found for selected item.', 'Whiteboard');
      return;
    }

    this.pendingDeleteBoardId = recordId;
    this.pendingDeleteBoardTitle = String(board?.title || 'Untitled Whiteboard').trim();
    this.showDeleteBoardConfirmPopup = true;
  }

  cancelDeleteSavedBoard(): void {
    if (this.isDeletingBoard) {
      return;
    }

    this.showDeleteBoardConfirmPopup = false;
    this.pendingDeleteBoardId = '';
    this.pendingDeleteBoardTitle = '';
  }

  async confirmDeleteSavedBoard(): Promise<void> {
    const recordId = this.pendingDeleteBoardId;
    if (!recordId || this.isDeletingBoard) {
      return;
    }

    this.isDeletingBoard = true;

    try {
      await this.whiteboardService.deleteBoard(recordId);
      const deletedCurrentBoard = this.selectedBoardId === recordId;
      await this.refreshBoards();

      if (deletedCurrentBoard) {
        this.createNewBoard();
      }

      this.toastr.showSuccess('Board deleted successfully', 'Whiteboard');
    } catch {
      this.toastr.showError('Failed to delete board', 'Whiteboard');
    } finally {
      this.isDeletingBoard = false;
      this.showDeleteBoardConfirmPopup = false;
      this.pendingDeleteBoardId = '';
      this.pendingDeleteBoardTitle = '';
    }
  }

  async createNewBoard(skipPrompt = false): Promise<void> {
    if (this.isNewBoardPromptOpen) return;
    const hasUnsavedChanges = this.getBoardSnapshot() !== this.savedBoardSnapshot;
    if (hasUnsavedChanges && !skipPrompt) {
      this.isNewBoardPromptOpen = true;
      const choice = await this.openSaveChoicePopup();
      this.isNewBoardPromptOpen = false;
      if (choice === 'cancel') return;
      if (choice === 'save') {
        await this.saveBoard();
        if (this.getBoardSnapshot() !== this.savedBoardSnapshot) return;
      }
    }
    this.selectedBoardId = '';
    this.boardTitle = 'Untitled Whiteboard';
    this.backgroundColor = '#ffffff';
    this.elements = [];
    this.undoStack = [];
    this.redoStack = [];
    this.comments = [];
    this.attachments = [];
    this.pendingCommentPosition = null;
    this.draggingImageId = null;
    this.redraw();
    this.connectCollaboration();
    this.savedBoardSnapshot = this.getBoardSnapshot();
  }

  private getBoardSnapshot(): string {
    return JSON.stringify({
      selectedBoardId: this.selectedBoardId,
      boardTitle: this.boardTitle,
      backgroundColor: this.backgroundColor,
      state: this.getCurrentState()
    });
  }

  private async openSaveChoicePopup(): Promise<'save' | 'discard' | 'cancel'> {
    this.showSaveChoicePopup = true;
    this.cdr.detectChanges();
    return new Promise<'save' | 'discard' | 'cancel'>((resolve) => {
      this.saveChoiceResolver = resolve;
    });
  }

  resolveSaveChoice(choice: 'save' | 'discard' | 'cancel'): void {
    const resolve = this.saveChoiceResolver;
    this.saveChoiceResolver = null;
    this.showSaveChoicePopup = false;
    this.cdr.detectChanges();
    resolve?.(choice);
  }

  private getCanvasPoint(event: MouseEvent): Point {
    const canvas = this.boardCanvas.nativeElement;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height
    };
  }

  onPointerDown(event: PointerEvent): void {
    if (this.activePointerId !== null || event.button !== 0 || !event.isPrimary) return;
    const point = this.getCanvasPoint(event);

    if (this.tool === 'move') {
      const imageElement = this.findImageElementAtPoint(point);
      if (imageElement?.start) {
        this.activePointerId = event.pointerId;
        this.boardCanvas.nativeElement.setPointerCapture(event.pointerId);
        this.draggingImageId = imageElement.id;
        this.dragOffset = {
          x: point.x - imageElement.start.x,
          y: point.y - imageElement.start.y
        };
      }
      return;
    }

    if (this.tool === 'comment') {
      this.pendingCommentPosition = point;
      this.toastr.showInfo('Comment pin set. Type your comment and click Add.', 'Whiteboard');
      return;
    }

    if (this.tool === 'text') {
      this.openInputPopup('Add text on whiteboard', '', 'Type your text here').then((text) => {
        if (!text || !text.trim()) {
          return;
        }

        this.pushUndoState();
        this.elements.push({
          id: crypto.randomUUID(),
          type: 'text',
          color: this.strokeColor,
          size: Math.max(12, this.strokeSize * 4),
          start: point,
          text: text.trim()
        });
        this.redrawAndSync();
      });
      return;
    }

    this.activePointerId = event.pointerId;
    this.boardCanvas.nativeElement.setPointerCapture(event.pointerId);
    this.drawing = true;
    this.startPoint = point;
    this.draftPath = [point];

    if (this.tool === 'pen' || this.tool === 'eraser') {
      this.pushUndoState();
      this.elements.push({
        id: crypto.randomUUID(),
        type: 'path',
        color: this.strokeColor,
        size: this.tool === 'eraser' ? Math.max(12, this.strokeSize * 4) : this.strokeSize,
        points: [point],
        isEraser: this.tool === 'eraser'
      });
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    if (this.tool === 'move' && this.draggingImageId) {
      const point = this.getCanvasPoint(event);
      const imageElement = this.elements.find((x) => x.id === this.draggingImageId && x.type === 'image');
      if (imageElement?.start && imageElement.end) {
        const width = imageElement.end.x - imageElement.start.x;
        const height = imageElement.end.y - imageElement.start.y;
        imageElement.start = { x: point.x - this.dragOffset.x, y: point.y - this.dragOffset.y };
        imageElement.end = { x: imageElement.start.x + width, y: imageElement.start.y + height };
        this.redraw();
      }
      return;
    }

    if (!this.drawing || !this.startPoint) {
      return;
    }

    const point = this.getCanvasPoint(event);

    if (this.tool === 'pen' || this.tool === 'eraser') {
      const last = this.elements[this.elements.length - 1];
      if (last && last.type === 'path' && last.isEraser === (this.tool === 'eraser')) {
        last.points = [...(last.points || []), point];
        this.redraw();
      }
      return;
    }

    this.draftPath = [this.startPoint, point];
    this.redraw(point);
  }

  onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    if (this.tool === 'move') {
      if (this.draggingImageId) {
        this.draggingImageId = null;
        this.redrawAndSync();
      }
      return;
    }

    if (!this.drawing || !this.startPoint) {
      return;
    }

    const point = this.getCanvasPoint(event);

    if (this.tool !== 'pen' && this.tool !== 'eraser') {
      this.pushUndoState();
      this.elements.push(this.createShapeElement(this.startPoint, point));
    }

    this.drawing = false;
    this.startPoint = null;
    this.draftPath = [];
    this.redrawAndSync();
  }

  onPointerCancel(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    const changed = this.drawing && (this.tool === 'pen' || this.tool === 'eraser') || !!this.draggingImageId;
    this.drawing = false;
    this.startPoint = null;
    this.draftPath = [];
    this.draggingImageId = null;
    if (changed) this.redrawAndSync();
    else this.redraw();
  }

  private createShapeElement(start: Point, end: Point): WhiteboardElement {
    const typeMap: Record<string, WhiteboardElement['type']> = {
      line: 'line',
      rect: 'rect',
      circle: 'circle',
      arrow: 'arrow'
    };

    return {
      id: crypto.randomUUID(),
      type: typeMap[this.tool] ?? 'line',
      color: this.strokeColor,
      size: this.strokeSize,
      start,
      end
    };
  }

  private redraw(previewEndPoint?: Point): void {
    const canvas = this.boardCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = this.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const element of this.elements) {
      this.drawElement(ctx, element);
    }

    if (this.drawing && this.startPoint && previewEndPoint && this.tool !== 'pen' && this.tool !== 'eraser') {
      this.drawElement(ctx, this.createShapeElement(this.startPoint, previewEndPoint));
    }
  }

  private drawElement(ctx: CanvasRenderingContext2D, element: WhiteboardElement): void {
    ctx.strokeStyle = element.color;
    ctx.fillStyle = element.color;
    ctx.lineWidth = element.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (element.type === 'path' && element.points?.length) {
      const compositeOperation = ctx.globalCompositeOperation;
      if (element.isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
      }

      ctx.beginPath();
      if (element.points.length === 1) {
        const point = element.points[0];
        ctx.arc(point.x, point.y, element.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(element.points[0].x, element.points[0].y);
        for (const p of element.points.slice(1)) {
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = compositeOperation;
      return;
    }

    if ((element.type === 'line' || element.type === 'rect' || element.type === 'circle' || element.type === 'arrow') && element.start && element.end) {
      const { start, end } = element;
      if (element.type === 'line') {
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }

      if (element.type === 'rect') {
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
      }

      if (element.type === 'circle') {
        const radius = Math.hypot(end.x - start.x, end.y - start.y);
        ctx.beginPath();
        ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (element.type === 'arrow') {
        this.drawArrow(ctx, start, end, Math.max(8, element.size * 2));
      }
      return;
    }

    if (element.type === 'text' && element.text && element.start) {
      ctx.font = `${Math.max(12, element.size)}px Arial`;
      ctx.fillText(element.text, element.start.x, element.start.y);
      return;
    }

    if (element.type === 'image' && element.imageDataUrl && element.start && element.end) {
      const image = new Image();
      image.onload = () => {
        ctx.drawImage(image, element.start!.x, element.start!.y, element.end!.x - element.start!.x, element.end!.y - element.start!.y);
      };
      image.src = element.imageDataUrl;
    }
  }

  private drawArrow(ctx: CanvasRenderingContext2D, start: Point, end: Point, arrowHeadSize: number): void {
    const angle = Math.atan2(end.y - start.y, end.x - start.x);

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - arrowHeadSize * Math.cos(angle - Math.PI / 6),
      end.y - arrowHeadSize * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      end.x - arrowHeadSize * Math.cos(angle + Math.PI / 6),
      end.y - arrowHeadSize * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  }

  private pushUndoState(): void {
    this.undoStack.push(JSON.parse(JSON.stringify(this.elements)) as WhiteboardElement[]);
    if (this.undoStack.length > 150) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  undo(): void {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.parse(JSON.stringify(this.elements)) as WhiteboardElement[]);
    this.elements = this.undoStack.pop() || [];
    this.redrawAndSync();
  }

  redo(): void {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.parse(JSON.stringify(this.elements)) as WhiteboardElement[]);
    this.elements = this.redoStack.pop() || [];
    this.redrawAndSync();
  }

  clearBoard(): void {
    this.pushUndoState();
    this.elements = [];
    this.redrawAndSync();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const imageDataUrl = String(reader.result || '');
      this.pushUndoState();
      this.elements.push({
        id: crypto.randomUUID(),
        type: 'image',
        color: '#000000',
        size: 1,
        imageDataUrl,
        start: { x: 40, y: 40 },
        end: { x: 320, y: 240 }
      });
      this.redrawAndSync();
      input.value = '';
      this.tool = 'move';
    };
    reader.readAsDataURL(file);
  }

  async onAttachmentsSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (!files.length) {
      return;
    }

    if (!this.selectedBoardId) {
      await this.saveBoard();
    }

    if (!this.selectedBoardId) {
      this.toastr.showError('Save board first, then attach files.', 'Whiteboard');
      return;
    }

    try {
      await this.whiteboardService.uploadFilesForBoard(this.selectedBoardId, files);
      await this.loadAttachments();
      this.toastr.showSuccess('Files attached successfully', 'Whiteboard');
    } catch {
      this.toastr.showError('Failed to upload attachments', 'Whiteboard');
    } finally {
      input.value = '';
    }
  }

  async saveBoard(): Promise<void> {
    try {
      const payload = {
        recordId: this.selectedBoardId || undefined,
        title: this.boardTitle,
        boardDataJson: JSON.stringify(this.getCurrentState()),
        backgroundColor: this.backgroundColor
      };

      const res = await this.whiteboardService.saveBoard(payload);
      const guid = String(res?.apiData?.resultGuid || this.selectedBoardId || '');
      if (guid) {
        this.selectedBoardId = guid;
      }

      await this.refreshBoards();
      await this.loadComments();
      await this.loadAttachments();
      this.connectCollaboration();
      this.savedBoardSnapshot = this.getBoardSnapshot();
      this.toastr.showSuccess('Whiteboard saved', 'Whiteboard');
    } catch {
      this.toastr.showError('Unable to save whiteboard', 'Whiteboard');
    }
  }

  async refreshBoards(): Promise<void> {
    try {
      this.boards = await this.whiteboardService.listBoards();
      this.cdr.detectChanges();
    } catch {
      this.boards = [];
      this.cdr.detectChanges();
    }
  }

  async loadBoard(recordId: string): Promise<void> {
    if (!recordId) return;

    try {
      const board = await this.whiteboardService.getBoard(recordId);
      if (!board) return;

      this.selectedBoardId = String(board.recordId || recordId);
      this.boardTitle = String(board.title || 'Untitled Whiteboard');
      this.backgroundColor = String(board.backgroundColor || '#ffffff');

      const parsed = this.safeParseState(board.boardDataJson);
      this.elements = parsed.elements;
      this.backgroundColor = parsed.backgroundColor || this.backgroundColor;

      this.undoStack = [];
      this.redoStack = [];
      this.redraw();
      await this.loadComments();
      await this.loadAttachments();
      this.connectCollaboration();
      this.savedBoardSnapshot = this.getBoardSnapshot();
      this.cdr.detectChanges();
    } catch {
      this.toastr.showError('Failed to load whiteboard', 'Whiteboard');
    }
  }

  async addComment(): Promise<void> {
    const text = this.newCommentText.trim();
    if (!text) {
      return;
    }

    if (!this.selectedBoardId) {
      await this.saveBoard();
    }

    if (!this.selectedBoardId) {
      this.toastr.showError('Save board before adding comments.', 'Whiteboard');
      return;
    }

    try {
      await this.whiteboardService.addComment(this.selectedBoardId, {
        commentText: text,
        x: this.pendingCommentPosition?.x ?? null,
        y: this.pendingCommentPosition?.y ?? null
      });
      this.newCommentText = '';
      this.pendingCommentPosition = null;
      await this.loadComments();
      this.toastr.showSuccess('Comment added', 'Whiteboard');
    } catch {
      this.toastr.showError('Failed to add comment', 'Whiteboard');
    }
  }

  async loadComments(): Promise<void> {
    if (!this.selectedBoardId) {
      this.comments = [];
      return;
    }

    try {
      this.comments = await this.whiteboardService.listComments(this.selectedBoardId);
      this.cdr.detectChanges();
    } catch {
      this.comments = [];
      this.cdr.detectChanges();
    }
  }

  async loadAttachments(): Promise<void> {
    if (!this.selectedBoardId) {
      this.attachments = [];
      return;
    }

    try {
      const files = await this.whiteboardService.getFilesForBoard(this.selectedBoardId);
      this.attachments = (files || []).map((file: any) => this.mapAttachment(file));
      this.cdr.detectChanges();
    } catch {
      this.attachments = [];
      this.cdr.detectChanges();
    }
  }

  async openAttachment(file: BoardAttachmentItem): Promise<void> {
    if (!file?.downloadLink) {
      this.toastr.showInfo('No download URL available for this attachment.', 'Whiteboard');
      return;
    }

    try {
      const headers = this.authService.getJwtToken();
      const blob = await firstValueFrom(this.http.get(file.downloadLink, { headers, responseType: 'blob' }));
      this.openAttachmentPreview(file.name, blob);
    } catch {
      this.toastr.showError('Unable to preview this attachment.', 'Whiteboard');
    }
  }

  closeAttachmentPreview(): void {
    this.showAttachmentPreviewPopup = false;
    this.previewPopupDragging = false;
    this.previewPopupResizing = false;
    this.previewAttachmentType = 'other';
    this.previewAttachmentName = '';
    this.previewAttachmentSafeUrl = null;

    if (this.previewAttachmentUrl) {
      URL.revokeObjectURL(this.previewAttachmentUrl);
      this.previewAttachmentUrl = '';
    }

    this.cdr.detectChanges();
  }

  downloadPreviewAttachment(): void {
    if (!this.previewAttachmentUrl) {
      return;
    }

    const a = document.createElement('a');
    a.href = this.previewAttachmentUrl;
    a.download = this.previewAttachmentName || 'attachment';
    a.click();
  }

  exportPng(): void {
    const canvas = this.boardCanvas.nativeElement;
    const pngData = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngData;
    a.download = `${this.normalizeFileName(this.boardTitle)}.png`;
    a.click();
  }

  async exportPdf(): Promise<void> {
    const canvas = this.boardCanvas.nativeElement;
    const pngData = canvas.toDataURL('image/png');
    const { default: jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [canvas.width, canvas.height] });
    pdf.addImage(pngData, 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(`${this.normalizeFileName(this.boardTitle)}.pdf`);
  }

  private getCurrentState(): WhiteboardState {
    return {
      elements: this.elements,
      backgroundColor: this.backgroundColor
    };
  }

  private safeParseState(data: string | null | undefined): WhiteboardState {
    if (!data) {
      return { elements: [], backgroundColor: '#ffffff' };
    }

    try {
      const parsed = JSON.parse(data) as WhiteboardState;
      return {
        elements: Array.isArray(parsed.elements) ? parsed.elements : [],
        backgroundColor: parsed.backgroundColor || '#ffffff'
      };
    } catch {
      return { elements: [], backgroundColor: '#ffffff' };
    }
  }

  redrawAndSync(): void {
    this.redraw();
    this.broadcastState();
  }

  private connectCollaboration(): void {
    this.ws?.close();

    const token = typeof localStorage !== 'undefined'
      ? localStorage.getItem(this.envService.jwtTokenKey)
      : null;

    if (!token) {
      this.liveStatus = 'Collaboration offline';
      return;
    }

    const boardIdForRoom = this.selectedBoardId || 'draft';
    const wsBase = this.envService.siteUrl
      .replace(/^https:\/\//, 'wss://')
      .replace(/^http:\/\//, 'ws://');

    const wsUrl = `${wsBase}/ws/whiteboard?token=${encodeURIComponent(token)}&boardId=${encodeURIComponent(boardIdForRoom)}`;

    try {
      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => {
        this.liveStatus = 'Collaboration live';
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type !== 'whiteboard_sync' || !msg?.payload) {
            return;
          }

          const remoteState = this.safeParseState(String(msg.payload));
          this.elements = remoteState.elements;
          this.backgroundColor = remoteState.backgroundColor || this.backgroundColor;
          this.redraw();
        } catch {
          // ignore malformed realtime payloads
        }
      };

      this.ws.onclose = () => {
        this.liveStatus = 'Collaboration reconnecting';
      };

      this.ws.onerror = () => {
        this.liveStatus = 'Collaboration offline';
      };
    } catch {
      this.liveStatus = 'Collaboration offline';
    }
  }

  private broadcastState(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    this.ws.send(JSON.stringify(this.getCurrentState()));
  }

  private normalizeFileName(text: string): string {
    const fallback = 'whiteboard-export';
    const value = (text || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return value || fallback;
  }

  private openAttachmentPreview(fileName: string, blob: Blob): void {
    this.closeAttachmentPreview();

    this.previewAttachmentName = String(fileName || 'Document Preview');
    this.previewAttachmentUrl = URL.createObjectURL(blob);
    this.centerPreviewPopup();

    const extension = this.getFileExtension(this.previewAttachmentName);
    const contentType = String(blob?.type || '').toLowerCase();
    const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg']);

    if (contentType.startsWith('image/') || imageExtensions.has(extension)) {
      this.previewAttachmentType = 'image';
      this.previewAttachmentSafeUrl = null;
    } else if (contentType.includes('pdf') || extension === 'pdf') {
      this.previewAttachmentType = 'pdf';
      this.previewAttachmentSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewAttachmentUrl);
    } else {
      this.previewAttachmentType = 'other';
      this.previewAttachmentSafeUrl = null;
    }

    this.showAttachmentPreviewPopup = true;
    this.cdr.detectChanges();
  }

  startPreviewPopupDrag(event: MouseEvent): void {
    event.preventDefault();
    this.previewPopupDragging = true;
    this.previewPopupOffset = {
      x: event.clientX - this.previewPopupLeft,
      y: event.clientY - this.previewPopupTop
    };
  }

  startPreviewPopupResize(event: MouseEvent): void {
    event.preventDefault();
    this.previewPopupResizing = true;
    this.previewPopupResizeStart = { x: event.clientX, y: event.clientY };
    this.previewPopupResizeInitial = {
      width: this.previewPopupWidth,
      height: this.previewPopupHeight
    };
  }

  startCanvasResize(event: MouseEvent, direction: 'horizontal' | 'vertical' | 'both'): void {
    event.preventDefault();
    event.stopPropagation();
    this.canvasResizing = true;
    this.canvasResizeDirection = direction;
    this.canvasResizeStart = { x: event.clientX, y: event.clientY };
    this.canvasResizeInitial = {
      width: this.canvasPanelWidth,
      height: this.canvasPanelHeight
    };
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    if (this.previewPopupDragging && this.showAttachmentPreviewPopup) {
      this.previewPopupLeft = Math.max(8, event.clientX - this.previewPopupOffset.x);
      this.previewPopupTop = Math.max(8, event.clientY - this.previewPopupOffset.y);
      this.cdr.detectChanges();
    }

    if (this.previewPopupResizing && this.showAttachmentPreviewPopup) {
      const deltaX = event.clientX - this.previewPopupResizeStart.x;
      const deltaY = event.clientY - this.previewPopupResizeStart.y;
      this.previewPopupWidth = Math.max(560, Math.min(window.innerWidth - 16, this.previewPopupResizeInitial.width + deltaX));
      this.previewPopupHeight = Math.max(420, Math.min(window.innerHeight - 16, this.previewPopupResizeInitial.height + deltaY));
      this.cdr.detectChanges();
    }

    if (this.canvasResizing) {
      const deltaX = event.clientX - this.canvasResizeStart.x;
      const deltaY = event.clientY - this.canvasResizeStart.y;
      const maxWidth = Math.max(320, window.innerWidth - (this.isDesktopLayout ? 380 : 32));
      const minWidth = Math.min(620, maxWidth);
      const maxHeight = Math.max(320, window.innerHeight - 140);
      const minHeight = Math.min(420, maxHeight);
      if (this.canvasResizeDirection !== 'vertical') {
        this.canvasPanelWidth = Math.max(minWidth, Math.min(maxWidth, this.canvasResizeInitial.width + deltaX));
      }
      if (this.canvasResizeDirection !== 'horizontal') {
        this.canvasPanelHeight = Math.max(minHeight, Math.min(maxHeight, this.canvasResizeInitial.height + deltaY));
      }
      this.cdr.detectChanges();
    }
  }

  @HostListener('document:mouseup')
  onDocumentMouseUp(): void {
    this.previewPopupDragging = false;
    this.previewPopupResizing = false;
    if (this.canvasResizing) {
      this.canvasResizing = false;
      this.redraw();
      this.cdr.detectChanges();
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateLayoutMode();
  }

  private centerPreviewPopup(): void {
    if (typeof window === 'undefined') {
      this.previewPopupWidth = 960;
      this.previewPopupHeight = 700;
      this.previewPopupLeft = 80;
      this.previewPopupTop = 80;
      return;
    }

    this.previewPopupWidth = Math.min(1024, Math.max(560, window.innerWidth - 40));
    this.previewPopupHeight = Math.min(760, Math.max(420, window.innerHeight - 40));

    this.previewPopupLeft = Math.max(8, Math.floor((window.innerWidth - this.previewPopupWidth) / 2));
    this.previewPopupTop = Math.max(8, Math.floor((window.innerHeight - this.previewPopupHeight) / 2));
  }

  private updateLayoutMode(): void {
    if (typeof window === 'undefined') {
      this.isDesktopLayout = false;
      return;
    }

    this.isDesktopLayout = window.innerWidth >= 1280;
    if (!this.isDesktopLayout) {
      this.canvasPanelWidth = Math.max(320, window.innerWidth - 32);
    } else {
      this.canvasPanelWidth = Math.min(this.canvasPanelWidth, Math.max(320, window.innerWidth - 380));
    }
    this.cdr.detectChanges();
  }

  private openInputPopup(title: string, initialValue = '', placeholder = ''): Promise<string | null> {
    this.showInputPopup = true;
    this.inputPopupTitle = title;
    this.inputPopupPlaceholder = placeholder;
    this.inputPopupValue = initialValue;
    this.cdr.detectChanges();

    return new Promise<string | null>((resolve) => {
      this.inputPopupResolver = resolve;
    });
  }

  confirmInputPopup(): void {
    if (!this.inputPopupResolver) {
      return;
    }

    const value = this.inputPopupValue;
    const resolve = this.inputPopupResolver;
    this.inputPopupResolver = null;
    this.showInputPopup = false;
    this.cdr.detectChanges();
    resolve(value);
  }

  cancelInputPopup(): void {
    if (!this.inputPopupResolver) {
      return;
    }

    const resolve = this.inputPopupResolver;
    this.inputPopupResolver = null;
    this.showInputPopup = false;
    this.cdr.detectChanges();
    resolve(null);
  }

  private getFileExtension(fileName: string): string {
    const parts = String(fileName || '').split('.');
    if (parts.length < 2) return '';
    return parts[parts.length - 1].toLowerCase();
  }

  private findImageElementAtPoint(point: Point): WhiteboardElement | null {
    for (let i = this.elements.length - 1; i >= 0; i--) {
      const element = this.elements[i];
      if (element.type !== 'image' || !element.start || !element.end) {
        continue;
      }

      const minX = Math.min(element.start.x, element.end.x);
      const maxX = Math.max(element.start.x, element.end.x);
      const minY = Math.min(element.start.y, element.end.y);
      const maxY = Math.max(element.start.y, element.end.y);

      if (point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY) {
        return element;
      }
    }

    return null;
  }

  private mapAttachment(file: any): BoardAttachmentItem {
    const name = file.issueName ?? file.originalFileName ?? file.azureFileName ?? file.fileName ?? file.name ?? 'Attachment';
    const fileType = file.contentType ?? file.type ?? file.fileType ?? file.documentType ?? file.mimeType ?? 'N/A';
    const sizeValue = Number(file.fileSize ?? file.size ?? file.contentLength ?? 0);
    const createdDate = file.createdAt ?? file.uploadedDate ?? file.createdDate ?? file.uploadDate ?? '';
    const downloadLink = file.downloadLink ?? file.fileUrl ?? '';

    return {
      name: String(name),
      fileType: String(fileType),
      size: sizeValue > 0 ? `${(sizeValue / 1024).toFixed(2)} KB` : 'N/A',
      createdDate: String(createdDate),
      downloadLink: String(downloadLink)
    };
  }
}


