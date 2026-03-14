import { Component, EventEmitter, Output, HostListener, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-user-profile-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative">
      <button 
        (click)="toggleMenu()"
        class="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition" 
        title="Profile">
        <div class="w-8 h-8 bg-linear-to-r from-green-400 to-blue-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
          {{ userInitials }}
        </div>
        <span class="text-sm font-medium">{{ userName }}</span>
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path>
        </svg>
      </button>

      <!-- Dropdown Menu -->
      <div *ngIf="isOpen" class="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50">
        <a 
          href="#" 
          class="block px-4 py-2 text-gray-700 hover:bg-gray-100 text-sm" 
          (click)="navigateTo('/profile'); $event.preventDefault()">
          My Profile
        </a>
        <a 
          href="#" 
          class="block px-4 py-2 text-gray-700 hover:bg-gray-100 text-sm" 
          (click)="navigateTo('/account-settings'); $event.preventDefault()">
          Account Settings
        </a>
        <hr class="my-2">
        <button 
          (click)="onLogout()" 
          class="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 text-sm">
          Logout
        </button>
      </div>
    </div>
  `,
  styles: []
})
export class UserProfileMenuComponent {
  @Output() logout = new EventEmitter<void>();

  isOpen = false;
  userName = 'John Doe';
  userInitials = 'JD';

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

  navigateTo(path: string) {
    this.router.navigate(['/dashboard', path.substring(1)]);
    this.closeMenu();
  }

  onLogout() {
    localStorage.removeItem('authGuard');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('user');
    this.logout.emit();
    this.router.navigate(['/login']);
  }
}
