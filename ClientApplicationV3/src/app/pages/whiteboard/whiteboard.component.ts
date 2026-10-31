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

type ToolType = 'pen' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'comment' | 'move';

interface WhiteboardElement {
  id: string;
  type: 'path' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'image';
  color: string;
  size: number;
  points?: Point[];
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
    <div class="h-[calc(90vh-25px)] rounded-xl border border-slate-200 bg-linear-to-br from-emerald-50 via-cyan-50 to-sky-100 p-3 shadow overflow-hidden">
      <div class="flex h-full flex-col gap-3 xl:flex-row">
        <section class="rounded-xl border border-white/60 bg-white/85 p-3 backdrop-blur overflow-auto xl:w-[320px] xl:flex-none">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-slate-800">Whiteboard</h2>
            <button type="button" class="rounded bg-slate-800 px-2 py-1 text-xs text-white hover:bg-slate-700" (click)="createNewBoard()">New</button>
          </div>

          <div class="mb-1 flex items-center justify-between gap-2">
            <label class="block text-xs text-slate-600">Board title</label>
            <button
              type="button"
              class="icon-btn icon-btn-sm"
              title="Rename whiteboard title"
              (click)="renameCurrentBoard()">
              <mat-icon>edit</mat-icon>
            </button>
          </div>
          <input [(ngModel)]="boardTitle" type="text" maxlength="120" class="mb-3 w-full rounded border border-slate-200 px-2 py-2 text-sm" placeholder="Project whiteboard" />

          <div class="mb-3 grid grid-cols-4 gap-2">
            <button type="button" class="icon-btn" title="Pen" [class.active]="tool==='pen'" (click)="setTool('pen')"><mat-icon>brush</mat-icon></button>
            <button type="button" class="icon-btn" title="Line" [class.active]="tool==='line'" (click)="setTool('line')"><mat-icon>show_chart</mat-icon></button>
            <button type="button" class="icon-btn" title="Rectangle" [class.active]="tool==='rect'" (click)="setTool('rect')"><mat-icon>rectangle</mat-icon></button>
            <button type="button" class="icon-btn" title="Circle" [class.active]="tool==='circle'" (click)="setTool('circle')"><mat-icon>circle</mat-icon></button>
            <button type="button" class="icon-btn" title="Arrow" [class.active]="tool==='arrow'" (click)="setTool('arrow')"><mat-icon>arrow_right_alt</mat-icon></button>
            <button type="button" class="icon-btn" title="Text" [class.active]="tool==='text'" (click)="setTool('text')"><mat-icon>title</mat-icon></button>
            <button type="button" class="icon-btn" title="Comment pin" [class.active]="tool==='comment'" (click)="setTool('comment')"><mat-icon>comment</mat-icon></button>
            <button type="button" class="icon-btn" title="Move image" [class.active]="tool==='move'" (click)="setTool('move')"><mat-icon>open_with</mat-icon></button>
          </div>

          <div class="mb-3">
            <label class="mb-1 block text-xs text-slate-600">Pen color</label>
            <div class="flex items-center gap-2">
              <input [(ngModel)]="strokeColor" type="color" class="h-10 w-16 rounded border border-slate-200" />
              <div class="flex gap-1">
                <button *ngFor="let color of colorPresets" type="button" class="h-6 w-6 rounded-full border border-slate-200" [style.background]="color" (click)="strokeColor=color"></button>
              </div>
            </div>
          </div>

          <div class="mb-3">
            <label class="mb-1 block text-xs text-slate-600">Pen size: {{ strokeSize }}</label>
            <input [(ngModel)]="strokeSize" type="range" min="1" max="20" class="w-full" />
          </div>

          <div class="mb-3">
            <label class="mb-1 block text-xs text-slate-600">Background</label>
            <input [(ngModel)]="backgroundColor" type="color" class="h-10 w-16 rounded border border-slate-200" (change)="redrawAndSync()" />
          </div>

