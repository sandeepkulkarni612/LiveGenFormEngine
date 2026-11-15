import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { FormCSSService } from '../../services/FormCSS.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { WorkflowApproval } from './workflow-approvals.models';

@Component({
  selector: 'app-workflow-review-requests',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [DatePipe],
  template: `
    <main class="mx-auto w-full space-y-4 p-4">
      <!-- <header>
        <h1 class="text-2xl font-semibold text-slate-800">My review requests</h1>
        <p class="mt-1 text-sm text-slate-600">Review submissions assigned to you, then approve or reject each request.</p>
      </header> -->

      <p *ngIf="errorMessage" class="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>
      <p *ngIf="successMessage" class="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{{ successMessage }}</p>

      <section class="rounded-lg border bg-white p-5 shadow-sm">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h2 class="text-lg font-semibold text-slate-800">Requests waiting for you</h2>
            <p class="mt-1 text-sm text-slate-500">Open a submission to review its details before deciding.</p>
          </div>
          <div class="flex items-center gap-3">
            <span class="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800"
                  aria-live="polite">
              Waiting: {{ isLoadingApprovals ? '...' : approvals.length }}
            </span>
            <button type="button" class="rounded border px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                    [disabled]="isLoadingApprovals" (click)="loadApprovals()">
              {{ isLoadingApprovals ? 'Loading...' : 'Refresh' }}
            </button>
          </div>
        </div>
        <p *ngIf="isLoadingApprovals" class="rounded bg-slate-50 p-4 text-sm text-slate-500">Loading review requests...</p>
        <p *ngIf="!isLoadingApprovals && !errorMessage && approvals.length === 0" class="rounded bg-slate-50 p-4 text-sm text-slate-500">You have no requests to review right now.</p>
        <label class="mb-4 block" *ngIf="approvals.length > 0">
          <span class="sr-only">Search review requests</span>
          <input [(ngModel)]="searchQuery" name="reviewRequestSearch" type="search"
                 placeholder="Search by temporary number, record ID, form, or submitter..."
                 class="w-full rounded border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100">
        </label>
        <p *ngIf="!isLoadingApprovals && approvals.length > 0 && filteredApprovals.length === 0"
           class="rounded bg-slate-50 p-4 text-sm text-slate-500">No review requests match your search.</p>
        <article *ngFor="let approval of filteredApprovals"
                 class="group mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
          <div class="flex flex-col sm:flex-row">
            <div class="hidden w-2 shrink-0 bg-gradient-to-b from-indigo-500 to-violet-500 sm:block"></div>
            <div class="min-w-0 flex-1 p-4 sm:p-5">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="mb-2 flex flex-wrap items-center gap-2">
                    <h4 class="truncate text-base font-semibold text-slate-900">{{ formName(approval.formCode) }}</h4>
                    <span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold tracking-wide text-amber-900 ring-1 ring-amber-200">
                      Approval #{{ approval.approvalNumber }}
                    </span>
                    <span class="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                      {{ approval.stageName || ('Step ' + (approval.stageNumber + 1)) }}
                    </span>
                    <span class="rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide"
                          [ngClass]="approval.requestType === 'create' ? 'bg-emerald-50 text-emerald-700' : (approval.requestType === 'update' ? 'bg-sky-50 text-sky-700' : (approval.requestType === 'delete' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'))">
                      {{ approval.requestType || 'legacy request' }}
                    </span>
                  </div>
                  <p class="mt-1 text-sm text-slate-600">Submitted by <span class="font-medium text-slate-800">{{ approval.startedBy }}</span></p>
                </div>
                <button type="button" (click)="reviewSubmission(approval)"
                        class="inline-flex shrink-0 items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300">
                  Review request
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <div class="mt-4 grid gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:grid-cols-2 lg:grid-cols-3">
                <p class="min-w-0"><span class="font-semibold text-slate-600">Record ID:</span>
                  <span class="ml-1 break-all font-mono">{{ approval.formRecordId }}</span>
                </p>
                <p><span class="font-semibold text-slate-600">Created:</span>
                  {{ approval.createdDate ? (approval.createdDate | date:'medium') : 'Unknown' }}
                </p>
                <p><span class="font-semibold text-slate-600">Respond by:</span>
                  {{ approval.dueAt ? (approval.dueAt | date:'medium') : 'No deadline' }}
                </p>
              </div>
            </div>
          </div>
        </article>
      </section>
    </main>
  `
})
export class WorkflowReviewRequestsComponent implements OnInit {
  forms: Array<{ formCode: string; name: string }> = [];
  approvals: WorkflowApproval[] = [];
  errorMessage = '';
  successMessage = '';
  isLoadingApprovals = false;
  searchQuery = '';

  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
    private readonly envService: EnvService,
    private readonly formCssService: FormCSSService,
    private readonly router: Router,
    private readonly pageTitleService: PageTitleService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Review requests');
    await Promise.all([this.loadForms(), this.loadApprovals()]);
  }

  async loadForms(): Promise<void> {
    try {
      const forms = await this.formCssService.GetAllFormList();
      this.forms = forms.map((form: any) => ({
        formCode: form.formCode ?? form.FormCode,
        name: form.clientFormName ?? form.ClientFormName ?? form.formCode ?? form.FormCode
      })).filter(form => !!form.formCode);
      this.changeDetector.markForCheck();
    } catch (error) {
      this.showError(error);
    }
  }

  async loadApprovals(): Promise<void> {
    this.errorMessage = '';
    this.isLoadingApprovals = true;
    try {
      const response = await firstValueFrom(this.http.get<any>(
        `${this.envService.siteUrl}/api/FormWorkflow/MyApprovals`,
        { headers: this.authService.getJwtToken() }
      ));
      const approvals = response?.apiData ?? response?.ApiData;
      if (!Array.isArray(approvals)) {
        throw new Error('The review request response was not a list.');
      }
      this.approvals = approvals;
    } catch (error) {
      this.showError(error);
    } finally {
      this.isLoadingApprovals = false;
      this.changeDetector.markForCheck();
    }
  }

  formName(formCode: string): string {
    return this.forms.find(form => form.formCode === formCode)?.name ?? formCode;
  }

  get filteredApprovals(): WorkflowApproval[] {
    const query = this.searchQuery.trim().toLowerCase();
    if (!query) return this.approvals;

    return this.approvals.filter(approval =>
      [
        approval.formRecordId,
        approval.formCode,
        this.formName(approval.formCode),
        approval.approvalNumber,
        approval.startedBy,
        approval.stageName
      ].some(value => String(value ?? '').toLowerCase().includes(query))
    );
  }

  reviewSubmission(approval: WorkflowApproval): void {
    void this.router.navigate(['/dashboard/forms', approval.formCode], {
      queryParams: { approvalWorkflowRecordId: approval.workflowRecordId }
    });
  }

  private showError(error: any): void {
    this.errorMessage = error?.error?.message ?? error?.error ?? error?.message ?? 'The request could not be completed.';
    this.changeDetector.markForCheck();
  }
}
