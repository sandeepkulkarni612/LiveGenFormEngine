import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';
import { StickyNotesFileUploadComponent } from '../sticky-notes/sticky-notes-file-upload.component';
import { StickyNotesFileListPopupComponent } from '../sticky-notes/sticky-notes-file-list-popup.component';
import { KnowledgeHubArticlePayload, KnowledgeHubService } from '../../services/KnowledgeHub.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  contentHtml: string;
  excerpt: string;
  updatedAt: string;
  hasFiles?: boolean;
}

interface ArticleFileItem {
  fileName?: string;
  downloadLink?: string;
}

interface ArticleTableFileRow {
  fileName: string;
  fileType: string;
  size: string;
  createdDate: string | Date | null;
  uploadedBy: string;
  isPending: boolean;
  source: any;
}

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onresult: ((event: any) => void) | null;
  start: () => void;
  stop: () => void;
};

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

@Component({
  selector: 'app-rich-text-articles',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    StickyNotesFileUploadComponent,
    StickyNotesFileListPopupComponent
  ],
  template: `
    <div *ngIf="isSharedViewMode && sharedArticleView; else articleManagerView" class="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div class="mb-5 border-b border-slate-200 pb-4">
        <div class="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          {{ sharedArticleView.category || 'General' }}
        </div>
        <h1 class="mt-3 text-2xl font-bold text-slate-900">{{ sharedArticleView.title }}</h1>
        <p class="mt-2 text-sm text-slate-500">Updated: {{ sharedArticleView.updatedAt | date:'dd-MMM-yyyy hh:mm a' }}</p>
      </div>

      <div class="article-preview rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700" [innerHTML]="sharedArticleView.contentHtml"></div>

    </div>

    <ng-template #articleManagerView>
      <div class="h-[calc(90vh-25px)] overflow-auto rounded-xl border border-slate-200 bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 shadow">
        <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <section class="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-4 flex items-start justify-between gap-3">
              <div>
                <h1 class="text-xl font-bold text-slate-900">Knowledge Studio</h1>
                <p class="text-sm text-slate-500">Create, edit, share, and attach files to internal knowledge articles.</p>
              </div>
              <button
                type="button"
                (click)="startNewArticle()"
                class="rounded-lg bg-slate-800 px-3 py-1 text-md font-medium text-white transition hover:bg-slate-700">
                New
              </button>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="text-xs font-medium text-slate-600">Title</label>
                <input
                  [(ngModel)]="articleTitle"
                  type="text"
                  maxlength="150"
                  placeholder="Article title"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1 text-md focus:border-blue-400 focus:outline-none" />
              </div>

              <div>
                <label class="text-xs font-medium text-slate-600">Category</label>
                <div class="mt-1 flex gap-2">
                  <select
                    [(ngModel)]="articleCategory"
                    class="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1 text-md focus:border-blue-400 focus:outline-none">
                    <option *ngFor="let category of articleCategoryOptions" [ngValue]="category">{{ category }}</option>
                  </select>
                  <input
                    [(ngModel)]="newCategoryName"
                    type="text"
                    maxlength="60"
                    placeholder="Add category"
                    class="w-32 rounded-lg border border-slate-300 px-3 py-1 text-md focus:border-blue-400 focus:outline-none" />
                </div>
              </div>
            </div>

            <div class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('bold')" class="toolbar-btn"><mat-icon>format_bold</mat-icon></button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('italic')" class="toolbar-btn"><mat-icon>format_italic</mat-icon></button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('underline')" class="toolbar-btn"><mat-icon>format_underlined</mat-icon></button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('insertUnorderedList')" class="toolbar-btn"><mat-icon>format_list_bulleted</mat-icon></button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('insertOrderedList')" class="toolbar-btn"><mat-icon>format_list_numbered</mat-icon></button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="applyFormat('formatBlock', 'h3')" class="toolbar-btn"><mat-icon>title</mat-icon></button>

                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="openTextColorPicker()" class="toolbar-btn" title="Text color">
                  <mat-icon>format_color_text</mat-icon>
                </button>
                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="openHighlightColorPicker()" class="toolbar-btn" title="Highlight color">
                  <mat-icon>format_color_fill</mat-icon>
                </button>

                <input
                  #textColorPicker
                  type="color"
                  [value]="textColor"
                  (input)="applyTextColor($event)"
                  class="sr-only" />
                <input
                  #highlightColorPicker
                  type="color"
                  [value]="highlightColor"
                  (input)="applyHighlightColor($event)"
                  class="sr-only" />

                <button type="button" (mousedown)="onToolbarMouseDown($event)" (click)="clearFormatting()" class="toolbar-btn"><mat-icon>format_clear</mat-icon></button>

                <button
                  type="button"
                  (mousedown)="onToolbarMouseDown($event)"
                  (click)="toggleVoiceInput()"
                  class="toolbar-btn"
                  [class.toolbar-btn-active]="isVoiceListening"
                  [disabled]="!isVoiceInputSupported"
                  [title]="isVoiceInputSupported ? (isVoiceListening ? 'Stop voice input' : 'Start voice input') : 'Voice input not supported in this browser'">
                  <mat-icon>{{ isVoiceListening ? 'mic_off' : 'mic' }}</mat-icon>
                </button>
              </div>
            </div>

            <div
              #articleEditor
              contenteditable="true"
              (input)="onEditorInput()"
              (keyup)="saveSelection()"
              (mouseup)="saveSelection()"
              (focus)="saveSelection()"
              (paste)="onEditorPaste($event)"
              class="mt-3 min-h-56 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 focus:outline-none"
              data-placeholder="Write article content..."></div>

            <div class="mt-2 text-xs" [class.text-emerald-600]="isVoiceListening" [class.text-slate-500]="!isVoiceListening">
              <span *ngIf="isVoiceInputSupported && isVoiceListening">Listening... speak to insert text.</span>
              <span *ngIf="isVoiceInputSupported && !isVoiceListening">Voice input ready.</span>
              <span *ngIf="!isVoiceInputSupported">Voice input is not supported in this browser.</span>
            </div>

            <div *ngIf="voiceInterimText" class="mt-1 text-xs text-slate-500">{{ voiceInterimText }}</div>

            <div class="mt-2 text-xs text-slate-500">{{ articlePlainTextLength }} characters</div>

            <div class="mt-3">
              <app-sticky-notes-file-upload
                [files]="uploadedFiles"
                [showSelectedFiles]="false"
                (filesChange)="onUploadFilesSelected($event)">
              </app-sticky-notes-file-upload>
            </div>

            <div *ngIf="selectedArticleId || uploadedFiles.length > 0" class="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div class="border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
                Uploaded Files ({{ articleFilesTableRows.length }})
              </div>

              <div *ngIf="articleFilesTableRows.length === 0" class="px-3 py-3 text-xs text-slate-500">
                No uploaded documents found for this article.
              </div>

              <div *ngIf="articleFilesTableRows.length > 0" class="overflow-x-auto">
                <table class="w-full text-sm border-collapse">
                  <thead class="bg-slate-100 text-slate-700">
                    <tr>
                      <th class="border border-slate-200 px-3 py-2 text-left">File Name</th>
                      <th class="border border-slate-200 px-3 py-2 text-left">Type</th>
                      <th class="border border-slate-200 px-3 py-2 text-left">Size</th>
                      <th class="border border-slate-200 px-3 py-2 text-left">Uploaded On</th>
                      <th class="border border-slate-200 px-3 py-2 text-left">Uploaded By</th>
                      <th class="border border-slate-200 px-3 py-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let file of articleFilesTableRows" class="border border-slate-200">
                      <td class="border border-slate-200 px-3 py-2">{{ file.fileName }}</td>
                      <td class="border border-slate-200 px-3 py-2">{{ file.fileType || 'N/A' }}</td>
                      <td class="border border-slate-200 px-3 py-2">{{ file.size || 'N/A' }}</td>
                      <td class="border border-slate-200 px-3 py-2">{{ file.createdDate | date:'dd/MM/yyyy' }}</td>
                      <td class="border border-slate-200 px-3 py-2">{{ file.uploadedBy || 'N/A' }}</td>
                      <td class="border border-slate-200 px-3 py-2">
                        <div class="flex items-center gap-3 text-base">
                          <button type="button" class="text-green-600 hover:text-green-700 disabled:opacity-40" title="View" [disabled]="file.isPending" (click)="downloadFile(file.source)">
                            <mat-icon>visibility</mat-icon>
                          </button>
                          <button type="button" class="text-blue-600 hover:text-blue-700 disabled:opacity-40" title="Copy link" [disabled]="file.isPending" (click)="copyFileLink(file.source)">
                            <mat-icon>link</mat-icon>
                          </button>
                          <button type="button" class="text-blue-600 hover:text-blue-700 disabled:opacity-40" title="Download" [disabled]="file.isPending" (click)="downloadFile(file.source)">
                            <mat-icon>download</mat-icon>
                          </button>
                          <button type="button" class="text-red-500 hover:text-red-600" [title]="file.isPending ? 'Remove pending file' : 'Delete'" (click)="file.isPending ? removePendingUploadedFile(file.source) : deleteFileFromArticle(file.source)">
                            <mat-icon>delete</mat-icon>
                          </button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="mt-4 flex gap-2">
              <button
                type="button"
                (click)="saveArticle()"
                [disabled]="isSaving"
                class="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-600 px-3 py-1 text-md font-medium text-white transition hover:bg-cyan-500 disabled:opacity-60">
                <mat-icon>edit</mat-icon>
                {{ selectedArticleId ? 'Update Article' : 'Save Article' }}
              </button>
              <button
                type="button"
                (click)="startNewArticle()"
                class="rounded-lg border border-slate-300 px-3 py-1 text-md text-slate-700 transition hover:bg-slate-50">
                Clear
              </button>
            </div>
          </section>

          <section class="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 class="text-lg font-semibold text-slate-900">Saved Articles</h2>
                <p class="text-sm text-slate-500">Share using generated article links.</p>
              </div>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  [disabled]="isLoadingArticles"
                  (click)="loadArticles(true)"
                  class="text-md px-3 py-1 rounded bg-cyan-600 text-white hover:bg-cyan-500 transition">
                  {{ isLoadingArticles ? 'Refreshing...' : 'Refresh' }}
                </button>
                <select
                  [(ngModel)]="articleCategoryFilter"
                  class="rounded-lg border border-slate-300 px-3 py-1 text-md focus:border-blue-400 focus:outline-none">
                  <option value="ALL">All categories</option>
                  <option *ngFor="let category of articleCategoryOptions" [value]="category">{{ category }}</option>
                </select>
                <input
                  [(ngModel)]="articleSearch"
                  type="text"
                  placeholder="Search articles..."
                  class="w-44 rounded-lg border border-slate-300 px-3 py-1 text-md focus:border-blue-400 focus:outline-none" />
              </div>
            </div>

            <div class="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
              <article *ngFor="let article of filteredArticles" class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="inline-flex rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      {{ article.category || 'General' }}
                    </div>
                    <h3 class="mt-2 text-base font-semibold text-slate-900">{{ article.title }}</h3>
                    <!-- <p class="mt-2 text-sm text-slate-600">{{ article.excerpt }}</p> -->
                  </div>

                  <div class="flex shrink-0 items-center gap-2">
                    <button type="button" (click)="shareArticle(article)" class="article-action article-share" title="Copy share link" >
                      <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">share</mat-icon>
                    </button>
                    <button *ngIf="article.hasFiles" type="button" (click)="showFilesForArticle(article)" class="article-action article-files" title="View files">
                      <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">attach_file</mat-icon>
                    </button>
                    <button type="button" (click)="editArticle(article)" class="article-action article-edit" title="Edit">
                      <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">edit</mat-icon>
                    </button>
                    <button type="button" (click)="requestDeleteArticle(article)" class="article-action article-delete" title="Delete">
                      <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">delete</mat-icon>
                    </button>
                  </div>
                </div>

                <div class="article-preview mt-3 rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-700" [innerHTML]="article.contentHtml"></div>
                <div class="mt-3 text-xs text-slate-500">Updated: {{ article.updatedAt | date:'dd-MMM-yyyy hh:mm a' }}</div>
              </article>

              <div *ngIf="filteredArticles.length === 0" class="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                No articles yet.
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
          [delete]="deleteFileFromArticle.bind(this)">
        </app-sticky-notes-file-list-popup>

        <div *ngIf="showDeletePopup" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4" (click)="closeDeletePopup()">
          <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" (click)="$event.stopPropagation()">
            <h3 class="text-lg font-semibold text-slate-900">Delete Article</h3>
            <p class="mt-2 text-sm text-slate-600">Delete <span class="font-semibold">{{ pendingDeleteArticle?.title || 'this article' }}</span> ?</p>
            <div class="mt-5 flex justify-end gap-2">
              <button type="button" (click)="closeDeletePopup()" class="rounded-lg border border-slate-300 px-3 py-1 text-md text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" (click)="deleteArticle()" class="rounded-lg bg-rose-600 px-3 py-1 text-md font-medium text-white hover:bg-rose-500">Delete</button>
            </div>
          </div>
        </div>
      </div>
    </ng-template>
  `,
  styles: [
    `
      .toolbar-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 0.75rem;
        border: 1px solid rgb(203 213 225);
        background: white;
        color: rgb(51 65 85);
      }

      .toolbar-btn:hover {
        background: rgb(248 250 252);
      }

      .toolbar-btn-active {
        background: rgb(14 116 144);
        border-color: rgb(14 116 144);
        color: white;
      }

      .toolbar-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      [contenteditable][data-placeholder]:empty::before {
        content: attr(data-placeholder);
        color: rgb(148 163 184);
      }

      .article-action {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border-radius: 9999px;
        transition: background-color 120ms ease, color 120ms ease;
      }

      .article-share {
        background: rgb(37 99 235);
        color: white;
      }

      .article-share:hover {
        background: rgb(59 130 246);
      }

      .article-files {
        background: rgb(226 232 240);
        color: rgb(51 65 85);
      }

      .article-files:hover {
        background: rgb(203 213 225);
      }

      .article-edit {
        background: rgb(8 145 178);
        color: white;
      }

      .article-edit:hover {
        background: rgb(6 182 212);
      }

      .article-delete {
        background: rgb(225 29 72);
        color: white;
      }

      .article-delete:hover {
        background: rgb(244 63 94);
      }

      .article-preview a,
      .article-preview a:visited,
      [contenteditable='true'] a,
      [contenteditable='true'] a:visited {
        color: rgb(37 99 235);
        text-decoration: underline;
      }

      .article-preview a:hover,
      [contenteditable='true'] a:hover {
        color: rgb(29 78 216);
      }
    `
  ]
})
export class KnowledgeHubComponent implements OnInit, OnDestroy {
  @ViewChild('articleEditor') articleEditor?: ElementRef<HTMLDivElement>;
  @ViewChild('textColorPicker') textColorPicker?: ElementRef<HTMLInputElement>;
  @ViewChild('highlightColorPicker') highlightColorPicker?: ElementRef<HTMLInputElement>;

