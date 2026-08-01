import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AIService } from '../../services/AI.service';
import { BrainstormIdeaPayload, BrainstormService } from '../../services/Brainstorm.service';
import { EnvService } from '../../services/EnvService';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface BrainstormIdea {
  recordId: string;
  boardCode: string;
  title: string;
  description: string;
  noteColor: string;
  category: string;
  tags: string[];
  kanbanStatus: string;
  sortOrder: number;
  votesCount: number;
  commentsCount: number;
  isTask: boolean;
  updatedDate?: string;
}

@Component({
  selector: 'app-brainstorm-ideas',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule, MatIconModule],
  template: `
    <div class="h-[calc(90vh-25px)] overflow-auto p-4 rounded-lg border border-slate-200 shadow bg-linear-to-br from-amber-50 via-lime-50 to-cyan-50">
      <div class="flex flex-col lg:flex-row gap-4 min-h-full">
        <section class="lg:w-1/3 bg-white/90 border border-slate-200 rounded-xl p-4 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-lg font-semibold text-slate-800">Idea Composer</h2>
            <span class="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700">Realtime</span>
          </div>

          <div class="grid gap-2">
            <input [(ngModel)]="boardCode" (blur)="onBoardChanged()" class="rounded border px-3 py-2 text-sm" placeholder="Board code" />
            <input [(ngModel)]="ideaModel.title" class="rounded border px-3 py-2 text-sm" placeholder="Idea title" />
            <textarea [(ngModel)]="ideaModel.description" rows="4" class="rounded border px-3 py-2 text-sm" placeholder="Sticky note thought"></textarea>
            <div class="grid grid-cols-2 gap-2">
              <input [(ngModel)]="ideaModel.category" class="rounded border px-3 py-2 text-sm" placeholder="Category" />
              <input [(ngModel)]="tagsInput" class="rounded border px-3 py-2 text-sm" placeholder="Tags (comma separated)" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <select [(ngModel)]="ideaModel.kanbanStatus" class="rounded border px-3 py-2 text-sm">
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Done</option>
              </select>
              <input [(ngModel)]="ideaModel.noteColor" type="color" class="h-10 rounded border px-2" />
            </div>

            <div class="flex gap-2">
              <button type="button" (click)="saveIdea()" class="flex-1 rounded bg-emerald-600 text-white px-3 py-2 text-sm hover:bg-emerald-500">{{ selectedIdeaId ? 'Update' : 'Add' }} Idea</button>
              <button type="button" (click)="clearEditor()" class="rounded bg-slate-200 text-slate-700 px-3 py-2 text-sm hover:bg-slate-300">Clear</button>
            </div>

            <div class="flex gap-2">
              <button type="button" (click)="generateAiIdeas()" class="rounded bg-indigo-600 text-white px-3 py-2 text-sm hover:bg-indigo-500">AI Suggestions</button>
              <button type="button" (click)="exportBoard()" class="rounded bg-cyan-600 text-white px-3 py-2 text-sm hover:bg-cyan-500">Export</button>
              <label class="rounded bg-orange-500 text-white px-3 py-2 text-sm hover:bg-orange-400 cursor-pointer">
                Attach
                <input type="file" multiple class="hidden" (change)="onFilesSelected($event)" />
              </label>
            </div>

            <div *ngIf="selectedIdeaId && files.length > 0" class="border rounded p-2 bg-slate-50">
              <div class="text-xs font-semibold mb-1">Attachments</div>
              <div *ngFor="let file of files" class="text-xs py-1 flex items-center justify-between gap-2 border-b last:border-b-0">
                <span class="truncate">{{ file.fileName }}</span>
                <button type="button" (click)="copyFileLink(file)" class="text-blue-600">Link</button>
              </div>
            </div>

            <div class="border rounded p-2 bg-white">
              <div class="text-xs font-semibold mb-2">Notifications ({{ unreadNotifications }})</div>
              <div class="max-h-28 overflow-auto">
                <button *ngFor="let n of notifications" type="button" (click)="markNotification(n.recordId)" class="w-full text-left text-xs py-1 px-2 rounded hover:bg-slate-50" [class.font-semibold]="!n.isRead">
                  {{ n.message || 'Update' }}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="lg:w-2/3 grid grid-rows-[auto_auto_1fr] gap-3 min-h-0">
          <div class="bg-white/90 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
            <input [(ngModel)]="searchQuery" (ngModelChange)="applyFilters()" class="rounded border px-3 py-2 text-sm w-48" placeholder="Search ideas" />
            <input [(ngModel)]="filterCategory" (ngModelChange)="applyFilters()" class="rounded border px-3 py-2 text-sm w-36" placeholder="Category" />
            <input [(ngModel)]="filterTag" (ngModelChange)="applyFilters()" class="rounded border px-3 py-2 text-sm w-36" placeholder="Tag" />
            <button type="button" (click)="loadIdeas()" class="rounded bg-slate-700 text-white px-3 py-2 text-sm">Refresh</button>
            <span class="text-xs text-slate-500">Room: {{ boardCode }}</span>
          </div>

          <div class="bg-white/90 border border-slate-200 rounded-xl p-3">
            <div class="text-sm font-semibold mb-2 text-slate-700">Sticky Notes</div>
            <div cdkDropList [cdkDropListData]="filteredIdeas" (cdkDropListDropped)="dropSticky($event)" class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-auto">
              <article *ngFor="let idea of filteredIdeas" cdkDrag class="rounded-lg p-3 shadow border" [style.background]="idea.noteColor || '#fef08a'">
                <div class="flex justify-between items-start gap-2">
                  <div>
                    <div class="font-semibold text-sm text-slate-800">{{ idea.title }}</div>
                    <div class="text-xs text-slate-600">{{ idea.category || 'General' }}</div>
                  </div>
                  <div class="flex items-center gap-1">
                    <button type="button" (click)="voteIdea(idea, true)" class="text-green-700"><mat-icon style="font-size:16px;width:16px;height:16px;">thumb_up</mat-icon></button>
                    <span class="text-xs">{{ idea.votesCount || 0 }}</span>
                  </div>
                </div>
                <p class="text-xs text-slate-700 mt-2 whitespace-pre-wrap">{{ idea.description }}</p>
                <div class="mt-2 flex flex-wrap gap-1">
                  <span *ngFor="let t of idea.tags" class="text-[10px] px-2 py-0.5 rounded-full bg-white/70 border">{{ t }}</span>
                </div>
                <div class="mt-2 flex items-center justify-end text-xs">
                  <div class="flex items-center gap-1">
                    <button type="button" (click)="editIdea(idea)" class="text-blue-700 hover:text-blue-600" title="Edit">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">edit</mat-icon>
                    </button>
                    <button type="button" (click)="showHistory(idea)" class="text-violet-700 hover:text-violet-600" title="History">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">history</mat-icon>
                    </button>
                    <button type="button" (click)="openComments(idea)" class="text-cyan-700 hover:text-cyan-600 flex items-center gap-1" title="Comments">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">comment</mat-icon>
                      <span>{{ idea.commentsCount || 0 }}</span>
                    </button>
                    <button type="button" (click)="openFileListPopup(idea)" class="text-amber-700 hover:text-amber-600" title="Files">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">attach_file</mat-icon>
                    </button>
                    <button type="button" (click)="convertToTask(idea)" class="text-emerald-700 hover:text-emerald-600" title="Convert to Task">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">task_alt</mat-icon>
                    </button>
                    <button type="button" (click)="deleteIdea(idea)" class="text-rose-700 hover:text-rose-600" title="Delete">
                      <mat-icon style="font-size:16px;width:16px;height:16px;">delete</mat-icon>
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </div>

          <div class="bg-white/90 border border-slate-200 rounded-xl p-3 min-h-0 overflow-auto">
            <div class="text-sm font-semibold mb-2 text-slate-700">Kanban Integration</div>
            <div class="grid grid-cols-1 xl:grid-cols-5 gap-2">
              <div *ngFor="let col of columns" class="rounded border border-slate-200 bg-slate-50">
                <div class="px-2 py-1 text-xs font-semibold border-b bg-slate-100">{{ col.label }} ({{ getIdeasByStatus(col.key).length }})</div>
                <div cdkDropList [id]="col.key" [cdkDropListData]="getIdeasByStatus(col.key)" [cdkDropListConnectedTo]="dropListIds" (cdkDropListDropped)="dropKanban($event, col.key)" class="p-2 min-h-24 space-y-2">
                  <div *ngFor="let item of getIdeasByStatus(col.key)" cdkDrag class="rounded bg-white p-2 border text-xs">
                    <div class="font-semibold">{{ item.title }}</div>
                    <div class="text-slate-500">{{ item.category || 'General' }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div *ngIf="commentDrawerOpen" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div class="bg-white rounded-xl shadow-xl border w-full max-w-2xl max-h-[80vh] overflow-auto p-4">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold">Comments</h3>
            <button type="button" (click)="commentDrawerOpen = false" class="text-slate-600">Close</button>
          </div>
          <div class="text-sm font-medium mb-2">{{ activeCommentIdea?.title }}</div>
          <div class="space-y-2 max-h-80 overflow-auto">
            <div *ngFor="let c of comments" class="text-xs border rounded p-2">
              <div class="font-semibold text-slate-700">{{ c.createdBy || 'User' }}</div>
              <div>{{ c.commentText }}</div>
            </div>
          </div>
          <textarea [(ngModel)]="newComment" rows="3" class="w-full mt-3 rounded border px-3 py-2 text-sm" placeholder="Add comment"></textarea>
          <button type="button" (click)="addComment()" class="mt-2 rounded bg-sky-600 text-white px-3 py-2 text-sm">Post Comment</button>
        </div>
      </div>

      <div *ngIf="historyOpen" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div class="bg-white rounded-xl shadow-xl border w-full max-w-3xl max-h-[80vh] overflow-auto p-4">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold">Version History</h3>
            <button type="button" (click)="historyOpen = false" class="text-slate-600">Close</button>
          </div>
          <div *ngFor="let h of historyRows" class="text-xs border-b py-2">
            <div class="font-semibold">{{ h.actionType }} by {{ h.actionBy || 'System' }}</div>
            <div class="text-slate-500 mb-1">{{ h.createdDate | date:'dd-MMM-yyyy HH:mm' }}</div>
            <pre class="whitespace-pre-wrap bg-slate-50 rounded p-2">{{ h.snapshotJson }}</pre>
          </div>
        </div>
      </div>

      <div *ngIf="fileListPopupOpen" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div class="bg-white rounded-xl shadow-xl border w-full max-w-2xl max-h-[80vh] overflow-auto p-4">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold">Attachments</h3>
            <button type="button" (click)="closeFileListPopup()" class="text-slate-600">Close</button>
          </div>
          <div class="text-sm font-medium mb-2">{{ fileListIdeaTitle || 'Idea Files' }}</div>

          <div *ngIf="fileListLoading" class="text-xs text-slate-500 py-4">Loading files...</div>
          <div *ngIf="!fileListLoading && popupFiles.length === 0" class="text-xs text-slate-500 py-4">No files found.</div>

          <div *ngIf="!fileListLoading && popupFiles.length > 0" class="space-y-2">
            <div *ngFor="let file of popupFiles" class="text-xs border rounded p-2 flex items-center justify-between gap-2">
              <span class="truncate">{{ file.fileName }}</span>
              <button type="button" (click)="copyFileLink(file)" class="text-blue-600">Link</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class BrainstormIdeasComponent implements OnInit, OnDestroy {
  boardCode = 'default_board';
  searchQuery = '';
  filterCategory = '';
  filterTag = '';

  selectedIdeaId: string | null = null;
  ideaModel: BrainstormIdeaPayload = this.getDefaultIdeaModel();
  originalIdeaSnapshot: BrainstormIdeaPayload | null = null;
  attachmentChanged = false;
  tagsInput = '';

  ideas: BrainstormIdea[] = [];
  filteredIdeas: BrainstormIdea[] = [];
  files: any[] = [];

  comments: any[] = [];
  newComment = '';
  commentDrawerOpen = false;
  activeCommentIdea: BrainstormIdea | null = null;

  notifications: any[] = [];
  unreadNotifications = 0;

  historyOpen = false;
  historyRows: any[] = [];

  fileListPopupOpen = false;
  fileListLoading = false;
  fileListIdeaTitle = '';
  popupFiles: any[] = [];

  ws: WebSocket | null = null;

  columns = [
    { key: 'backlog', label: 'Backlog' },
    { key: 'todo', label: 'To Do' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'review', label: 'Review' },
    { key: 'done', label: 'Done' }
  ];

  constructor(
    private brainstormService: BrainstormService,
    private aiService: AIService,
    private toastr: ToastrNotificationService,
    private pageTitleService: PageTitleService,
    private envService: EnvService,
    private cdr: ChangeDetectorRef

  ) {}

  get dropListIds(): string[] {
    return this.columns.map(x => x.key);
  }

  ngOnInit(): void {
    this.pageTitleService.setTitle('Brainstorming & Ideas');
    this.loadIdeas();
    this.loadNotifications();
    this.connectRealtime();
  }

  ngOnDestroy(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  async loadIdeas(): Promise<void> {
    try {
      const result = await this.brainstormService.listIdeas({
        boardCode: this.boardCode,
        query: this.searchQuery,
        category: this.filterCategory,
        tag: this.filterTag
      });

      this.ideas = (result ?? []).map((x: any) => ({
        recordId: String(x.recordId ?? ''),
        boardCode: String(x.boardCode ?? this.boardCode),
        title: String(x.title ?? ''),
        description: String(x.description ?? ''),
        noteColor: String(x.noteColor ?? '#fef08a'),
        category: String(x.category ?? 'General'),
        tags: Array.isArray(x.tags) ? x.tags.map((t: any) => String(t)) : [],
        kanbanStatus: String(x.kanbanStatus ?? 'backlog'),
        sortOrder: Number(x.sortOrder ?? 0),
        votesCount: Number(x.votesCount ?? 0),
        commentsCount: Number(x.commentsCount ?? 0),
        isTask: Boolean(x.isTask),
        updatedDate: x.updatedDate ? String(x.updatedDate) : undefined
      }));
      this.applyFilters();
    } catch {
      this.toastr.showError('Failed to load brainstorm ideas.');
    }
    this.cdr.detectChanges();
  }

  applyFilters(): void {
    const q = this.searchQuery.trim().toLowerCase();
    const category = this.filterCategory.trim().toLowerCase();
    const tag = this.filterTag.trim().toLowerCase();

    this.filteredIdeas = this.ideas.filter(x => {
      const searchable = `${x.title} ${x.description} ${x.category} ${x.tags.join(' ')}`.toLowerCase();
      const matchesQ = !q || searchable.includes(q);
      const matchesCategory = !category || x.category.toLowerCase().includes(category);
      const matchesTag = !tag || x.tags.some(t => t.toLowerCase().includes(tag));
      const matchesBoard = !this.boardCode || x.boardCode === this.boardCode;
      return matchesQ && matchesCategory && matchesTag && matchesBoard;
    });
  }

  async editIdea(idea: BrainstormIdea): Promise<void> {
    this.selectedIdeaId = idea.recordId;
    const mappedIdea: BrainstormIdeaPayload = {
      recordId: idea.recordId,
      boardCode: idea.boardCode,
      title: idea.title,
      description: idea.description,
      noteColor: idea.noteColor,
      category: idea.category,
      tags: [...idea.tags],
      kanbanStatus: idea.kanbanStatus,
      sortOrder: idea.sortOrder
    };

    this.ideaModel = { ...mappedIdea };
    this.originalIdeaSnapshot = { ...mappedIdea, tags: [...(mappedIdea.tags || [])] };
    this.attachmentChanged = false;
    this.tagsInput = idea.tags.join(', ');
    await this.loadFiles();
    this.cdr.detectChanges();
  }

  clearEditor(): void {
    this.selectedIdeaId = null;
    this.ideaModel = this.getDefaultIdeaModel();
    this.originalIdeaSnapshot = null;
    this.attachmentChanged = false;
    this.tagsInput = '';
    this.files = [];
    this.pendingFiles = [];
    this.closeFileListPopup();
    this.cdr.detectChanges();
  }

  async saveIdea(): Promise<void> {
    if (!this.ideaModel.title?.trim()) {
      this.toastr.showError('Idea title is required.');
      return;
    }

    const payload: BrainstormIdeaPayload = {
      ...this.ideaModel,
      boardCode: this.boardCode,
      tags: this.tagsInput
        .split(',')
        .map(x => x.trim())
        .filter(x => !!x)
    };

    if (this.selectedIdeaId && !this.hasIdeaChanges(payload) && !this.attachmentChanged) {
      this.toastr.showWarning('No changes detected.');
      return;
    }

    try {
      const response = await this.brainstormService.saveIdea(payload);
      const ideaId =
        this.selectedIdeaId ||
        response?.apiData?.resultGuid ||
        response?.apidata?.resultGuid ||
        response?.apiData?.ResultGuid ||
        response?.apidata?.ResultGuid ||
        '';

      if (ideaId && this.pendingFiles.length > 0) {
        await this.brainstormService.uploadFilesForIdea(ideaId, this.pendingFiles);
        this.pendingFiles = [];
        this.attachmentChanged = true;
      }

      this.toastr.showSuccess(this.selectedIdeaId ? 'Idea updated.' : 'Idea created.');
      this.broadcastRealtime('idea_saved');
      await this.refreshBoardData();
      this.clearEditor();
    } catch {
      this.toastr.showError('Unable to save idea.');
    }
  }

  async deleteIdea(idea: BrainstormIdea): Promise<void> {
    try {
      await this.brainstormService.deleteIdea(idea.recordId);
      this.toastr.showSuccess('Idea deleted.');
      this.broadcastRealtime('idea_deleted');
      await this.refreshBoardData();
    } catch {
      this.toastr.showError('Delete failed.');
    }
  }

  async voteIdea(idea: BrainstormIdea, upvote: boolean): Promise<void> {
    try {
      await this.brainstormService.vote(idea.recordId, upvote);
      this.broadcastRealtime('idea_voted');
      await this.refreshBoardData();
    } catch {
      this.toastr.showError('Vote failed.');
    }
  }

  async convertToTask(idea: BrainstormIdea): Promise<void> {
    try {
      await this.brainstormService.convertToTask(idea.recordId, idea.kanbanStatus || 'todo');
      this.toastr.showSuccess('Idea converted to task and synced to Kanban.');
      this.broadcastRealtime('idea_converted');
      await this.refreshBoardData();
    } catch {
      this.toastr.showError('Task conversion failed.');
    }
  }

  dropSticky(event: CdkDragDrop<BrainstormIdea[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    moveItemInArray(this.filteredIdeas, event.previousIndex, event.currentIndex);
    this.filteredIdeas.forEach((item, idx) => {
      item.sortOrder = idx;
      this.brainstormService.saveIdea({
        recordId: item.recordId,
        boardCode: item.boardCode,
        title: item.title,
        description: item.description,
        category: item.category,
        tags: item.tags,
        noteColor: item.noteColor,
        kanbanStatus: item.kanbanStatus,
        sortOrder: item.sortOrder,
        convertToTask: item.isTask
      });
    });
    this.broadcastRealtime('sticky_reordered');
  }

  dropKanban(event: CdkDragDrop<BrainstormIdea[]>, targetStatus: string): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    const moved = event.container.data[event.currentIndex];
    if (!moved) {
      return;
    }

    moved.kanbanStatus = targetStatus;
    moved.sortOrder = event.currentIndex;

    this.brainstormService.saveIdea({
      recordId: moved.recordId,
      boardCode: moved.boardCode,
      title: moved.title,
      description: moved.description,
      category: moved.category,
      tags: moved.tags,
      noteColor: moved.noteColor,
      kanbanStatus: targetStatus,
      sortOrder: moved.sortOrder,
      convertToTask: true
    }).then(() => {
      this.broadcastRealtime('kanban_moved');
      this.loadIdeas();
    }).catch(() => {
      this.toastr.showError('Kanban move failed.');
    });
  }

  getIdeasByStatus(status: string): BrainstormIdea[] {
    return this.filteredIdeas
      .filter(x => (x.kanbanStatus || 'backlog') === status)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }

  async openComments(idea: BrainstormIdea): Promise<void> {
    this.activeCommentIdea = idea;
    this.commentDrawerOpen = true;
    await this.reloadComments();
  }

  async addComment(): Promise<void> {
    if (!this.activeCommentIdea || !this.newComment.trim()) {
      return;
    }

    try {
      await this.brainstormService.addComment(this.activeCommentIdea.recordId, this.newComment.trim());
      this.newComment = '';
      this.broadcastRealtime('comment_added');
      await this.reloadComments();
      await this.refreshBoardData();
    } catch {
      this.toastr.showError('Comment could not be posted.');
    }
  }

  async reloadComments(): Promise<void> {
    if (!this.activeCommentIdea) {
      this.comments = [];
      return;
    }

    this.comments = await this.brainstormService.listComments(this.activeCommentIdea.recordId);
  }

  async loadNotifications(): Promise<void> {
    try {
      this.notifications = await this.brainstormService.listNotifications();
      this.unreadNotifications = this.notifications.filter(x => !x.isRead).length;
    } catch {
      this.notifications = [];
      this.unreadNotifications = 0;
    }

    this.cdr.detectChanges();
  }

  async markNotification(recordId: string): Promise<void> {
    try {
      await this.brainstormService.markNotificationAsRead(recordId);
      await this.loadNotifications();
    } catch {
      this.toastr.showError('Notification update failed.');
    }
  }

  async showHistory(idea: BrainstormIdea): Promise<void> {
    try {
      this.historyRows = await this.brainstormService.getIdeaHistory(idea.recordId);
      this.historyOpen = true;
    } catch {
      this.toastr.showError('Unable to load history.');
    }
  }

  pendingFiles: File[] = [];

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.pendingFiles = input.files ? Array.from(input.files) : [];

    if (!this.selectedIdeaId) {
      this.toastr.showSuccess('Files staged. Save idea to upload.');
      return;
    }

    this.brainstormService.uploadFilesForIdea(this.selectedIdeaId, this.pendingFiles)
      .then(() => {
        this.pendingFiles = [];
        this.attachmentChanged = true;
        this.toastr.showSuccess('Attachment uploaded. Click Update to save edit session.');
        this.refreshBoardData();
        this.loadFiles();
      })
      .catch(() => this.toastr.showError('Attachment upload failed.'));
  }

  async loadFiles(): Promise<void> {
    if (!this.selectedIdeaId) {
      this.files = [];
      this.cdr.detectChanges();
      return;
    }

    this.files = await this.brainstormService.getFilesForIdea(this.selectedIdeaId);
    this.cdr.detectChanges();
  }

  async openFileListPopup(idea: BrainstormIdea): Promise<void> {
    this.fileListPopupOpen = true;
    this.fileListLoading = true;
    this.fileListIdeaTitle = idea?.title || '';
    this.popupFiles = [];
    this.cdr.detectChanges();

    try {
      this.popupFiles = await this.brainstormService.getFilesForIdea(idea.recordId);
    } catch {
      this.popupFiles = [];
      this.toastr.showError('Unable to load attachments.');
    } finally {
      this.fileListLoading = false;
      this.cdr.detectChanges();
    }
  }

  closeFileListPopup(): void {
    this.fileListPopupOpen = false;
    this.fileListLoading = false;
    this.fileListIdeaTitle = '';
    this.popupFiles = [];
  }

  copyFileLink(file: any): void {
    const url = String(file?.downloadLink || '');
    if (!url) {
      this.toastr.showError('No file link available.');
      return;
    }

    navigator.clipboard.writeText(url)
      .then(() => this.toastr.showSuccess('Link copied.'))
      .catch(() => this.toastr.showError('Unable to copy link.'));
  }

  async generateAiIdeas(): Promise<void> {
    try {
      const history = this.ideas.slice(0, 10).map(x => ({
        role: 'user' as const,
        content: `${x.title}: ${x.description}`
      }));

      const prompt = `Generate 5 concise brainstorming ideas for board ${this.boardCode}. Return plain lines in format: Title | Category | short description | tag1,tag2`; 
      const response = await this.aiService.chat(prompt, history);
      const lines = String(response?.reply || '')
        .split('\n')
        .map(x => x.trim())
        .filter(x => !!x)
        .slice(0, 5);

      if (lines.length === 0) {
        this.toastr.showError('AI returned no ideas.');
        return;
      }

      const first = lines[0].split('|').map(x => x.trim());
      this.ideaModel.title = first[0] || 'AI Suggested Idea';
      this.ideaModel.category = first[1] || 'AI';
      this.ideaModel.description = first[2] || lines[0];
      this.tagsInput = first[3] || 'ai, brainstorm';
      this.toastr.showSuccess(`AI suggested ${lines.length} ideas. First one loaded.`);
    } catch {
      this.toastr.showError('AI suggestion failed.');
    }
  }

  async exportBoard(): Promise<void> {
    try {
      const blob = await this.brainstormService.exportBoard(this.boardCode);
      const fileName = `brainstorm-${this.boardCode}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      this.toastr.showSuccess('Board exported successfully.');
    } catch {
      this.toastr.showError('Export failed.');
    }
  }

  onBoardChanged(): void {
    this.boardCode = (this.boardCode || 'default_board').trim().toLowerCase();
    if (!this.boardCode) {
      this.boardCode = 'default_board';
    }

    this.reconnectRealtime();
    this.loadIdeas();
  }

  private getDefaultIdeaModel(): BrainstormIdeaPayload {
    return {
      title: '',
      description: '',
      noteColor: '#fef08a',
      category: 'General',
      tags: [],
      kanbanStatus: 'backlog',
      convertToTask: false
    };
  }

  private hasIdeaChanges(currentPayload: BrainstormIdeaPayload): boolean {
    if (!this.originalIdeaSnapshot) {
      return true;
    }

    const oldValue = this.normalizePayloadForCompare(this.originalIdeaSnapshot);
    const newValue = this.normalizePayloadForCompare(currentPayload);
    return JSON.stringify(oldValue) !== JSON.stringify(newValue);
  }

  private normalizePayloadForCompare(payload: BrainstormIdeaPayload): Record<string, unknown> {
    const tags = Array.isArray(payload.tags)
      ? payload.tags.map(x => String(x).trim().toLowerCase()).filter(x => !!x).sort()
      : [];

    return {
      boardCode: String(payload.boardCode || this.boardCode || '').trim().toLowerCase(),
      title: String(payload.title || '').trim(),
      description: String(payload.description || '').trim(),
      noteColor: String(payload.noteColor || '#fef08a').trim().toLowerCase(),
      category: String(payload.category || '').trim(),
      tags,
      kanbanStatus: String(payload.kanbanStatus || 'backlog').trim().toLowerCase(),
      sortOrder: Number(payload.sortOrder ?? 0),
      convertToTask: Boolean(payload.convertToTask)
    };
  }

  private connectRealtime(): void {
    const token = localStorage.getItem(this.envService.jwtTokenKey) || '';
    if (!token) {
      return;
    }

    const apiBase = this.envService.siteUrl;
    const wsBase = apiBase.startsWith('https://')
      ? apiBase.replace('https://', 'wss://')
      : apiBase.replace('http://', 'ws://');

    const wsUrl = `${wsBase}/ws/brainstorm?token=${encodeURIComponent(token)}&boardId=${encodeURIComponent(this.boardCode)}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === 'brainstorm_sync') {
            this.refreshBoardData();
          }
        } catch {
          // Ignore non-json payloads.
        }
      };
    } catch {
      this.ws = null;
    }
    this.cdr.detectChanges();
  }

  private reconnectRealtime(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.connectRealtime();
  }

  private broadcastRealtime(eventType: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    this.ws.send(JSON.stringify({ type: eventType, boardCode: this.boardCode, at: new Date().toISOString() }));
  }
  private async refreshBoardData(): Promise<void> {
    await this.loadIdeas();
    await this.loadNotifications();
  }
}
