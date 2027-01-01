import { ChangeDetectorRef, Component, EventEmitter, Output, HostListener, ElementRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { UserProfileStateService } from '../../services/UserProfileState.service';
import { LanguageService } from '../../services/Language.service';

@Component({
  selector: 'app-user-profile-menu',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="relative">
      <button 
        (click)="toggleMenu()"
        class="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition" 
        [title]="languageService.translate('menu.profile')">
        <!-- Profile photo if available -->
        <img
          *ngIf="userPhotoUrl"
          [src]="userPhotoUrl"
          [alt]="userName"
          class="w-8 h-8 rounded-full object-cover border border-gray-300"
        />
        <!-- Fallback: mat-icon person in a circle -->
        <div
          *ngIf="!userPhotoUrl"
          class="w-8 h-8 rounded-full flex items-center justify-center bg-gray-200 text-gray-600">
          <mat-icon style="font-size:20px;width:20px;height:20px;line-height:20px;">person</mat-icon>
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
          {{ languageService.translate('profile.myProfile') }}
        </a>
        <a 
          href="#" 
          class="block px-4 py-2 text-gray-700 hover:bg-gray-100 text-sm" 
          (click)="navigateTo('/account-settings'); $event.preventDefault()">
          {{ languageService.translate('profile.accountSettings') }}
        </a>
        <a
          href="#"
          class="block px-4 py-2 text-gray-700 hover:bg-gray-100 text-sm"
          (click)="navigateTo('/company-settings'); $event.preventDefault()">
          {{ languageService.translate('profile.companyDetails') }}
        </a>
        <hr class="my-2">
        <button 
          (click)="onLogout()" 
          class="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 text-sm">
          {{ languageService.translate('profile.logout') }}
        </button>
      </div>
    </div>
  `,
  styles: []
})
export class UserProfileMenuComponent implements OnInit, OnDestroy {
  @Output() logout = new EventEmitter<void>();

  isOpen = false;
  userName = '';
  userPhotoUrl: string | null = null;
  private subs = new Subscription();

  constructor(
    private router: Router,
    private elementRef: ElementRef,
    private profileState: UserProfileStateService,
    readonly languageService: LanguageService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.subs.add(
      this.profileState.photo$.subscribe(photo => {
        this.userPhotoUrl = photo;
        this.cdr.markForCheck();
      })
    );
    this.subs.add(
      this.profileState.name$.subscribe(name => {
        this.userName = name || localStorage.getItem('userEmail') || '';
        this.cdr.markForCheck();
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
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
