import { Component, EventEmitter, Output, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

interface SettingItem {
  label: string;
  icon: string;
  path?: string;
  action?: string;
}

@Component({
  selector: 'app-settings-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative">
      <button 
        (click)="toggleMenu()"
        class="text-gray-600 hover:text-gray-800 transition" 
        title="Settings">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
        </svg>
      </button>

      <!-- Settings Dropdown -->
      <div *ngIf="isOpen" class="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50">
        <div class="px-4 py-3 border-b border-gray-200 font-semibold text-gray-800">
          Settings
        </div>
        <button
          *ngFor="let item of settingsMenu"
          (click)="handleSettingClick(item)"
          class="w-full flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-blue-50 text-sm transition text-left">
          <span class="text-lg">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </button>
      </div>
    </div>
  `,
  styles: []
})
export class SettingsMenuComponent {
  @Output() settingSelected = new EventEmitter<string>();

  isOpen = false;

  settingsMenu: SettingItem[] = [
    { label: 'Create Form', icon: '➕', action: 'createForm' },
    { label: 'Form Setting', icon: '⚙️', action: 'formSetting' },
    { label: 'Field Setting', icon: '📋', action: 'fieldSetting' },
    { label: 'Grid Setting', icon: '📊', action: 'gridSetting' }
  ];

  constructor(private router: Router, private elementRef: ElementRef) {}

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
        'gridSetting': '/dashboard/grid-setting'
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
