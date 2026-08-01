import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { TopNavbarComponent } from './components/top-navbar.component';
import { LeftSidebarComponent } from './components/left-sidebar.component';
import { FooterComponent } from './components/footer.component';
import { SidebarStateService } from '../services/SidebarState.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
//import { DynamicFormComponent } from "../pages/form-builder/dynamic-form/dynamic-form.component";

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, TopNavbarComponent, LeftSidebarComponent, FooterComponent,],
  template: `
    <div class="flex flex-col h-screen bg-gray-50">
      <!-- Top Navbar (fixed) -->
      <app-top-navbar></app-top-navbar>

      <!-- Main Content Area: pt-16 to clear fixed navbar -->
      <div class="flex flex-1 overflow-hidden pt-16">
        <!-- Left Sidebar -->
        <app-left-sidebar></app-left-sidebar>

        <!-- Main Content: margin tracks sidebar width -->
        <div class="flex-1 flex flex-col overflow-hidden transition-all duration-300"
             [ngClass]="sidebarCollapsed ? 'ml-14' : 'ml-64'">
          <main class="flex-1 overflow-y-auto">
            <router-outlet></router-outlet>
          </main>

          <!-- Footer -->
          <div class="shrink-0">
            <app-footer></app-footer>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  sidebarCollapsed = false;
  private destroy$ = new Subject<void>();

  constructor(
    private sidebarState: SidebarStateService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.sidebarState.isCollapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.sidebarCollapsed = collapsed;
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