          <div class="mb-3 grid grid-cols-5 gap-2">
            <button type="button" class="icon-btn" title="Undo" (click)="undo()"><mat-icon>undo</mat-icon></button>
            <button type="button" class="icon-btn" title="Redo" (click)="redo()"><mat-icon>redo</mat-icon></button>
            <button type="button" class="icon-btn" title="Clear board" (click)="clearBoard()"><mat-icon>ink_eraser</mat-icon></button>
            <button type="button" class="icon-btn" title="Upload image" (click)="fileInput.click()"><mat-icon>image</mat-icon></button>
            <button type="button" class="icon-btn" title="Attach files" (click)="attachmentInput.click()"><mat-icon>attach_file</mat-icon></button>
          </div>

          <input #fileInput type="file" accept="image/*" class="hidden" (change)="onImageSelected($event)" />
          <input #attachmentInput type="file" multiple class="hidden" (change)="onAttachmentsSelected($event)" />

          <div class="mb-3 grid grid-cols-3 gap-2">
            <button type="button" class="save-btn" title="Save board" (click)="saveBoard()"><mat-icon>save</mat-icon></button>
            <button type="button" class="icon-btn" title="Export PNG" (click)="exportPng()"><mat-icon>image</mat-icon></button>
            <button type="button" class="icon-btn" title="Export PDF" (click)="exportPdf()"><mat-icon>picture_as_pdf</mat-icon></button>
          </div>

          <div class="mb-3">
            <label class="mb-1 block text-xs text-slate-600">Boards</label>
            <div class="max-h-40 overflow-auto rounded border border-slate-200">
              <button
                *ngFor="let board of boards"
                type="button"
                class="flex w-full items-center justify-between border-b border-slate-100 px-2 py-2 text-left text-sm hover:bg-slate-50"
                (click)="onBoardRowClick(board)">
                <span class="truncate pr-2">{{ board.title || 'Untitled Whiteboard' }}</span>
                <span class="flex items-center gap-1">
                  <button
                    type="button"
                    class="icon-btn icon-btn-sm"
                    title="Delete board"
                    (click)="deleteSavedBoard(board, $event)">
                    <mat-icon>delete</mat-icon>
                  </button>
                  <mat-icon class="text-slate-500" style="font-size:16px;width:16px;height:16px;line-height:16px;">chevron_right</mat-icon>
                </span>
              </button>
            </div>
          </div>

          <div class="mb-3">
            <label class="mb-1 block text-xs text-slate-600">Attachments ({{ attachments.length }})</label>
            <div class="max-h-40 overflow-auto rounded border border-slate-200 bg-white">
              <div *ngIf="attachments.length === 0" class="px-2 py-2 text-xs text-slate-500">No attachments uploaded for this board.</div>
              <div *ngFor="let file of attachments" class="flex items-center justify-between gap-2 border-b border-slate-100 px-2 py-2 text-xs">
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

          <div>
            <h3 class="mb-2 text-sm font-semibold text-slate-700">Comments</h3>
            <div class="mb-2 flex gap-2">
              <input [(ngModel)]="newCommentText" type="text" class="flex-1 rounded border border-slate-200 px-2 py-2 text-sm" placeholder="Add comment" />
              <button type="button" class="rounded bg-cyan-600 px-3 text-sm text-white" (click)="addComment()">Add</button>
            </div>
            <div class="max-h-44 overflow-auto rounded border border-slate-200 bg-white">
              <div *ngFor="let item of comments" class="border-b border-slate-100 px-2 py-2 text-xs text-slate-700">
                <div class="font-medium">{{ item.createdBy || 'User' }}</div>
                <div>{{ item.commentText }}</div>
              </div>
            </div>
          </div>
        </section>

        <section
          class="relative rounded-xl border border-white/60 bg-white/75 p-2 backdrop-blur xl:flex-none"
          [style.width]="isDesktopLayout ? (canvasPanelWidth + 'px') : '100%'"
          [style.height.px]="canvasPanelHeight">
          <canvas
            #boardCanvas
            class="h-full w-full rounded-lg border border-cyan-100 bg-white"
            (mousedown)="onPointerDown($event)"
            (mousemove)="onPointerMove($event)"
            (mouseup)="onPointerUp($event)"
            (mouseleave)="onPointerUp($event)">
          </canvas>

          <div
            class="absolute bottom-3 right-3 z-20 h-5 w-5 cursor-nwse-resize rounded border border-slate-300 bg-white/90"
            title="Resize canvas area"
            (mousedown)="startCanvasResize($event)">
          </div>

          <div class="absolute right-3 top-3 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
            {{ liveStatus }}
          </div>

