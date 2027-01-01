import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { FormCSSService } from '../../services/FormCSS.service';
import { FormGridSettingService } from '../../services/FormGridSetting.service';
import { PageTitleService } from '../../services/PageTitle.service';

interface FormAuditEvent {
  eventId: string;
  formCode: string;
  formRecordId: string;
  action: 'create' | 'update' | 'delete';
  actorEmail: string | null;
  source: string;
  occurredAt: string;
  beforeSnapshot: unknown;
  afterSnapshot: unknown;
}

interface FieldChange {
  name: string;
  before: unknown;
  after: unknown;
}

@Component({
  selector: 'app-audit-trail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="mx-auto w-full space-y-4 p-4">
      <!-- <header>
        <h1 class="text-2xl font-semibold text-slate-800">Audit Trail</h1>
        <p class="mt-1 text-sm text-slate-600">Search form-record changes and inspect the saved before-and-after values.</p>
      </header> -->

      <p *ngIf="errorMessage" class="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>

      <section class="rounded-lg border bg-white p-4 shadow-sm">
        <div class="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <label class="text-sm text-slate-700">Form
            <select [(ngModel)]="selectedFormCode" name="formCode" class="mt-1 w-full rounded border p-2">
              <option value="">All forms</option>
              <option *ngFor="let form of forms" [value]="form.formCode">{{ form.name }}</option>
            </select>
          </label>
          <label class="text-sm text-slate-700">Action
            <select [(ngModel)]="selectedAction" name="action" class="mt-1 w-full rounded border p-2">
              <option value="">All actions</option>
              <option value="create">Created</option>
              <option value="update">Updated</option>
              <option value="delete">Deleted</option>
            </select>
          </label>
          <label class="text-sm text-slate-700">Actor email
            <input [(ngModel)]="actorFilter" name="actor" type="text" maxlength="254"
                   class="mt-1 w-full rounded border p-2" placeholder="Search actor">
          </label>
          <label class="text-sm text-slate-700">Record ID
            <input [(ngModel)]="recordIdFilter" name="recordId" type="text"
                   class="mt-1 w-full rounded border p-2" placeholder="Optional record UUID">
          </label>
          <label class="text-sm text-slate-700">From
            <input [(ngModel)]="fromDate" name="fromDate" type="date" class="mt-1 w-full rounded border p-2">
          </label>
          <label class="text-sm text-slate-700">To
            <input [(ngModel)]="toDate" name="toDate" type="date" class="mt-1 w-full rounded border p-2">
          </label>
        </div>
        <div class="mt-3 flex justify-end gap-2">
          <button type="button" [disabled]="isLoading" (click)="search(1)"
                  class="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {{ isLoading ? 'Searching...' : 'Search' }}
          </button>
          <button type="button" [disabled]="isLoading" (click)="clearFilters()"
                  class="rounded border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Clear Filters
          </button>
          <button type="button" [disabled]="isLoading" (click)="search(page)"
                  class="rounded border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Refresh
          </button>
        </div>
      </section>

      <section class="overflow-hidden rounded-lg border bg-white shadow-sm">
        <p *ngIf="isLoading" class="p-6 text-center text-sm text-slate-500">Loading audit events...</p>
        <p *ngIf="!isLoading && !errorMessage && events.length === 0" class="p-6 text-center text-sm text-slate-500">
          No audit events match these filters.
        </p>
        <div *ngIf="!isLoading && events.length > 0" class="overflow-x-auto">
          <table class="w-full min-w-[850px] text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th class="px-4 py-3">Date and time</th>
                <th class="px-4 py-3">Action</th>
                <th class="px-4 py-3">Form</th>
                <th class="px-4 py-3">Actor</th>
                <th class="px-4 py-3">Source</th>
                <th class="px-4 py-3">Record</th>
                <th class="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr *ngFor="let event of events" [class.bg-blue-50]="selectedEvent?.eventId === event.eventId">
                <td class="whitespace-nowrap px-4 py-3">{{ event.occurredAt | date:'medium' }}</td>
                <td class="px-4 py-3">
                  <span class="rounded-full px-2.5 py-1 text-xs font-semibold capitalize"
                        [ngClass]="event.action === 'delete' ? 'bg-red-100 text-red-800' : (event.action === 'create' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800')">
                    {{ event.action }}
                  </span>
                </td>
                <td class="px-4 py-3">{{ formName(event.formCode) }}</td>
                <td class="px-4 py-3">{{ event.actorEmail || 'Unverified caller' }}</td>
                <td class="px-4 py-3 capitalize">{{ event.source }}</td>
                <td class="max-w-48 truncate px-4 py-3 font-mono text-xs" [title]="event.formRecordId">{{ event.formRecordId }}</td>
                <td class="px-4 py-3">
                  <button type="button" (click)="selectEvent(event)" class="whitespace-nowrap font-medium text-blue-700 hover:underline">
                    View changes
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div *ngIf="!isLoading && totalCount > 0" class="flex items-center justify-between border-t px-4 py-3 text-sm text-slate-600">
          <span>{{ firstVisibleIndex }}–{{ lastVisibleIndex }} of {{ totalCount }}</span>
          <div class="flex items-center gap-2">
            <button type="button" [disabled]="page <= 1" (click)="search(page - 1)"
                    class="rounded border px-3 py-1.5 disabled:opacity-50">Previous</button>
            <span>Page {{ page }} of {{ pageCount }}</span>
            <button type="button" [disabled]="page >= pageCount" (click)="search(page + 1)"
                    class="rounded border px-3 py-1.5 disabled:opacity-50">Next</button>
          </div>
        </div>
      </section>

      <div *ngIf="selectedEvent"
           class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
           (click)="selectedEvent = null">
        <section role="dialog" aria-modal="true" aria-labelledby="audit-change-title"
                 class="max-h-[90vh] w-full max-w-7xl overflow-hidden rounded-lg border bg-white shadow-xl"
                 (click)="$event.stopPropagation()">
          <div class="flex flex-wrap items-start justify-between gap-2 border-b px-5 py-4">
            <div>
              <h2 id="audit-change-title" class="font-semibold text-slate-800">{{ eventTitle(selectedEvent) }}</h2>
              <p class="mt-1 break-all text-xs text-slate-500">Record: {{ selectedEvent.formRecordId }}</p>
            </div>
            <button type="button" (click)="selectedEvent = null"
                    class="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">Close</button>
          </div>
          <div class="max-h-[calc(90vh-5rem)] overflow-y-auto p-5">
            <p *ngIf="fieldLabelError" class="mb-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{{ fieldLabelError }}</p>
            <p *ngIf="fieldChanges.length === 0" class="rounded bg-slate-50 p-4 text-sm text-slate-500">
              Snapshot values are unavailable for this event.
            </p>
            <div *ngIf="fieldChanges.length > 0" class="overflow-x-auto">
              <table class="w-full min-w-[600px] text-left text-sm">
                <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th class="px-3 py-2">Field</th><th class="px-3 py-2">Before</th><th class="px-3 py-2">After</th></tr>
                </thead>
                <tbody class="divide-y">
                  <tr *ngFor="let change of fieldChanges">
                    <th class="px-3 py-2 align-top font-medium text-slate-700">{{ change.name }}</th>
                    <td class="max-w-md whitespace-pre-wrap break-words px-3 py-2 align-top text-slate-600">{{ displayValue(change.before) }}</td>
                    <td class="max-w-md whitespace-pre-wrap break-words px-3 py-2 align-top text-slate-600">{{ displayValue(change.after) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>
  `
})
export class AuditTrailComponent implements OnInit {
  readonly pageSize = 50;
  forms: Array<{ formCode: string; name: string }> = [];
  events: FormAuditEvent[] = [];
  selectedEvent: FormAuditEvent | null = null;
  gridLabels: Record<string, string> = {};
  selectedFormCode = '';
  selectedAction = '';
  actorFilter = '';
  recordIdFilter = '';
  fromDate = '';
  toDate = '';
  page = 1;
  totalCount = 0;
  isLoading = false;
  errorMessage = '';
  fieldLabelError = '';

  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
    private readonly envService: EnvService,
    private readonly formCssService: FormCSSService,
    private readonly formGridSettingService: FormGridSettingService,
    private readonly pageTitleService: PageTitleService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Audit Trail');
    this.setPreviousMonthDateRange();
    await Promise.all([this.loadForms(), this.search(1)]);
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

  async search(page: number): Promise<void> {
    this.errorMessage = '';
    this.isLoading = true;
    this.selectedEvent = null;
    this.page = page;

    try {
      let params = new HttpParams()
        .set('page', this.page)
        .set('pageSize', this.pageSize);
      if (this.selectedFormCode) params = params.set('formCode', this.selectedFormCode);
      if (this.selectedAction) params = params.set('action', this.selectedAction);
      if (this.actorFilter.trim()) params = params.set('actor', this.actorFilter.trim());
      if (this.recordIdFilter.trim()) params = params.set('formRecordId', this.recordIdFilter.trim());
      if (this.fromDate) params = params.set('from', `${this.fromDate}T00:00:00.000Z`);
      if (this.toDate) params = params.set('to', `${this.nextDay(this.toDate)}T00:00:00.000Z`);

      const response = await firstValueFrom(this.http.get<any>(
        `${this.envService.siteUrl}/api/FormAuditTrail`,
        { headers: this.authService.getJwtToken(), params }
      ));
      const data = response?.apiData ?? response?.ApiData;
      if (!Array.isArray(data?.items ?? data?.Items)) {
        throw new Error('The audit trail response was invalid.');
      }
      this.events = data.items ?? data.Items;
      this.totalCount = Number(data.totalCount ?? data.TotalCount ?? 0);
    } catch (error) {
      this.events = [];
      this.totalCount = 0;
      this.showError(error);
    } finally {
      this.isLoading = false;
      this.changeDetector.markForCheck();
    }
  }

  async clearFilters(): Promise<void> {
    this.selectedFormCode = '';
    this.selectedAction = '';
    this.actorFilter = '';
    this.recordIdFilter = '';
    this.setPreviousMonthDateRange();
    await this.search(1);
  }

  async selectEvent(event: FormAuditEvent): Promise<void> {
    this.selectedEvent = event;
    this.gridLabels = {};
    this.fieldLabelError = '';
    try {
      const columns = await this.formGridSettingService.GetFormGridDataSettingsList(event.formCode);
      for (const column of columns) {
        const fieldName = String(column.fieldName ?? column.field_name ?? '').trim().toLowerCase();
        const gridLabel = String(column.gridLabel ?? column.grid_label ?? '').trim();
        if (fieldName && gridLabel) this.gridLabels[fieldName] = gridLabel;
      }
    } catch (error) {
      this.fieldLabelError = 'Grid labels could not be loaded. Field names are shown instead.';
    } finally {
      this.changeDetector.markForCheck();
    }
  }

  get fieldChanges(): FieldChange[] {
    if (!this.selectedEvent) return [];
    const before = this.toFieldMap(this.selectedEvent.beforeSnapshot);
    const after = this.toFieldMap(this.selectedEvent.afterSnapshot);
    const ignoredFields = new Set([
      'id', 'record_id', 'form_code', 'created_by', 'created_date',
      'updated_by', 'updated_date', 'is_active', 'is_delete', 'json_data', 'jsondata'
    ]);
    const names = new Set([...Object.keys(before), ...Object.keys(after)]);
    return Array.from(names)
      .filter(name => !ignoredFields.has(name.toLowerCase()))
      .map(name => ({ name: this.gridLabels[name.toLowerCase()] ?? name, before: before[name], after: after[name] }))
      .filter(change => this.displayValue(change.before) !== this.displayValue(change.after))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get firstVisibleIndex(): number {
    return this.totalCount === 0 ? 0 : (this.page - 1) * this.pageSize + 1;
  }

  get lastVisibleIndex(): number {
    return Math.min(this.page * this.pageSize, this.totalCount);
  }

  formName(formCode: string): string {
    return this.forms.find(form => form.formCode === formCode)?.name ?? formCode;
  }

  eventTitle(event: FormAuditEvent): string {
    return `${this.formName(event.formCode)} · ${event.action} · ${event.occurredAt}`;
  }

  displayValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  }

  private toFieldMap(snapshot: unknown): Record<string, unknown> {
    let value = snapshot;
    if (Array.isArray(value)) value = value[0];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  }

  private nextDay(date: string): string {
    const next = new Date(`${date}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return next.toISOString().slice(0, 10);
  }

  private setPreviousMonthDateRange(): void {
    const now = new Date();
    const previousMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    this.fromDate = this.formatDate(new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      Math.min(now.getDate(), previousMonthLastDay)
    ));
    this.toDate = this.formatDate(now);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private showError(error: any): void {
    this.errorMessage = error?.error?.message ?? error?.error ?? error?.message ?? 'The audit trail could not be loaded.';
    this.changeDetector.markForCheck();
  }
}
