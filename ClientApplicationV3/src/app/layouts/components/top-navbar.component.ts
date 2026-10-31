import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, AsyncPipe, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { interval, Observable, Subscription, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { UserProfileMenuComponent } from './user-profile-menu.component';
import { SettingsMenuComponent } from './settings-menu.component';
import { NotificationsMenuComponent } from './notifications-menu.component';
import { PageTitleService } from '../../services/PageTitle.service';
import { SidebarStateService } from '../../services/SidebarState.service';
import { MatIconModule } from '@angular/material/icon';
import { FormCSSService } from '../../services/FormCSS.service';
import { SessionStateService } from '../../services/SessionState.service';
import { HttpClient } from '@angular/common/http';
import { EnvService } from '../../services/EnvService';

@Component({
  selector: 'app-top-navbar',
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    DatePipe,
    MatIconModule,
    UserProfileMenuComponent,
    SettingsMenuComponent,
    NotificationsMenuComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-white shadow-sm border-b border-gray-200 fixed top-0 right-0 z-50 h-16 transition-all duration-300"
         [ngClass]="sidebarCollapsed ? 'left-14' : 'left-64'">
      <div class="px-4 h-full flex items-center justify-between">
        <!-- Left: Menu toggle + breadcrumb title -->
        <div class="flex items-center gap-2 flex-1 min-w-0">
          <button
            (click)="toggleSidebar()"
            class="p-1.5 rounded hover:bg-gray-100 transition text-gray-500 hover:text-gray-800 shrink-0"
            [title]="sidebarCollapsed ? 'Expand menu' : 'Collapse menu'">
            <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">{{ sidebarCollapsed ? 'menu' : 'menu_open' }}</mat-icon>
          </button>

          <ng-container *ngIf="formTitle$ | async as title">
            <svg class="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
            </svg>
            <span class="text-xl font-semibold text-gray-600 truncate">{{ title }}</span>
          </ng-container>
        </div>

        <!-- Right: Actions -->
        <div class="flex items-center gap-6">
          <div class="whitespace-nowrap text-md font-medium text-gray-600" title="Server time (UTC)">
            <ng-container *ngIf="serverDateTime; else serverTimeLoading">
              {{ serverDateTime | date:'dd-MMM-yyyy h:mm a':'UTC' }}
            </ng-container>
            <ng-template #serverTimeLoading>--</ng-template>
            <span class="text-gray-400">UTC</span>
          </div>

          <!-- Session Countdown -->
          <div class="flex items-center gap-2 bg-red-50 border border-red-300 rounded-lg px-3 py-1.5">
            <mat-icon class="text-red-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">timer</mat-icon>
            <span class="text-red-600 font-semibold text-sm tracking-widest">{{ sessionCountdown }}</span>
          </div>

          <button
            (click)="extendSession()"
            class="px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 transition"
            title="Extend Session">
            Extend Session
          </button>

          <!-- Notifications Menu Component -->
          <app-notifications-menu></app-notifications-menu>

          <!-- Settings Menu Component -->
          <app-settings-menu (settingSelected)="onSettingSelected($event)"></app-settings-menu>

          <!-- User Profile Menu Component -->
          <app-user-profile-menu (logout)="onLogout()"></app-user-profile-menu>
        </div>
      </div>

      <div
  *ngIf="showSessionExtendPopup"
  class="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
  (click)="dismissSessionPopup()">

  <div
    class="w-full max-w-md rounded-2xl border border-orange-300 bg-orange-50 p-5 shadow-2xl"
    (click)="$event.stopPropagation()">

    <div class="flex items-start gap-3">

      <mat-icon class="text-orange-800">
        warning
      </mat-icon>

      <div class="flex-1 text-orange-900">

        <h3 class="text-lg font-semibold">
          Session Expiring Soon
        </h3>

        <p class="mt-2 text-sm">
          Your session will expire in
          <span class="font-semibold">{{ sessionCountdown }}</span>.
          Do you want to extend your session?
        </p>

        <div class="mt-5 flex justify-end gap-2">

          <button
            type="button"
            (click)="dismissSessionPopup()"
            class="rounded-lg border border-orange-300 bg-white px-3 py-2 text-sm font-semibold text-orange-800 transition hover:bg-orange-100">
            Later
          </button>

          <button
            type="button"
            (click)="confirmSessionExtend()"
            class="rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-700">
            Extend Session
          </button>

        </div>

      </div>

    </div>

  </div>

</div>
    </div>
  `,
  styles: []
})
export class TopNavbarComponent implements OnInit, OnDestroy {
  sessionCountdown: string = '--:--';
  serverDateTime: Date | null = null;
  sessionWarning = false;
  showSessionExtendPopup = false;
  formTitle$: Observable<string>;
  sidebarCollapsed = false;
  private timeSubscription: Subscription | null = null;
  private serverClockSubscription: Subscription | null = null;
  private serverSyncSubscription: Subscription | null = null;
  private destroy$ = new Subject<void>();
  private sessionDurationSeconds = 0;
  private hasShownOneMinuteSessionPopup = false;
  private serverTimeUtc = 0;
  private serverTimeSyncedAt = 0;

  constructor(
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private pageTitleService: PageTitleService,
    private sidebarState: SidebarStateService,
    private formCSSService: FormCSSService,
    private sessionState: SessionStateService,
    private http: HttpClient,
    private envService: EnvService
  ) {
    this.formTitle$ = this.pageTitleService.title;
  }

  ngOnInit() {
    this.syncServerTime();
    this.serverClockSubscription = interval(1000).subscribe(() => {
      this.updateServerDateTime();
    });
    this.serverSyncSubscription = interval(60_000).subscribe(() => {
      this.syncServerTime();
    });

    this.sidebarState.isCollapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.sidebarCollapsed = collapsed;
        this.cdr.markForCheck();
      });

    this.formCSSService.GetAllFormList().then((forms: any[]) => {
      const sessionMinutes = forms?.[0]?.sessionTimeInMinute ?? forms?.[0]?.session_time_in_minute ?? 30; // default to 30 minutes if not provided
      this.sessionDurationSeconds = Number(sessionMinutes) * 60;
      this.updateCountdown();
      this.ngZone.runOutsideAngular(() => {
        this.timeSubscription = interval(1000).subscribe(() => {
          this.updateCountdown();
          this.cdr.markForCheck();
        });
      });
    }).catch(() => {
      // fallback: start ticker without countdown
      this.sessionCountdown = '--:--';
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy() {
    if (this.timeSubscription) {
      this.timeSubscription.unsubscribe();
    }
    this.serverClockSubscription?.unsubscribe();
    this.serverSyncSubscription?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private syncServerTime(): void {
    this.http.get<{ serverTimeUtc: string }>(
      `${this.envService.siteUrl}/api/PublicStats/GetServerTime`
    ).pipe(takeUntil(this.destroy$)).subscribe({
      next: ({ serverTimeUtc }) => {
        const serverTimestamp = Date.parse(serverTimeUtc);
        if (!Number.isFinite(serverTimestamp)) {
          console.error('Server returned an invalid server time.');
          return;
        }

        this.serverTimeUtc = serverTimestamp;
        this.serverTimeSyncedAt = Date.now();
        this.updateServerDateTime();
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Unable to load server time:', error);
      }
    });
  }

  private updateServerDateTime(): void {
    if (!this.serverTimeUtc || !this.serverTimeSyncedAt) {
      return;
    }

    const currentServerTime = new Date(this.serverTimeUtc + Date.now() - this.serverTimeSyncedAt);
    this.serverDateTime = currentServerTime;
    this.cdr.markForCheck();
  }

  private updateCountdown() {
    if (this.sessionDurationSeconds <= 0) {
      this.sessionCountdown = '--:--';
      return;
    }
    // Freeze the countdown display while a long-running operation is active
    if (this.sessionState.isSessionPaused) {
      return;
    }
    const loginTime = Number(localStorage.getItem('loginTime') || 0);
    if (!loginTime) {
      this.sessionCountdown = '--:--';
      return;
    }
    const elapsedSeconds = Math.floor((Date.now() - loginTime) / 1000);
    const remaining = this.sessionDurationSeconds - elapsedSeconds;
    if (remaining <= 0) {
      this.sessionCountdown = '00:00';
      this.sessionWarning = true;
      this.showSessionExtendPopup = false;
      // Don't auto-logout while a long-running operation (e.g. bulk upload) is active
      if (!this.sessionState.isSessionPaused) {
        this.onLogout();
      }
      return;
    }

    if (remaining <= 60 && !this.hasShownOneMinuteSessionPopup) {
      this.showSessionExtendPopup = true;
      this.hasShownOneMinuteSessionPopup = true;
    }

    this.sessionWarning = remaining <= 120; // warn in last 2 minutes
    const mm = Math.floor(remaining / 60).toString().padStart(2, '0');
    const ss = (remaining % 60).toString().padStart(2, '0');
    this.sessionCountdown = `${mm}:${ss}`;
  }

  toggleSidebar() {
    this.sidebarState.toggle();
  }

  onSettingSelected(action: string) {
    console.log('Setting selected:', action);
    // Handle navigation based on the setting selected
    switch(action) {
      case 'createForm':
        this.router.navigate(['/create-form']);
        break;
      case 'formSetting':
        this.router.navigate(['/form-setting']);
        break;
      case 'fieldSetting':
        this.router.navigate(['/field-setting']);
        break;
      case 'gridSetting':
        this.router.navigate(['/grid-setting']);
        break;
    }
  }

  onLogout() {
    localStorage.removeItem('authGuard');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('loginTime');
    this.router.navigate(['/login']);
  }

  extendSession() {
    // Reset session start so countdown restarts from full duration.
    localStorage.setItem('loginTime', Date.now().toString());
    this.sessionWarning = false;
    this.hasShownOneMinuteSessionPopup = false;
    this.showSessionExtendPopup = false;
    this.updateCountdown();
    this.cdr.markForCheck();
  }

  confirmSessionExtend() {
    this.extendSession();
  }

  dismissSessionPopup() {
    this.showSessionExtendPopup = false;
    this.cdr.markForCheck();
  }
}