          <div class="absolute left-3 top-3 rounded-lg border border-slate-300 bg-white/90 px-2 py-1 text-xs text-slate-700">
            Active tool: {{ tool === 'move' ? 'move-image' : tool }}
          </div>
        </section>
      </div>

      <div *ngIf="showAttachmentPreviewPopup" class="fixed inset-0 z-60 bg-black/70 p-4">
        <div
          class="absolute overflow-hidden rounded-xl bg-white shadow-2xl"
          [style.width.px]="previewPopupWidth"
          [style.height.px]="previewPopupHeight"
          [style.left.px]="previewPopupLeft"
          [style.top.px]="previewPopupTop">
          <div
            class="flex cursor-move items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-3"
            (mousedown)="startPreviewPopupDrag($event)">
            <h4 class="truncate text-sm font-semibold text-gray-700">{{ previewAttachmentName || 'Document Preview' }}</h4>
            <button
              type="button"
              (click)="closeAttachmentPreview()"
              class="text-red-500 transition hover:text-red-600"
              title="Close preview">
              <mat-icon>close</mat-icon>
            </button>
          </div>

          <div class="flex h-[calc(100%-58px)] items-center justify-center overflow-auto bg-gray-100 p-3">
            <img
              *ngIf="previewAttachmentType === 'image' && previewAttachmentUrl"
              [src]="previewAttachmentUrl"
              alt="Attachment preview"
              class="max-h-full max-w-full rounded border border-gray-200 bg-white object-contain shadow-sm" />

            <iframe
              *ngIf="previewAttachmentType === 'pdf' && previewAttachmentSafeUrl"
              [src]="previewAttachmentSafeUrl"
              class="h-full w-full rounded border border-gray-200 bg-white">
            </iframe>

            <div *ngIf="previewAttachmentType === 'other'" class="flex h-full flex-col items-center justify-center gap-3 text-gray-600">
              <mat-icon style="font-size: 36px; width: 36px; height: 36px;">insert_drive_file</mat-icon>
              <p class="text-sm">Preview is not available for this file type.</p>
              <button
                type="button"
                (click)="downloadPreviewAttachment()"
                class="rounded bg-blue-600 px-3 py-1.5 text-sm text-white transition hover:bg-blue-700">
                Download File
              </button>
            </div>
          </div>

          <div
            class="absolute bottom-2 right-2 h-5 w-5 cursor-nwse-resize rounded border border-slate-300 bg-white/90"
            title="Resize preview"
            (mousedown)="startPreviewPopupResize($event)">
          </div>
        </div>
      </div>

      <div *ngIf="showInputPopup" class="fixed inset-0 z-70 flex items-center justify-center bg-black/45 p-4">
        <div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl">
          <h4 class="mb-3 text-sm font-semibold text-slate-800">{{ inputPopupTitle }}</h4>
          <input
            [(ngModel)]="inputPopupValue"
            [placeholder]="inputPopupPlaceholder"
            type="text"
            maxlength="200"
            class="mb-4 w-full rounded border border-slate-300 px-3 py-2 text-sm"
            (keydown.enter)="confirmInputPopup()"
            (keydown.escape)="cancelInputPopup()" />

          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              (click)="cancelInputPopup()">
              Cancel
            </button>
            <button
              type="button"
              class="rounded bg-cyan-600 px-3 py-1.5 text-sm text-white hover:bg-cyan-700"
              (click)="confirmInputPopup()">
              Save
            </button>
          </div>
        </div>
      </div>

