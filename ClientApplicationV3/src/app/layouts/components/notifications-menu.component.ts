import { Component, OnInit, OnDestroy, HostListener, ElementRef, ChangeDetectionStrategy, ChangeDetectorRef, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { NotificationService, NotificationItem } from '../../services/Notification.service';
import { FormCSSService } from '../../services/FormCSS.service';
import { LanguageService } from '../../services/Language.service';

interface DocMeta { docName: string; formName: string; expiryDate: string; daysThreshold: number; }
interface EmailMeta { emailType: string; toEmail: string; subject: string; }

@Component({
  selector: 'app-notifications-menu',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">

      <!-- Bell button -->
      <button (click)="toggleMenu()"
              class="relative text-gray-600 hover:text-gray-800 transition"
              [title]="languageService.translate('menu.notifications')">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002
               6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6
               11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0
               11-6 0v-1m6 0H9"/>
        </svg>
        <span *ngIf="unreadCount > 0"
          class="absolute -top-1 -right-1 inline-flex items-center justify-center
                 min-w-4.5 h-4.5 px-1 text-[10px] font-bold text-white
                 bg-red-600 rounded-full leading-none">
          {{ unreadCount > 99 ? '99+' : unreadCount }}
        </span>
      </button>

      <!-- Dropdown -->
      <div *ngIf="isOpen"
        class="absolute right-0 mt-2 w-96 bg-white rounded-xl shadow-2xl z-50
               border border-gray-100 flex flex-col max-h-120">

        <!-- Header -->
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
          <span class="font-semibold text-gray-800">
            {{ languageService.translate('menu.notifications') }}
            <span *ngIf="unreadCount > 0"
              class="ml-1.5 px-1.5 py-0.5 text-xs bg-red-100 text-red-600 rounded-full">
              {{ unreadCount }}
            </span>
          </span>
          <button *ngIf="unreadCount > 0" (click)="markAllAsRead()"
            class="text-xs text-indigo-600 hover:underline">
            {{ languageService.translate('notifications.markAllRead') }}
          </button>
        </div>

        <!-- Loading -->
        <div *ngIf="isLoading" class="flex-1 flex items-center justify-center py-8">
          <div class="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        </div>

        <!-- Empty -->
        <div *ngIf="!isLoading && notifications.length === 0"
          class="flex-1 flex flex-col items-center justify-center py-10 text-gray-400 text-sm gap-2">
          <svg class="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002
                 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6
                 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0
                 11-6 0v-1m6 0H9"/>
          </svg>
          {{ languageService.translate('notifications.noNotifications') }}
        </div>

        <!-- List -->
        <div *ngIf="!isLoading && notifications.length > 0" class="overflow-y-auto flex-1">
          <div *ngFor="let n of notifications; trackBy: trackById"
            class="group relative cursor-pointer border-b border-gray-50 transition"
            [class]="rowClass(n)"
            [title]="tooltipFor(n)"
            (click)="onNotificationClick(n)">

            <div class="flex items-start gap-3 px-4 py-3">

              <!-- Icon -->
              <div class="shrink-0 text-xl leading-none mt-0.5">{{ iconFor(n) }}</div>

              <!-- Body -->
              <div class="flex-1 min-w-0">

                <!-- Title + urgency/status badge -->
                <div class="flex items-center gap-1.5 min-w-0">
                  <p class="text-sm font-semibold text-gray-800 truncate min-w-0 flex-1" [title]="n.notification_title">
                    {{ n.notification_title }}
                  </p>
                  <!-- Doc urgency badge -->
                  <span *ngIf="isDocExpiry(n)"
                    class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    [class]="urgencyBadgeClass(n)">
                    {{ n.notification_type === 'document_expiry_expired' ? languageService.translate('notifications.expired') : (getThresholdDays(n) + 'd') }}
                  </span>
                  <!-- Email status badge -->
                  <span *ngIf="isEmail(n)"
                    class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    [class]="n.notification_type === 'email_failed'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-green-100 text-green-700'">
                    {{ n.notification_type === 'email_failed' ? languageService.translate('notifications.failed') : languageService.translate('notifications.delivered') }}
                  </span>
                </div>

                <!-- Doc expiry structured display -->
                <ng-container *ngIf="isDocExpiry(n)">
                  <ng-container *ngIf="parseDocMeta(n) as m">
                    <p class="text-xs text-gray-700 mt-0.5 font-medium truncate" [title]="m.formName">
                      &#x1F4C1; {{ m.formName }}
                    </p>
                    <p class="text-xs text-gray-600 mt-0.5 truncate" [title]="m.docName">
                      &#x1F4C4; {{ m.docName }}
                    </p>
                    <p class="text-xs text-gray-500 mt-0.5"
                       [class]="n.notification_type === 'document_expiry_expired' ? 'text-red-600 font-semibold' : 'text-gray-500'">
                      &#x1F4C5; {{ n.notification_type === 'document_expiry_expired' ? languageService.translate('notifications.expiredOn') : languageService.translate('notifications.expires') }} <span class="font-semibold">{{ m.expiryDate }}</span>
                    </p>
                    <p class="text-[10px] text-indigo-500 mt-0.5">{{ languageService.translate('notifications.clickToOpen') }} &#x2192;</p>
                  </ng-container>
                </ng-container>

                <!-- Email summary -->
                <ng-container *ngIf="isEmail(n) && !isOtpEmail(n)">
                  <ng-container *ngIf="parseEmailMeta(n) as em">
                    <p class="text-xs text-gray-600 mt-0.5 truncate" [title]="em.toEmail">
                      &#x2709; {{ em.toEmail }}
                    </p>
                    <p class="text-xs text-gray-500 mt-0.5 truncate" [title]="em.subject">
                      {{ em.subject }}
                    </p>
                    <p class="text-[10px] text-indigo-500 mt-0.5 font-medium">
                      {{ em.emailType }} &middot; click for details
                    </p>
                  </ng-container>
                </ng-container>

                <!-- Other / new_record -->
                <ng-container *ngIf="!isDocExpiry(n) && !isEmail(n)">
                  <p class="text-xs text-gray-500 mt-0.5 line-clamp-2"
                     [title]="getDisplayMessage(n)">{{ getDisplayMessage(n) }}</p>
                </ng-container>

                <p class="text-[10px] text-gray-400 mt-1">{{ formatNotificationTime(n.created_date) }}</p>
              </div>

              <!-- Action buttons (visible on hover) -->
              <div class="shrink-0 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                   (click)="$event.stopPropagation()">
                <button (click)="openRemind(n)" title="Remind me later"
                  class="p-1.5 rounded hover:bg-yellow-100 text-yellow-500 text-base leading-none">&#x23F0;</button>
                <button (click)="permanentDelete(n.record_id)" title="Dismiss permanently"
                  class="p-1.5 rounded hover:bg-red-100 text-red-400 text-base leading-none">&#x1F5D1;&#xFE0F;</button>
              </div>

              <!-- Unread dot -->
              <div *ngIf="!n.notification_is_read"
                class="shrink-0 w-2 h-2 rounded-full bg-indigo-500 self-start mt-2"></div>
            </div>
          </div>
        </div>

      </div><!-- /dropdown -->

    </div><!-- /relative -->

    <!--    Email Detail Popup                                                 -->
    <div *ngIf="showEmailPopup"
      class="fixed inset-0 flex items-center justify-center bg-black/50"
      style="z-index: 9999"
      (click)="closeEmailPopup()">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-4xl mx-4 flex flex-col"
           style="max-height: 90vh"
           (click)="$event.stopPropagation()">

        <!-- Popup header -->
        <div class="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <h2 class="font-semibold text-gray-800 text-base">{{ languageService.translate('notifications.emailDetails') }}</h2>
          <button (click)="closeEmailPopup()"
            class="text-gray-400 hover:text-gray-700 text-2xl font-light leading-none">&times;</button>
        </div>

        <!-- Loading -->
        <div *ngIf="emailPopupLoading" class="flex-1 flex items-center justify-center py-12">
          <div class="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        </div>

        <!-- Content -->
        <div *ngIf="!emailPopupLoading && emailPopupData" class="flex-1 overflow-y-auto p-6 space-y-4">

          <!-- Status + type badges -->
          <div class="flex flex-wrap gap-2">
            <span class="text-xs font-bold px-2.5 py-1 rounded-full"
              [class]="emailPopupData.email_to_status === 'Failed'
                        ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'">
              {{ emailPopupData.email_to_status || '&mdash;' }}
            </span>
            <span class="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
              {{ emailPopupData.email_type || 'General' }}
            </span>
          </div>

          <!-- Header fields -->
          <div class="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div class="flex gap-3">
              <span class="text-gray-500 shrink-0 w-14">{{ languageService.translate('notifications.from') }}</span>
              <span class="text-gray-800 break-all">{{ emailPopupData.from_email || '&mdash;' }}</span>
            </div>
            <div class="flex gap-3">
              <span class="text-gray-500 shrink-0 w-14">{{ languageService.translate('notifications.to') }}</span>
              <span class="text-gray-800 break-all">{{ emailPopupData.to_email || '&mdash;' }}</span>
            </div>
            <div *ngIf="emailPopupData.email_cc" class="flex gap-3">
              <span class="text-gray-500 shrink-0 w-14">{{ languageService.translate('notifications.cc') }}</span>
              <span class="text-gray-800 break-all">{{ emailPopupData.email_cc }}</span>
            </div>
            <div *ngIf="emailPopupData.email_bcc" class="flex gap-3">
              <span class="text-gray-500 shrink-0 w-14">{{ languageService.translate('notifications.bcc') }}</span>
              <span class="text-gray-800 break-all">{{ emailPopupData.email_bcc }}</span>
            </div>
            <div class="flex gap-3">
              <span class="text-gray-500 shrink-0 w-14">{{ languageService.translate('notifications.subject') }}</span>
              <span class="text-gray-800 font-medium">{{ emailPopupData.email_subject || '&mdash;' }}</span>
            </div>
          </div>

          <!-- Email body -->
          <div>
            <p class="text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wide">{{ languageService.translate('notifications.emailBody') }}</p>
            <div class="border border-gray-200 rounded-lg p-4 bg-white text-sm text-gray-700
                        overflow-auto max-h-120"
                 [innerHTML]="sanitizeHtml(emailPopupData.email_body)">
            </div>
          </div>
        </div>

        <!-- Not found -->
        <div *ngIf="!emailPopupLoading && !emailPopupData"
          class="flex-1 flex items-center justify-center py-12 text-gray-400 text-sm">
          Email details not found.
        </div>

      </div>
    </div>

    <!--    Remind-me modal                                                    -->
    <div *ngIf="remindTarget"
      class="fixed inset-0 flex items-center justify-center bg-black/40"
      style="z-index: 9999"
      (click)="remindTarget = null">
      <div class="bg-white rounded-xl shadow-2xl p-6 w-72 flex flex-col gap-4"
           (click)="$event.stopPropagation()">
        <h3 class="font-semibold text-gray-800">{{ languageService.translate('notifications.remindMeAt') }}</h3>
        <input type="datetime-local" [(ngModel)]="remindAtValue"
          class="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full
                 focus:outline-none focus:ring-2 focus:ring-indigo-400"/>
        <div class="flex gap-2 justify-end">
          <button (click)="remindTarget = null"
            class="px-3 py-1.5 text-sm rounded-lg border border-gray-200 hover:bg-gray-50">
            Cancel
          </button>
          <button (click)="confirmRemind()"
            class="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">
            Set reminder
          </button>
        </div>
      </div>
    </div>
  `
})
export class NotificationsMenuComponent implements OnInit, OnDestroy {
  isOpen      = false;
  isLoading   = false;
  unreadCount = 0;
  notifications: NotificationItem[] = [];

  showEmailPopup    = false;
  emailPopupLoading = false;
  emailPopupData:   any = null;

  remindTarget: NotificationItem | null = null;
  remindAtValue = '';
  private formNameByCode = new Map<string, string>();
  private userTimeZone = 'UTC';

  private subs = new Subscription();

  constructor(
    private el: ElementRef,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private sanitizer: DomSanitizer,
    private notifService: NotificationService,
    private formCSSService: FormCSSService,
    readonly languageService: LanguageService
  ) {}

  private readonly languageEffect = effect(() => {
    this.languageService.currentLanguage();
    this.languageService.translations();
    this.cdr.markForCheck();
  });

  ngOnInit(): void {
    this.notifService.init();
    this.initUserTimeZone();
    this.loadFormNameMap();

    this.subs.add(
      this.notifService.notifications$.subscribe(list => {
        this.notifications = list;
        this.isLoading = false;
        this.cdr.markForCheck();
      })
    );

    this.subs.add(
      this.notifService.unreadCount$.subscribe(count => {
        this.unreadCount = count;
        this.cdr.markForCheck();
      })
    );
  }

  private async loadFormNameMap(): Promise<void> {
    try {
      const forms = await this.formCSSService.GetAllFormList();
      this.formNameByCode.clear();
      for (const form of forms || []) {
        const code = this.normalizeCode(form?.formCode ?? form?.code ?? form?.form_code);
        const name = this.extractPreferredFormName(form);
        if (code && name) {
          this.formNameByCode.set(code, name);
        }
      }
      this.cdr.markForCheck();
    } catch (error) {
      console.warn('Unable to preload form names for notifications.', error);
    }
  }

  private extractPreferredFormName(form: any): string {
    const candidates = [
      form?.clientFormName,
      form?.formName,
      form?.title,
      form?.name
    ];
    for (const candidate of candidates) {
      const value = String(candidate ?? '').trim();
      if (value) return value;
    }
    return '';
  }

  private normalizeCode(value: any): string {
    return String(value ?? '').trim().toUpperCase();
  }

  private initUserTimeZone(): void {
    const stored = String(
      localStorage.getItem('loginTimeZone')
      || localStorage.getItem('userTimeZone')
      || localStorage.getItem('timeZone')
      || ''
    ).trim();

    if (this.isValidTimeZone(stored)) {
      this.userTimeZone = stored;
      return;
    }

    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    this.userTimeZone = this.isValidTimeZone(detected) ? detected : 'UTC';
    localStorage.setItem('loginTimeZone', this.userTimeZone);
  }

  private isValidTimeZone(timeZone: string): boolean {
    if (!timeZone) return false;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
      return true;
    } catch {
      return false;
    }
  }

  private looksLikeFormCode(value: string): boolean {
    return /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(String(value || '').trim().toUpperCase());
  }

  private resolveFormDisplayName(rawFormName: any, rawFormCode: any): string {
    const formName = String(rawFormName ?? '').trim();
    const formCode = this.normalizeCode(rawFormCode);

    if (formName) {
      const normalizedName = this.normalizeCode(formName);
      if (!this.looksLikeFormCode(formName)) {
        return formName;
      }
      const fromNameCode = this.formNameByCode.get(normalizedName);
      if (fromNameCode) {
        return fromNameCode;
      }
    }

    if (formCode) {
      const fromCode = this.formNameByCode.get(formCode);
      if (fromCode) {
        return fromCode;
      }
      return formName || formCode;
    }

    return formName || 'Unknown';
  }

  private parseNewRecordMeta(n: NotificationItem): { formName: string; recordId: string } | null {
    if (n.notification_type !== 'new_record') return null;
    const msg = String(n.notification_message ?? '');
    const match = msg.match(/form\s+'([^']+)'\s*\(\s*Record\s*ID:\s*([^)]+)\)/i);
    if (!match) return null;

    const rawFormToken = String(match[1] ?? '').trim();
    const recordId = String(match[2] ?? '').trim();
    const resolvedName = this.resolveFormDisplayName(rawFormToken, n.form_code || rawFormToken);

    return { formName: resolvedName, recordId };
  }

  getDisplayMessage(n: NotificationItem): string {
    const newRecord = this.parseNewRecordMeta(n);
    if (newRecord) {
      return `A new record was submitted in form '${newRecord.formName}' (Record ID: ${newRecord.recordId}).`;
    }
    return String(n.notification_message ?? '');
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  //    menu                                                                   

  toggleMenu(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.isLoading = true;
      this.cdr.markForCheck();
      this.notifService.loadAll();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.el.nativeElement.contains(event.target) && !this.showEmailPopup && !this.remindTarget) {
      this.isOpen = false;
      this.cdr.markForCheck();
    }
  }

  async markAllAsRead(): Promise<void> {
    await this.notifService.markAllAsRead();
    this.cdr.markForCheck();
  }

  //    notification click                                                     

  async onNotificationClick(n: NotificationItem): Promise<void> {
    if (!n.notification_is_read) {
      await this.notifService.markAsRead(n.record_id);
    }

    if (this.isDocExpiry(n)) {
      if (n.form_code && n.reference_table_record_id) {
        this.isOpen = false;
        this.router.navigate(['/dashboard/forms', n.form_code], {
          queryParams: { openEdit: n.reference_table_record_id }
        });
      }
      return;
    }

    if (this.isEmail(n) && !this.isOtpEmail(n) && n.email_job_record_id) {
      await this.openEmailPopup(n.email_job_record_id);
    }
  }

  //    email popup                                                            

  async openEmailPopup(emailJobRecordId: string): Promise<void> {
    this.showEmailPopup    = true;
    this.emailPopupLoading = true;
    this.emailPopupData    = null;
    this.cdr.markForCheck();
    this.emailPopupData    = await this.notifService.getEmailJobDetails(emailJobRecordId);
    this.emailPopupLoading = false;
    this.cdr.markForCheck();
  }

  closeEmailPopup(): void {
    this.showEmailPopup    = false;
    this.emailPopupData    = null;
    this.emailPopupLoading = false;
    this.cdr.markForCheck();
  }

  sanitizeHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html || '');
  }

  //    actions                                                                

  async permanentDelete(id: string): Promise<void> {
    await this.notifService.permanentDelete(id);
    this.cdr.markForCheck();
  }

  openRemind(n: NotificationItem): void {
    this.remindTarget = n;
    const d = new Date(Date.now() + 60 * 60 * 1000);
    this.remindAtValue = d.toISOString().slice(0, 16);
  }

  async confirmRemind(): Promise<void> {
    if (!this.remindTarget || !this.remindAtValue) return;
    const at = new Date(this.remindAtValue);
    if (isNaN(at.getTime()) || at <= new Date()) return;
    await this.notifService.remindMe(this.remindTarget.record_id, at);
    this.remindTarget = null;
    this.cdr.markForCheck();
  }

  //    display helpers                                                        

  trackById(_: number, n: NotificationItem): string { return n.record_id; }

  isDocExpiry(n: NotificationItem): boolean {
    return n.notification_type?.startsWith('document_expiry') ?? false;
  }

  isEmail(n: NotificationItem): boolean {
    return n.notification_type === 'email_failed' || n.notification_type === 'email_delivered';
  }

  isOtpEmail(n: NotificationItem): boolean {
    if (!this.isEmail(n)) return false;
    const meta = this.parseEmailMeta(n);
    return /otp/i.test(`${meta?.emailType ?? ''} ${meta?.subject ?? ''}`);
  }

  getThresholdDays(n: NotificationItem): number {
    if (n.notification_type === 'document_expiry_expired') return 0;
    if (n.notification_type === 'document_expiry_8d')  return 8;
    if (n.notification_type === 'document_expiry_15d') return 15;
    return 30;
  }

  parseDocMeta(n: NotificationItem): DocMeta | null {
    if (!this.isDocExpiry(n)) return null;
    try {
      const m = JSON.parse(n.notification_message);
      if (m?.docName) {
        return {
          docName:       m.docName       || 'Unknown',
          formName:      this.resolveFormDisplayName(m.formName ?? n.form_name, m.formCode ?? n.form_code),
          expiryDate:    m.expiryDate    || '',
          daysThreshold: m.daysThreshold || this.getThresholdDays(n)
        };
      }
    } catch { /* fall through to regex fallback */ }
    // Fallback for old plain-text format
    const docMatch  = n.notification_message?.match(/Document '([^']+)'/);
    const dateMatch = n.notification_message?.match(/expires on ([^.]+)\./);
    return {
      docName:       docMatch?.[1]         || 'Unknown',
      formName:      this.resolveFormDisplayName(n.form_name, n.form_code),
      expiryDate:    dateMatch?.[1]?.trim() || '',
      daysThreshold: this.getThresholdDays(n)
    };
  }

  parseEmailMeta(n: NotificationItem): EmailMeta | null {
    if (!this.isEmail(n)) return null;
    try {
      const m = JSON.parse(n.notification_message);
      if (m?.toEmail) {
        return { emailType: m.emailType || 'General', toEmail: m.toEmail, subject: m.subject || '' };
      }
    } catch { /* fall through */ }
    // Fallback for old plain-text format
    const toMatch   = n.notification_message?.match(/Email to ([^\s]+)/);
    const subMatch  = n.notification_message?.match(/Subject: ([^|]+)/);
    const typeMatch = n.notification_message?.match(/Type: (.+)$/);
    return {
      emailType: typeMatch?.[1]?.trim()  || 'General',
      toEmail:   toMatch?.[1]            || '',
      subject:   subMatch?.[1]?.trim()   || ''
    };
  }

  tooltipFor(n: NotificationItem): string {
    if (this.isDocExpiry(n)) {
      const m = this.parseDocMeta(n);
      if (m) return `${m.formName} | ${m.docName} | Expires: ${m.expiryDate}`;
    }
    if (this.isEmail(n)) {
      if (this.isOtpEmail(n)) {
        return n.notification_type === 'email_failed' ? 'Failed' : 'Delivered';
      }
      const m = this.parseEmailMeta(n);
      if (m) return `${m.emailType} \u2192 ${m.toEmail}: ${m.subject}`;
    }
    return `${n.notification_title}: ${this.getDisplayMessage(n)}`;
  }

  rowClass(n: NotificationItem): string {
    const unread = !n.notification_is_read;
    if (this.isDocExpiry(n)) {
      if (n.notification_type === 'document_expiry_expired')
        return `border-l-4 border-red-700    ${unread ? 'bg-red-100   hover:bg-red-200'   : 'bg-white hover:bg-red-50'}`;
      const days = this.getThresholdDays(n);
      if (days <= 8)  return `border-l-4 border-red-500    ${unread ? 'bg-red-50    hover:bg-red-100'    : 'bg-white hover:bg-red-50'}`;
      if (days <= 15) return `border-l-4 border-orange-500 ${unread ? 'bg-orange-50 hover:bg-orange-100' : 'bg-white hover:bg-orange-50'}`;
      return              `border-l-4 border-yellow-400  ${unread ? 'bg-yellow-50 hover:bg-yellow-100' : 'bg-white hover:bg-yellow-50'}`;
    }
    return unread ? 'bg-indigo-50 hover:bg-indigo-100' : 'bg-white hover:bg-gray-50';
  }

  urgencyBadgeClass(n: NotificationItem): string {
    if (n.notification_type === 'document_expiry_expired') return 'bg-red-700 text-white';
    const days = this.getThresholdDays(n);
    if (days <= 8)  return 'bg-red-100    text-red-700';
    if (days <= 15) return 'bg-orange-100 text-orange-700';
    return               'bg-yellow-100 text-yellow-700';
  }

  iconFor(n: NotificationItem): string {
    if (n.notification_type === 'email_failed')    return '\u274C';
    if (n.notification_type === 'email_delivered') return '\u2705';
    if (n.notification_type === 'document_expiry_expired') return '\uD83D\uDEAB'; //  expired
    if (this.isDocExpiry(n)) {
      const days = this.getThresholdDays(n);
      if (days <= 8)  return '\uD83D\uDD34';
      if (days <= 15) return '\uD83D\uDFE0';
      return               '\uD83D\uDFE1';
    }
    if (n.notification_type === 'new_record') return '\uD83D\uDCDD';
    return '\uD83D\uDD14';
  }

  timeAgo(dateStr: string): string {
    if (!dateStr) return '';
    const dt = this.parseApiDate(dateStr);
    if (!dt) return '';
    const diff = Date.now() - dt.getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1)  return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs  < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  private parseApiDate(dateStr: string): Date | null {
    if (!dateStr) return null;
    const raw = String(dateStr).trim();
    if (!raw) return null;

    const hasOffset = /Z$|[+-]\d{2}:?\d{2}$/i.test(raw);
    const normalized = hasOffset ? raw : `${raw}Z`;
    const parsed = new Date(normalized);
    if (!isNaN(parsed.getTime())) return parsed;

    const fallback = new Date(raw);
    return isNaN(fallback.getTime()) ? null : fallback;
  }

  private formatDateInUserTimeZone(dateStr: string): string {
    const dt = this.parseApiDate(dateStr);
    if (!dt) return '';
    try {
      return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: this.userTimeZone,
        timeZoneName: 'short'
      }).format(dt);
    } catch {
      return dt.toLocaleString();
    }
  }

  formatNotificationTime(dateStr: string): string {
    const relative = this.timeAgo(dateStr);
    const absolute = this.formatDateInUserTimeZone(dateStr);
    if (relative && absolute) return `${relative}  ${absolute}`;
    return relative || absolute;
  }
}

