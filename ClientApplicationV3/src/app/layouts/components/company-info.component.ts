import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-company-info',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div
      class="h-20 flex items-center border-b border-slate-700/50 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 shadow-lg"
      [ngClass]="isCollapsed ? 'justify-center px-0' : 'px-4 gap-3'">
      <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg">
        <!-- Assignment/Form -->
        <!-- <mat-icon class="text-white !text-[24px] !w-6 !h-6">
          assignment
        </mat-icon> -->

        <!-- Dynamic Form -->
        <mat-icon class="text-white !text-[24px] !w-6 !h-6">
          dynamic_form
        </mat-icon>
      </div>

      <div *ngIf="!isCollapsed" class="overflow-hidden">
        <h2 class="text-lg font-bold text-white truncate">
          <span class="text-cyan-400">LiveGen &nbsp;</span> <span class="text-amber-300">Form Engine</span>
        </h2>
        <p class="text-xs text-slate-400 truncate">
          No-Code Platform for Dynamic Form Creation and Management
        </p>
      </div>
    </div>
  `,
  styles: []
})
export class CompanyInfoComponent {
  @Input() isCollapsed: boolean = false;
}