      <div *ngIf="showDeleteBoardConfirmPopup" class="fixed inset-0 z-70 flex items-center justify-center bg-black/45 p-4">
        <div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-2xl" (click)="$event.stopPropagation()">
          <h4 class="mb-2 text-sm font-semibold text-slate-800">Delete Saved Board</h4>
          <p class="mb-4 text-sm text-slate-600">
            Are you sure you want to delete
            <span class="font-semibold text-slate-800">{{ pendingDeleteBoardTitle || 'Untitled Whiteboard' }}</span>?
          </p>

          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              (click)="cancelDeleteSavedBoard()"
              [disabled]="isDeletingBoard">
              Cancel
            </button>
            <button
              type="button"
              class="rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-60"
              (click)="confirmDeleteSavedBoard()"
              [disabled]="isDeletingBoard">
              {{ isDeletingBoard ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display:block; }
    .icon-btn {
      border: 1px solid rgb(203 213 225);
      border-radius: 0.5rem;
      background: rgb(255 255 255);
      color: rgb(51 65 85);
      height: 2.15rem;
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .icon-btn.active {
      background: rgb(14 116 144);
      color: white;
      border-color: rgb(14 116 144);
    }
    .icon-btn:hover { background: rgb(248 250 252); }
    .icon-btn-sm {
      width: 2rem;
      min-width: 2rem;
      height: 2rem;
    }
    .save-btn {
      border-radius: 0.5rem;
      background: rgb(22 163 74);
      color: white;
      height: 2.15rem;
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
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
  inputPopupTitle = '';
  inputPopupPlaceholder = '';
  inputPopupValue = '';
  showDeleteBoardConfirmPopup = false;
  pendingDeleteBoardId = '';
  pendingDeleteBoardTitle = '';
  isDeletingBoard = false;

  private previewPopupDragging = false;
  private previewPopupResizing = false;
  private previewPopupOffset: Point = { x: 0, y: 0 };
  private previewPopupResizeStart: Point = { x: 0, y: 0 };
  private previewPopupResizeInitial = { width: 960, height: 700 };
  private canvasResizing = false;
  private canvasResizeStart = { x: 0, y: 0 };
  private canvasResizeInitial = { width: 980, height: 620 };
  private inputPopupResolver: ((value: string | null) => void) | null = null;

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
    this.createNewBoard();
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
    this.loadBoard(recordId);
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

  createNewBoard(): void {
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
  }

  private getCanvasPoint(event: MouseEvent): Point {
    const canvas = this.boardCanvas.nativeElement;
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  onPointerDown(event: MouseEvent): void {
    const point = this.getCanvasPoint(event);

    if (this.tool === 'move') {
      const imageElement = this.findImageElementAtPoint(point);
      if (imageElement?.start) {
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

    this.drawing = true;
    this.startPoint = point;
    this.draftPath = [point];

    if (this.tool === 'pen') {
      this.pushUndoState();
      this.elements.push({
        id: crypto.randomUUID(),
        type: 'path',
        color: this.strokeColor,
        size: this.strokeSize,
        points: [point]
      });
    }
  }

  onPointerMove(event: MouseEvent): void {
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

    if (this.tool === 'pen') {
      const last = this.elements[this.elements.length - 1];
      if (last && last.type === 'path') {
        last.points = [...(last.points || []), point];
        this.redraw();
      }
      return;
    }

    this.draftPath = [this.startPoint, point];
    this.redraw(point);
  }

  onPointerUp(event: MouseEvent): void {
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

    if (this.tool !== 'pen') {
      this.pushUndoState();
      this.elements.push(this.createShapeElement(this.startPoint, point));
    }

    this.drawing = false;
    this.startPoint = null;
    this.draftPath = [];
    this.redrawAndSync();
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

    if (this.drawing && this.startPoint && previewEndPoint && this.tool !== 'pen') {
      this.drawElement(ctx, this.createShapeElement(this.startPoint, previewEndPoint));
    }
  }

  private drawElement(ctx: CanvasRenderingContext2D, element: WhiteboardElement): void {
    ctx.strokeStyle = element.color;
    ctx.fillStyle = element.color;
    ctx.lineWidth = element.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (element.type === 'path' && element.points && element.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(element.points[0].x, element.points[0].y);
      for (const p of element.points.slice(1)) {
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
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

  startCanvasResize(event: MouseEvent): void {
    event.preventDefault();
    this.canvasResizing = true;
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
      const maxWidth = this.isDesktopLayout ? Math.max(620, window.innerWidth - 380) : window.innerWidth - 32;
      this.canvasPanelWidth = Math.max(620, Math.min(maxWidth, this.canvasResizeInitial.width + deltaX));
      this.canvasPanelHeight = Math.max(420, Math.min(window.innerHeight - 140, this.canvasResizeInitial.height + deltaY));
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
      this.canvasPanelWidth = Math.max(620, window.innerWidth - 32);
    } else {
      this.canvasPanelWidth = Math.min(this.canvasPanelWidth, Math.max(620, window.innerWidth - 380));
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


