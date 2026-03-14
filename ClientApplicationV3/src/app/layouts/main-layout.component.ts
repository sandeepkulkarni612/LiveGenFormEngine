import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { TopNavbarComponent } from './components/top-navbar.component';
import { LeftSidebarComponent } from './components/left-sidebar.component';
import { FooterComponent } from './components/footer.component';
import { DynamicFormComponent } from "../pages/form-builder/dynamic-form/dynamic-form.component";

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, TopNavbarComponent, LeftSidebarComponent, FooterComponent, DynamicFormComponent],
  template: `
    <div class="flex flex-col h-screen bg-gray-50">
      <!-- Top Navbar -->
      <app-top-navbar></app-top-navbar>

      <!-- Main Content Area -->
      <div class="flex flex-1 overflow-hidden">
        <!-- Left Sidebar -->
        <app-left-sidebar></app-left-sidebar>

        <!-- Main Content -->
        <div class="flex-1 ml-64 flex flex-col overflow-hidden">
          <main class="flex-1 overflow-auto">
            <router-outlet></router-outlet>
          </main>

          <!-- Footer -->
          <app-footer></app-footer>
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class MainLayoutComponent {}
