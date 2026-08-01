import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { KnowledgeHubService } from '../../services/KnowledgeHub.service';

interface PublicArticle {
  id: string;
  title: string;
  category: string;
  contentHtml: string;
  excerpt: string;
  updatedAt: string;
}

@Component({
  selector: 'app-public-article-view',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="min-h-screen bg-linear-to-br from-slate-50 via-white to-cyan-50 px-4 py-8">
      <div class="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div *ngIf="isLoading" class="py-10 text-center text-sm text-slate-500">Loading article...</div>

        <div *ngIf="!isLoading && !article" class="py-10 text-center text-sm text-rose-600">Article not found or unavailable.</div>

        <ng-container *ngIf="!isLoading && article">
          <div class="mb-5 border-b border-slate-200 pb-4">
            <div class="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              {{ article.category || 'General' }}
            </div>
            <h1 class="mt-3 text-2xl font-bold text-slate-900">{{ article.title }}</h1>
            <p class="mt-2 text-sm text-slate-500">Updated: {{ article.updatedAt | date:'dd-MMM-yyyy hh:mm a' }}</p>
          </div>

          <div class="article-preview rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700" [innerHTML]="article.contentHtml"></div>
        </ng-container>
      </div>
    </div>
  `,
  styles: [
    `
      .article-preview a,
      .article-preview a:visited {
        color: rgb(37 99 235);
        text-decoration: underline;
      }

      .article-preview a:hover {
        color: rgb(29 78 216);
      }
    `
  ]
})
export class PublicArticleViewComponent implements OnInit {
  article: PublicArticle | null = null;
  isLoading = true;
  private fileLabelByUrl = new Map<string, string>();

  constructor(
    private route: ActivatedRoute,
    private knowledgeHubService: KnowledgeHubService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    const articleId = this.route.snapshot.paramMap.get('id');
    if (!articleId) {
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    try {
      const item = await this.knowledgeHubService.getPublicArticle(articleId);
      if (!item) {
        this.article = null;
        return;
      }

      this.article = {
        id: String(item.recordId ?? ''),
        title: String(item.title ?? 'Untitled Article'),
        category: String(item.category ?? 'General'),
        contentHtml: String(item.contentHtml ?? ''),
        excerpt: String(item.excerpt ?? ''),
        updatedAt: String(item.updatedDate ?? item.createdDate ?? new Date().toISOString())
      };

      try {
        const files = await this.knowledgeHubService.getFilesForArticle(`knowledge_article_${this.article.id}`, this.article.id);
        this.registerFileLabels(files);
      } catch {
        // Do not block article view if file metadata fetch fails.
      }

      this.article.contentHtml = this.normalizeLinksInHtml(this.article.contentHtml);
    } catch {
      this.article = null;
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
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

      const text = (anchor.textContent || '').trim();
      if (!text || text === href || text === this.normalizeUrlForKey(href)) {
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

        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.textContent = this.getFriendlyLinkText(url);
        fragment.appendChild(anchor);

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

  private registerFileLabels(files: any[]): void {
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
}