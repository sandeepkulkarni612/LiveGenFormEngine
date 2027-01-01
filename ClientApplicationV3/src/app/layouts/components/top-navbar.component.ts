import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule, AsyncPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
import { ThemeService } from '../../services/Theme.service';
import { LanguageService } from '../../services/Language.service';
import { TranslatePipe } from '../../services/Translate.pipe';

@Component({
  selector: 'app-top-navbar',
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    FormsModule,
    MatIconModule,
    UserProfileMenuComponent,
    SettingsMenuComponent,
    NotificationsMenuComponent,
    TranslatePipe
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
          <select *ngIf="false" [ngModel]="languageService.currentLanguage()" (ngModelChange)="languageService.setLanguage($event)"
            class="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700"
            aria-label="Site language">
            <option *ngFor="let language of languageService.languages" [value]="language.code">
              {{ language.nativeName }}
            </option>
          </select>
          <button type="button" (click)="applyLeave()"
            class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            title="Apply for leave">
            <mat-icon aria-hidden="true" class="!h-5 !w-5 !text-[20px]">event_available</mat-icon>
            {{ 'session.applyLeave' | translate }}
          </button>

          <!-- Session Countdown -->
          <div class="flex items-center gap-2 bg-red-50 border border-red-300 rounded-lg px-3 py-1.5">
            <mat-icon class="text-red-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">timer</mat-icon>
            <span class="text-red-600 font-semibold text-sm tracking-widest">{{ sessionCountdown }}</span>
          </div>

          <button
            (click)="extendSession()"
            class="px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 transition"
            title="Extend Session">
            {{ 'session.extendSession' | translate }}
          </button>

          <!-- Light / dark mode -->
          <button
            type="button"
            (click)="toggleTheme()"
            class="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-500 hover:text-gray-800 shrink-0"
            [title]="isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            [attr.aria-label]="isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            [attr.aria-pressed]="isDarkMode">
            <mat-icon aria-hidden="true" style="font-size:22px;width:22px;height:22px;line-height:22px;">{{ isDarkMode ? 'light_mode' : 'dark_mode' }}</mat-icon>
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
  sessionWarning = false;
  showSessionExtendPopup = false;
  formTitle$: Observable<string>;
  sidebarCollapsed = false;
  isDarkMode = false;
  private timeSubscription: Subscription | null = null;
  private destroy$ = new Subject<void>();
  private sessionDurationSeconds = 0;
  private hasShownOneMinuteSessionPopup = false;

  constructor(
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private pageTitleService: PageTitleService,
    private sidebarState: SidebarStateService,
    private formCSSService: FormCSSService,
    private sessionState: SessionStateService,
    private themeService: ThemeService,
    readonly languageService: LanguageService
  ) {
    this.formTitle$ = this.pageTitleService.title;
  }

  ngOnInit() {
    this.themeService.mode$
      .pipe(takeUntil(this.destroy$))
      .subscribe(mode => {
        this.isDarkMode = mode === 'dark';
        this.cdr.markForCheck();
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
    this.destroy$.next();
    this.destroy$.complete();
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

  toggleTheme() {
    this.themeService.toggle();
  }

  applyLeave(): void {
    this.router.navigate(['/dashboard', 'leave-management'], {
      queryParams: { apply: Date.now() }
    });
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
