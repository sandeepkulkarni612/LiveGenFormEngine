import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { interval, Subscription } from 'rxjs';
import { UserProfileMenuComponent } from './user-profile-menu.component';
import { SettingsMenuComponent } from './settings-menu.component';
import { NotificationsMenuComponent } from './notifications-menu.component';

@Component({
  selector: 'app-top-navbar',
  standalone: true,
  imports: [
    CommonModule,
    UserProfileMenuComponent,
    SettingsMenuComponent,
    NotificationsMenuComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-white shadow-sm border-b border-gray-200">
      <div class="px-6 py-4 flex items-center justify-between">
        <!-- Left: Logo/Brand -->
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 bg-linear-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <span class="text-white font-bold text-lg">DF</span>
          </div>
          <span class="text-xl font-bold text-green-800">Dynamic Forms</span>
        </div>

        <!-- Right: Actions -->
        <div class="flex items-center gap-6">
          <!-- Session Time -->
          <div class="flex items-center gap-2 text-gray-600 text-sm">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <span>{{ currentTime }}</span>
          </div>

          <!-- Notifications Menu Component -->
          <app-notifications-menu></app-notifications-menu>

          <!-- Settings Menu Component -->
          <app-settings-menu (settingSelected)="onSettingSelected($event)"></app-settings-menu>

          <!-- User Profile Menu Component -->
          <app-user-profile-menu (logout)="onLogout()"></app-user-profile-menu>
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class TopNavbarComponent implements OnInit, OnDestroy {
  currentTime: string = '';
  private timeSubscription: Subscription | null = null;

  constructor(
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.updateTime();
    // Run time updates outside Angular zone to avoid triggering change detection
    this.ngZone.runOutsideAngular(() => {
      this.timeSubscription = interval(1000).subscribe(() => {
        this.updateTime();
        this.cdr.markForCheck();
      });
    });
  }

  ngOnDestroy() {
    if (this.timeSubscription) {
      this.timeSubscription.unsubscribe();
    }
  }

  private updateTime() {
    const now = new Date();
    this.currentTime = now.toLocaleTimeString('en-US', { hour12: true });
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
    console.log('User logged out');
  }
}
