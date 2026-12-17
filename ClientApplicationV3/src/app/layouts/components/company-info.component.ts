import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { CompanyBranding, CompanySettingsService } from '../../services/company-settings.service';

@Component({
  selector: 'app-company-info',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div
      class="h-20 flex items-center border-b border-slate-700/50 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 shadow-lg"
      [ngClass]="isCollapsed || branding?.logoDataUrl ? 'justify-center px-0' : 'px-4 gap-3'">
      <img *ngIf="branding?.logoDataUrl" [src]="branding!.logoDataUrl" [alt]="branding!.organizationName || 'Company logo'"
        class="h-14 w-14 object-contain">

      <div *ngIf="!branding?.logoDataUrl" class="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg">
        <mat-icon class="text-white !text-[24px] !w-6 !h-6">
          dynamic_form
        </mat-icon>
      </div>

      <div *ngIf="!isCollapsed && !branding?.logoDataUrl" class="overflow-hidden">
        <h2 class="text-lg font-bold text-white truncate">
          <ng-container *ngIf="branding?.organizationName; else defaultName">{{ branding!.organizationName }}</ng-container>
          <ng-template #defaultName><span class="text-cyan-400">LiveGen &nbsp;</span> <span class="text-amber-300">Form Engine</span></ng-template>
        </h2>
        <p class="text-xs text-slate-400 truncate">
          No-Code Platform for Dynamic Form Creation and Management
        </p>
      </div>
    </div>
  `,
  styles: []
})
export class CompanyInfoComponent implements OnInit, OnDestroy {
  @Input() isCollapsed: boolean = false;
  branding: CompanyBranding | null = null;
  private readonly subscriptions = new Subscription();

  constructor(private readonly company: CompanySettingsService, private readonly changeDetector: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.subscriptions.add(this.company.branding$.subscribe(branding => {
      this.branding = branding;
      this.changeDetector.markForCheck();
    }));
    this.subscriptions.add(this.company.refreshBranding().subscribe({
      error: error => console.error('Unable to load company branding:', error)
    }));
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