  articleCategoryOptions: string[] = ['General'];

  articles: KnowledgeArticle[] = [];
  selectedArticleId: string | null = null;
  articleTitle = '';
  articleCategory = 'General';
  newCategoryName = '';
  articleCategoryFilter = 'ALL';
  articleContentHtml = '';
  articleSearch = '';
  articlePlainTextLength = 0;
  isSaving = false;
  isLoadingArticles = false;
  showDeletePopup = false;
  pendingDeleteArticle: KnowledgeArticle | null = null;

  uploadedFiles: File[] = [];
  currentArticleFiles: any[] = [];
  showFileListPopup = false;
  popupFiles: any[] = [];
  sharedArticleView: KnowledgeArticle | null = null;
  isSharedViewMode = false;
  isInlineFileUploadInProgress = false;
  textColor = '#1e293b';
  highlightColor = '#fff59d';
  isVoiceInputSupported = false;
  isVoiceListening = false;
  voiceInterimText = '';
  private savedSelection: Range | null = null;
  private speechRecognition: BrowserSpeechRecognition | null = null;
  private fileLabelByUrl = new Map<string, string>();
  popupCloseFn = () => {
    this.showFileListPopup = false;
  };

  constructor(
    private route: ActivatedRoute,
    private pageTitleService: PageTitleService,
    private toastr: ToastrNotificationService,
    private knowledgeHubService: KnowledgeHubService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initializeVoiceInput();
    this.pageTitleService.setTitle('Knowledge Studio');
    this.loadArticles().then(() => {
      const sharedId = this.route.snapshot.queryParamMap.get('articleId');
      const viewMode = this.route.snapshot.queryParamMap.get('mode') === 'view';

      if (sharedId && viewMode) {
        this.openSharedArticleView(sharedId);
      } else if (sharedId) {
        const target = this.articles.find((item) => item.id === sharedId);
        if (target) {
          this.editArticle(target);
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.stopVoiceInput();
    this.detachVoiceRecognitionHandlers();
  }

  get filteredArticles(): KnowledgeArticle[] {
    const query = this.articleSearch.trim().toLowerCase();
    return this.articles.filter((article) => {
      const haystack = `${article.title} ${article.category} ${article.excerpt}`.toLowerCase();
      const matchesQuery = !query || haystack.includes(query);
      const matchesCategory = this.articleCategoryFilter === 'ALL' || article.category === this.articleCategoryFilter;
      return matchesQuery && matchesCategory;
    });
  }

  get articleFilesTableRows(): ArticleTableFileRow[] {
    const savedRows: ArticleTableFileRow[] = this.currentArticleFiles.map((file: any) => ({
      fileName: String(file?.fileName ?? file?.name ?? 'Attachment'),
      fileType: String(file?.fileType ?? 'N/A'),
      size: String(file?.size ?? 'N/A'),
      createdDate: file?.createdDate ?? null,
      uploadedBy: String(file?.uploadedBy ?? 'N/A'),
      isPending: false,
      source: file
    }));

    const pendingRows: ArticleTableFileRow[] = this.uploadedFiles.map((file: File) => ({
      fileName: file.name,
      fileType: file.type || 'N/A',
      size: `${(file.size / 1024).toFixed(2)} KB`,
      createdDate: new Date(),
      uploadedBy: 'Pending upload',
      isPending: true,
      source: file
    }));

    return [...pendingRows, ...savedRows];
  }

  async loadArticles(showToast = false): Promise<void> {
    this.isLoadingArticles = true;
    try {
      const list = await this.knowledgeHubService.listArticles();
      this.articles = (list ?? []).map((item: any) => ({
        id: String(item.recordId ?? ''),
        title: String(item.title ?? 'Untitled Article'),
        category: String(item.category ?? 'General'),
        contentHtml: this.normalizeLinksInHtml(String(item.contentHtml ?? '')),
        excerpt: String(item.excerpt ?? ''),
        updatedAt: String(item.updatedDate ?? item.createdDate ?? new Date().toISOString()),
        hasFiles: false
      }));

      await Promise.all(
        this.articles.map(async (article) => {
          try {
            const files = await this.knowledgeHubService.getFilesForArticle(`knowledge_article_${article.id}`, article.id);
            article.hasFiles = Array.isArray(files) && files.length > 0;
          } catch {
            article.hasFiles = false;
          }
        })
      );

      this.syncCategoryOptions();

      if (showToast) {
        this.toastr.showSuccess('Articles refreshed successfully.');
      }
    } catch {
      this.toastr.showError('Failed to load articles.');
    } finally {
      this.isLoadingArticles = false;
      this.cdr.detectChanges();
    }
  }

  async onUploadFilesSelected(files: File[]): Promise<void> {
    this.uploadedFiles = Array.isArray(files) ? files : [];

    if (!this.selectedArticleId || this.uploadedFiles.length === 0) {
      return;
    }

    if (this.isInlineFileUploadInProgress) {
      return;
    }

    this.isInlineFileUploadInProgress = true;
    try {
      await this.knowledgeHubService.uploadFilesForArticle(this.selectedArticleId, this.uploadedFiles);
      this.uploadedFiles = [];
      await this.loadCurrentArticleFiles(this.selectedArticleId);
      await this.loadArticles();
      this.toastr.showSuccess('File uploaded. You can now copy link and paste in the article.');
    } catch {
      this.toastr.showError('Failed to upload selected file(s).');
    } finally {
      this.isInlineFileUploadInProgress = false;
    }
  }

  startNewArticle(): void {
    this.stopVoiceInput();
    this.isSharedViewMode = false;
    this.sharedArticleView = null;
    this.selectedArticleId = null;
    this.articleTitle = '';
    this.articleCategory = 'General';
    this.newCategoryName = '';
    this.articleContentHtml = '';
    this.articlePlainTextLength = 0;
    this.uploadedFiles = [];
    this.currentArticleFiles = [];

    if (this.articleEditor?.nativeElement) {
      this.articleEditor.nativeElement.innerHTML = '';
    }
  }

  addCategoryOption(): void {
    const newCategory = this.newCategoryName.trim();
    if (!newCategory) {
      return;
    }

    const existingCategory = this.articleCategoryOptions.find(
      (item) => item.toLowerCase() === newCategory.toLowerCase()
    );

    this.articleCategory = existingCategory ?? newCategory;

    if (!existingCategory) {
      this.articleCategoryOptions = [...this.articleCategoryOptions, newCategory].sort((a, b) => a.localeCompare(b));
    }

    this.newCategoryName = '';
  }

  applyFormat(command: string, value?: string): void {
    this.restoreSelection();
    const commandValue = command === 'formatBlock' && value ? value.toUpperCase() : value;
    document.execCommand(command, false, commandValue);
    this.onEditorInput();
    this.saveSelection();
  }

  onToolbarMouseDown(event: MouseEvent): void {
    event.preventDefault();
    this.restoreSelection();
  }

  saveSelection(): void {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !this.articleEditor?.nativeElement) {
      return;
    }

    const range = selection.getRangeAt(0);
    if (this.articleEditor.nativeElement.contains(range.commonAncestorContainer)) {
      this.savedSelection = range.cloneRange();
    }
  }

  restoreSelection(): void {
    this.articleEditor?.nativeElement.focus();

    if (!this.savedSelection) {
      return;
    }

    const selection = window.getSelection();
    if (!selection) {
      return;
    }

    selection.removeAllRanges();
    selection.addRange(this.savedSelection);
  }

  openTextColorPicker(): void {
    this.textColorPicker?.nativeElement.click();
  }

  openHighlightColorPicker(): void {
    this.highlightColorPicker?.nativeElement.click();
  }

  applyTextColor(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.textColor = input.value || this.textColor;
    this.restoreSelection();
    document.execCommand('foreColor', false, this.textColor);
    this.onEditorInput();
    this.saveSelection();
  }

  applyHighlightColor(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.highlightColor = input.value || this.highlightColor;
    this.restoreSelection();
    document.execCommand('hiliteColor', false, this.highlightColor);
    this.onEditorInput();
    this.saveSelection();
  }

  clearFormatting(): void {
    this.restoreSelection();
    document.execCommand('removeFormat', false);
    this.onEditorInput();
    this.saveSelection();
  }

  toggleVoiceInput(): void {
    if (!this.isVoiceInputSupported || !this.speechRecognition) {
      this.toastr.showWarning('Voice input is not supported in this browser.');
      return;
    }

    if (this.isVoiceListening) {
      this.stopVoiceInput();
      return;
    }

    this.startVoiceInput();
  }

  onEditorInput(): void {
    const html = this.articleEditor?.nativeElement.innerHTML ?? '';
    this.articleContentHtml = html;
    this.articlePlainTextLength = this.extractPlainText(html).length;
  }

  onEditorPaste(event: ClipboardEvent): void {
    const pastedText = event.clipboardData?.getData('text/plain')?.trim() ?? '';
    if (!this.isSingleUrl(pastedText)) {
      return;
    }

    event.preventDefault();
    const anchorHtml = this.buildAnchorHtml(pastedText, this.getFriendlyLinkText(pastedText));
    document.execCommand('insertHTML', false, anchorHtml);
    this.onEditorInput();
  }

  async saveArticle(): Promise<void> {
    // Allow users to type a new category and save directly without clicking an add button.
    this.addCategoryOption();
    const title = this.articleTitle.trim();
    const category = this.articleCategory.trim() || 'General';
    const html = this.normalizeLinksInHtml((this.articleEditor?.nativeElement.innerHTML ?? this.articleContentHtml).trim());
    const plainText = this.extractPlainText(html);

    if (!title) {
      this.toastr.showWarning('Please enter article title.');
      return;
    }

    if (!plainText) {
      this.toastr.showWarning('Please write article content.');
      return;
    }

    this.isSaving = true;

    const payload: KnowledgeHubArticlePayload = {
      title,
      category,
      contentHtml: html,
      excerpt: plainText.slice(0, 180)
    };

    try {
      let recordId = this.selectedArticleId;

      if (this.selectedArticleId) {
        await this.knowledgeHubService.updateArticle(this.selectedArticleId, payload);
      } else {
        const response = await this.knowledgeHubService.addArticle(payload);
        recordId = String(response?.apiData?.resultGuid ?? response?.resultGuid ?? '');
      }

      if (recordId && this.uploadedFiles.length > 0) {
        await this.knowledgeHubService.uploadFilesForArticle(recordId, this.uploadedFiles);
      }

      this.toastr.showSuccess(this.selectedArticleId ? 'Article updated successfully.' : 'Article saved successfully.');
      if (recordId) {
        this.selectedArticleId = String(recordId);
        await this.loadCurrentArticleFiles(String(recordId));
      }

      this.uploadedFiles = [];
      await this.loadArticles();
      this.startNewArticle();
      this.cdr.detectChanges();
    } catch {
      this.toastr.showError(this.selectedArticleId ? 'Failed to update article.' : 'Failed to save article.');
    } finally {
      this.isSaving = false;
    }
  }

  async editArticle(article: KnowledgeArticle): Promise<void> {
    this.isSharedViewMode = false;
    this.sharedArticleView = null;
    this.selectedArticleId = article.id;
    this.articleTitle = article.title;
    this.articleCategory = this.ensureCategoryOption(article.category || 'General');
    this.articleContentHtml = this.normalizeLinksInHtml(article.contentHtml);
    this.articlePlainTextLength = this.extractPlainText(this.articleContentHtml).length;
    this.uploadedFiles = [];

    if (this.articleEditor?.nativeElement) {
      this.articleEditor.nativeElement.innerHTML = this.articleContentHtml;
    }

    await this.loadCurrentArticleFiles(article.id);
    this.cdr.detectChanges();
  }

  async shareArticle(article: KnowledgeArticle): Promise<void> {
    const url = `${window.location.origin}/article-view/${encodeURIComponent(article.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      this.toastr.showSuccess('Share link copied.');
    } catch {
      this.toastr.showError('Failed to copy share link.');
    }
  }

  requestDeleteArticle(article: KnowledgeArticle): void {
    this.pendingDeleteArticle = article;
    this.showDeletePopup = true;
  }

  closeDeletePopup(): void {
    this.showDeletePopup = false;
    this.pendingDeleteArticle = null;
  }

  async deleteArticle(): Promise<void> {
    if (!this.pendingDeleteArticle) {
      this.closeDeletePopup();
      return;
    }

    try {
      await this.knowledgeHubService.deleteArticle(this.pendingDeleteArticle.id);
      if (this.selectedArticleId === this.pendingDeleteArticle.id) {
        this.startNewArticle();
      }
      this.closeDeletePopup();
      await this.loadArticles();
      this.toastr.showSuccess('Article deleted successfully.');
    } catch {
      this.toastr.showError('Failed to delete article.');
    }
  }

  async showFilesForArticle(article: KnowledgeArticle): Promise<void> {
    try {
      this.popupFiles = await this.knowledgeHubService.getFilesForArticle(`knowledge_article_${article.id}`, article.id);
      this.showFileListPopup = true;
      this.cdr.detectChanges();
    } catch {
      this.toastr.showError('Failed to load article files.');
    }
  }

  async loadCurrentArticleFiles(recordId: string): Promise<void> {
    try {
      this.currentArticleFiles = await this.knowledgeHubService.getFilesForArticle(`knowledge_article_${recordId}`, recordId);
      this.registerFileLabels(this.currentArticleFiles);
      this.setArticleHasFiles(recordId, this.currentArticleFiles.length > 0);
    } catch {
      this.currentArticleFiles = [];
      this.setArticleHasFiles(recordId, false);
    }

    this.cdr.detectChanges();
  }

  downloadFile(file: any): void {
    const link = file?.downloadLink ?? '';
    if (!link) {
      this.toastr.showWarning('Download link not available.');
      return;
    }

    window.open(link, '_blank', 'noopener');
  }

  async copyFileLink(file: any): Promise<void> {
    const link = file?.downloadLink ?? '';
    if (!link) {
      this.toastr.showWarning('Download link not available.');
      return;
    }

    this.registerFileLabels([file]);

    try {
      await navigator.clipboard.writeText(link);
      this.toastr.showSuccess('File link copied successfully.');
    } catch {
      this.toastr.showError('Failed to copy file link.');
    }
  }

  async deleteFileFromArticle(file: any): Promise<void> {
    try {
      await this.knowledgeHubService.deleteFile(String(file.recordId ?? ''));
      this.toastr.showSuccess('File deleted successfully.');

      if (this.selectedArticleId) {
        await this.loadCurrentArticleFiles(this.selectedArticleId);
      }

      if (this.showFileListPopup) {
        this.popupFiles = this.popupFiles.filter((item) => item.recordId !== file.recordId);
      }

      await this.loadArticles();
      this.cdr.detectChanges();
    } catch {
      this.toastr.showError('Failed to delete file.');
    }
  }

  removePendingUploadedFile(file: File): void {
    this.uploadedFiles = this.uploadedFiles.filter((item) => item !== file);
  }

  private async openSharedArticleView(articleId: string): Promise<void> {
    const article = this.articles.find((item) => item.id === articleId);
    if (!article) {
      this.toastr.showError('Shared article not found.');
      return;
    }

    this.isSharedViewMode = true;
    this.sharedArticleView = article;

    try {
      const files = await this.knowledgeHubService.getFilesForArticle(`knowledge_article_${article.id}`, article.id);
      this.registerFileLabels(files);
      this.setArticleHasFiles(article.id, Array.isArray(files) && files.length > 0);

      this.sharedArticleView = {
        ...article,
        contentHtml: this.normalizeLinksInHtml(article.contentHtml)
      };
    } catch {
      // Keep existing hasFiles state if file lookup fails.
    }
  }

  private syncCategoryOptions(): void {
    const categories = new Set<string>(['General']);

    this.articles.forEach((article) => {
      const category = (article.category || '').trim();
      if (category) {
        categories.add(category);
      }
    });

    this.articleCategoryOptions = Array.from(categories).sort((a, b) => a.localeCompare(b));
    this.articleCategory = this.ensureCategoryOption(this.articleCategory || 'General');
  }

  private ensureCategoryOption(category: string): string {
    const normalized = (category || 'General').trim() || 'General';
    const existing = this.articleCategoryOptions.find((item) => item.toLowerCase() === normalized.toLowerCase());
    if (existing) {
      return existing;
    }

    this.articleCategoryOptions = [...this.articleCategoryOptions, normalized].sort((a, b) => a.localeCompare(b));
    return normalized;
  }

  private setArticleHasFiles(recordId: string, hasFiles: boolean): void {
    const target = this.articles.find((item) => item.id === recordId);
    if (target) {
      target.hasFiles = hasFiles;
    }

    if (this.sharedArticleView?.id === recordId) {
      this.sharedArticleView = {
        ...this.sharedArticleView,
        hasFiles
      };
    }
  }

  private extractPlainText(html: string): string {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    return (temp.textContent || temp.innerText || '').trim();
  }

  private isSingleUrl(value: string): boolean {
    return /^https?:\/\/\S+$/i.test(value);
  }

  private buildAnchorHtml(url: string, displayText?: string): string {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = displayText || this.getFriendlyLinkText(url);
    return anchor.outerHTML;
  }

  private normalizeLinksInHtml(html: string): string {
    if (!html) {
      return html;
    }

    const container = document.createElement('div');
    container.innerHTML = html;
    const urlRegex = /https?:\/\/[^\s<>"')\]]+/gi;

    const anchors = Array.from(container.querySelectorAll('a'));
    anchors.forEach((anchor) => {
      const href = (anchor.getAttribute('href') || '').trim();
      if (!href || !/^https?:\/\//i.test(href)) {
        return;
      }

      const normalizedHref = this.normalizeUrlForKey(href);
      const text = (anchor.textContent || '').trim();
      if (!text || text === href || text === normalizedHref) {
        anchor.textContent = this.getFriendlyLinkText(href);
      }

      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    });

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];

    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const parent = node.parentElement;

      if (!parent || parent.closest('a')) {
        continue;
      }

      const value = node.textContent ?? '';
      urlRegex.lastIndex = 0;
      if (urlRegex.test(value)) {
        textNodes.push(node);
      }
    }

    textNodes.forEach((node) => {
      const value = node.textContent ?? '';
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      let match: RegExpExecArray | null;

      urlRegex.lastIndex = 0;
      while ((match = urlRegex.exec(value)) !== null) {
        const start = match.index;
        const rawUrl = match[0];
        const url = rawUrl.replace(/[.,;:!?]+$/, '');
        const trailing = rawUrl.slice(url.length);

        if (start > cursor) {
          fragment.appendChild(document.createTextNode(value.slice(cursor, start)));
        }

        fragment.appendChild(this.createAnchorNode(url));

        if (trailing) {
          fragment.appendChild(document.createTextNode(trailing));
        }

        cursor = start + rawUrl.length;
      }

      if (cursor < value.length) {
        fragment.appendChild(document.createTextNode(value.slice(cursor)));
      }

      node.parentNode?.replaceChild(fragment, node);
    });

    return container.innerHTML;
  }

  private createAnchorNode(url: string): HTMLAnchorElement {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = this.getFriendlyLinkText(url);
    return anchor;
  }

  private getFriendlyLinkText(url: string): string {
    const normalized = this.normalizeUrlForKey(url);
    const mapped = this.fileLabelByUrl.get(normalized);
    if (mapped) {
      return mapped;
    }

    try {
      const parsed = new URL(url, window.location.origin);
      const segment = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
      if (segment && segment.includes('.')) {
        return segment;
      }
    } catch {
      // Fall back to a generic label if URL parsing fails.
    }

    return 'Open Document';
  }

  private registerFileLabels(files: ArticleFileItem[]): void {
    files.forEach((file) => {
      const url = String(file?.downloadLink || '').trim();
      const label = String(file?.fileName || '').trim();
      if (!url || !label) {
        return;
      }

      this.fileLabelByUrl.set(this.normalizeUrlForKey(url), label);
    });
  }

  private normalizeUrlForKey(url: string): string {
    return url.trim().replace(/[.,;:!?]+$/, '').toLowerCase();
  }

  private initializeVoiceInput(): void {
    const speechCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!speechCtor) {
      this.isVoiceInputSupported = false;
      return;
    }

    this.isVoiceInputSupported = true;
    const recognition = new (speechCtor as BrowserSpeechRecognitionCtor)();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = (navigator.language || 'en-US');

    recognition.onstart = () => {
      this.isVoiceListening = true;
      this.voiceInterimText = '';
    };

    recognition.onresult = (event: any) => {
      let finalText = '';
      let interimText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = String(event.results[i][0]?.transcript ?? '');
        if (!transcript) {
          continue;
        }

        if (event.results[i].isFinal) {
          finalText += transcript;
        } else {
          interimText += transcript;
        }
      }

      this.voiceInterimText = interimText.trim();

      const normalizedFinal = finalText.trim();
      if (normalizedFinal) {
        this.insertVoiceText(`${normalizedFinal} `);
      }
    };

    recognition.onerror = (event: { error?: string }) => {
      this.isVoiceListening = false;
      if (event.error && event.error !== 'no-speech' && event.error !== 'aborted') {
        this.toastr.showError(`Voice input error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      this.isVoiceListening = false;
      this.voiceInterimText = '';
    };

    this.speechRecognition = recognition;
  }

  private startVoiceInput(): void {
    if (!this.speechRecognition) {
      return;
    }

    this.restoreSelection();

    try {
      this.speechRecognition.start();
    } catch {
      this.toastr.showWarning('Unable to start voice input. Please try again.');
    }
  }

  private stopVoiceInput(): void {
    if (!this.speechRecognition || !this.isVoiceListening) {
      return;
    }

    this.speechRecognition.stop();
    this.isVoiceListening = false;
    this.voiceInterimText = '';
  }

  private insertVoiceText(value: string): void {
    if (!value || !this.articleEditor?.nativeElement) {
      return;
    }

    this.restoreSelection();

    const inserted = document.execCommand('insertText', false, value);
    if (!inserted) {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        this.articleEditor.nativeElement.innerHTML += value;
      } else {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(value));
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }

    this.onEditorInput();
    this.saveSelection();
  }

  private detachVoiceRecognitionHandlers(): void {
    if (!this.speechRecognition) {
      return;
    }

    this.speechRecognition.onstart = null;
    this.speechRecognition.onresult = null;
    this.speechRecognition.onerror = null;
    this.speechRecognition.onend = null;
  }
}


