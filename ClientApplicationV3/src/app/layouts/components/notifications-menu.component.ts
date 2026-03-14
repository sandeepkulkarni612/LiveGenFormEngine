import { Component, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Notification {
  id: number;
  message: string;
  time: string;
  icon: string;
}

@Component({
  selector: 'app-notifications-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative">
      <button 
        (click)="toggleMenu()"
        class="relative text-gray-600 hover:text-gray-800 transition" 
        title="Notifications">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path>
        </svg>
        <span class="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full">{{ notifications.length }}</span>
      </button>

      <!-- Notifications Dropdown -->
      <div *ngIf="isOpen" class="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-xl z-50 max-h-96 overflow-y-auto">
        <div class="px-4 py-3 border-b border-gray-200 font-semibold text-gray-800">
          Notifications
        </div>
        <div *ngFor="let notification of notifications" class="px-4 py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition">
          <div class="flex gap-3">
            <span class="text-xl">{{ notification.icon }}</span>
            <div class="flex-1">
              <p class="text-sm text-gray-700">{{ notification.message }}</p>
              <p class="text-xs text-gray-500 mt-1">{{ notification.time }}</p>
            </div>
          </div>
        </div>
        <div class="px-4 py-3 text-center text-blue-600 text-sm font-medium hover:bg-gray-50 cursor-pointer">
          View All
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class NotificationsMenuComponent {
  isOpen = false;

  notifications: Notification[] = [
    { id: 1, message: 'New form submission received', time: '2 min ago', icon: '📝' },
    { id: 2, message: 'Your form has been approved', time: '1 hour ago', icon: '✅' },
    { id: 3, message: 'Field validation error updated', time: '2 hours ago', icon: '⚠️' },
    { id: 4, message: 'New user registered', time: '3 hours ago', icon: '👤' },
    { id: 5, message: 'Form export completed', time: '4 hours ago', icon: '📥' },
    { id: 6, message: 'Backup created successfully', time: '5 hours ago', icon: '💾' },
    { id: 7, message: 'Permission granted for new form', time: '6 hours ago', icon: '🔑' },
    { id: 8, message: 'API integration completed', time: '7 hours ago', icon: '🔗' },
    { id: 9, message: 'Template library updated', time: '8 hours ago', icon: '📚' },
    { id: 10, message: 'System maintenance scheduled', time: '9 hours ago', icon: '🔧' }
  ];

  toggleMenu() {
    this.isOpen = !this.isOpen;
  }

  closeMenu() {
    this.isOpen = false;
  }

  constructor(private elementRef: ElementRef) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.closeMenu();
    }
  }
}
