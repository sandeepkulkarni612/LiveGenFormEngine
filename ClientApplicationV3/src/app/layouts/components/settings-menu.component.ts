import { Component, EventEmitter, Output, HostListener, ElementRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { RoleService } from '../../services/Role.service';
import { normalizeRoleFormCode } from '../../pages/settings/role-management/role-management.models';
import { MatIconModule } from '@angular/material/icon';
import { LanguageService } from '../../services/Language.service';

interface SettingItem {
  label: string;
  icon: string;
  iconColor?: string;
  path?: string;
  action?: string;
  sidebarCode?: string;
}

@Component({
  selector: 'app-settings-menu',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="relative">
      <button 
        (click)="toggleMenu()"
        class="text-gray-600 hover:text-gray-800 transition" 
        [title]="languageService.translate('menu.settings')">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
        </svg>
      </button>

      <!-- Settings Dropdown -->
      <div *ngIf="isOpen" class="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg z-50">
        <div class="px-4 py-3 border-b border-gray-200 font-semibold text-gray-800">
          {{ languageService.translate('menu.settings') }}
        </div>
        <button
          *ngFor="let item of settingsMenu"
          (click)="handleSettingClick(item)"
          class="w-full flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-blue-50 text-sm transition text-left">
          <mat-icon [style.color]="item.iconColor || '#475569'" style="font-size:18px;width:18px;height:18px;line-height:18px;">{{ item.icon }}</mat-icon>
          <span>{{ languageService.translateDynamicText(item.label) }}</span>
        </button>
      </div>
    </div>
  `,
  styles: []
})
export class SettingsMenuComponent implements OnInit {
  @Output() settingSelected = new EventEmitter<string>();

  isOpen = false;

  private allSettingsMenu: SettingItem[] = [
    { label: 'Create Form', icon: 'post_add', iconColor: '#2563eb', action: 'createForm', sidebarCode: 'CREATE-FORM-001' },
    { label: 'Form Setting', icon: 'settings', iconColor: '#7c3aed', action: 'formSetting', sidebarCode: 'FORM-SETTING-001' },
    //{ label: 'Field Setting', icon: '', action: 'fieldSetting' },
    { label: 'Grid Setting', icon: 'table_chart', iconColor: '#0ea5e9', action: 'gridSetting', sidebarCode: 'GRID-SETTING-001' },
    { label: 'Mobile User Creation', icon: 'phone_android', iconColor: '#16a34a', action: 'mobileUserRegistration', sidebarCode: 'MOBILE-USER-CREATION-001' },
    { label: 'Portal User Creation', icon: 'language', iconColor: '#ea580c', action: 'portalUserCreation', sidebarCode: 'PORTAL-USER-CREATION-001' },
    { label: 'Authenticator Devices', icon: 'phonelink_lock', iconColor: '#0891b2', action: 'authenticator' }
  ];

  settingsMenu: SettingItem[] = [...this.allSettingsMenu];

  private normalizeCode(value: any): string {
    return String(value ?? '').trim().toUpperCase();
  }

  constructor(
    private router: Router,
    private elementRef: ElementRef,
    private roleService: RoleService,
    readonly languageService: LanguageService
  ) {}

  async ngOnInit(): Promise<void> {
    await this.applyRoleAccessFilter();
  }

  private async applyRoleAccessFilter(): Promise<void> {
    const roleName = (localStorage.getItem('userRoleName') || '').trim().toLowerCase();
    const roleId = (localStorage.getItem('userRoleId') || '').trim();

    // Admin or unassigned role: keep full menu.
    if (!roleId || roleName === 'admin') {
      this.settingsMenu = [...this.allSettingsMenu];
      return;
    }

    try {
      const accessRows = await this.roleService.getFormAccess(roleId);
      const allowedCodes = new Set(
        (accessRows || [])
          .map((row: any) => normalizeRoleFormCode(row?.formCode))
          .filter((code: string) => !!code)
      );

      this.settingsMenu = this.allSettingsMenu.filter((item) => {
        if (item.action === 'authenticator') {
          return true;
        }
        const sidebarCode = this.normalizeCode(item.sidebarCode);
        return allowedCodes.has(normalizeRoleFormCode(sidebarCode));
      });
    } catch (error) {
      console.error('Failed to apply role-based settings menu filtering:', error);
      this.settingsMenu = [];
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.closeMenu();
    }
  }

  toggleMenu() {
    this.isOpen = !this.isOpen;
  }

  closeMenu() {
    this.isOpen = false;
  }

  handleSettingClick(item: SettingItem) {
    if (item.action) {
      this.settingSelected.emit(item.action);
      // Navigate to the corresponding route
      const routeMap: { [key: string]: string } = {
        'createForm': '/dashboard/create-form',
        'formSetting': '/dashboard/form-setting',
        'fieldSetting': '/dashboard/field-setting',
        'gridSetting': '/dashboard/grid-setting',
        'mobileUserRegistration': '/dashboard/mobile-user-registration',
        'portalUserCreation': '/dashboard/portal-user-creation',
        'authenticator': '/dashboard/authenticator'
      };
      const route = routeMap[item.action];
      if (route) {
        this.router.navigate([route]);
      }
    }
    if (item.path) {
      this.router.navigate(['/dashboard', item.path]);
    }
    this.closeMenu();
  }
}
