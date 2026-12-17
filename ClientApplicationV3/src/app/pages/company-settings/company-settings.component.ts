import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { CompanySettingsService, CompanyUpdate } from '../../services/company-settings.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

@Component({
  selector: 'app-company-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="p-8 max-w-4xl mx-auto">
     <div class="bg-white rounded-lg shadow-md p-6">
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-3xl font-bold text-gray-800">Company Details</h1>
        <a routerLink="/dashboard" aria-label="Close company details"
          class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white focus:outline-none focus:ring focus:ring-blue-300">X</a>
      </div>
      <p class="mb-6 text-sm text-gray-600">Only the company owner can update these settings.</p>
      <p *ngIf="error" role="alert" class="mb-4 rounded bg-red-50 p-3 text-red-700">{{ error }}</p>
      <p *ngIf="loading" role="status">Loading company details...</p>
      <form *ngIf="loaded" [formGroup]="form" (ngSubmit)="save()" class="space-y-5">
        <div class="grid gap-4 md:grid-cols-2">
          <label class="text-sm font-medium text-gray-700">First name <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="firstName"></label>
          <label class="text-sm font-medium text-gray-700">Last name <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="lastName"></label>
          <label class="text-sm font-medium text-gray-700">Owner email <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-sm" [value]="ownerEmail" readonly></label>
          <label class="text-sm font-medium text-gray-700">Mobile <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="mobile"></label>
          <label class="text-sm font-medium text-gray-700">Organization name <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="organizationName" required></label>
          <label class="text-sm font-medium text-gray-700">Office contact <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="officeContact"></label>
          <label class="text-sm font-medium text-gray-700">Support email <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" type="email" formControlName="supportMail"></label>
          <label class="text-sm font-medium text-gray-700">Support contact <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="supportContact"></label>
          <label class="text-sm font-medium text-gray-700">Session time (minutes) <input class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" type="number" min="1" formControlName="sessionTimeInMinute" required></label>
        </div>
        <label class="block text-sm font-medium text-gray-700">Office address <textarea class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" formControlName="officeAddress"></textarea></label>
        <div>
          <label class="block text-sm font-medium">Company logo</label>
          <div class="mt-2 flex items-start justify-between gap-6">
           <div class="min-w-0">
            <div class="flex items-center gap-3">
            <input #logoInput id="company-logo" class="hidden" type="file" accept="image/png,image/jpeg" [disabled]="saving" (change)="selectLogo($event)">
            <button type="button" (click)="logoInput.click()" [disabled]="saving || processingLogo"
              class="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12"/></svg>
              Browse...
            </button>
            <span class="text-sm text-gray-500 truncate" aria-live="polite">{{ processingLogo ? 'Processing...' : (logoFileName || 'No file selected') }}</span>
            </div>
            <p class="mt-1 text-xs text-gray-500">PNG or JPEG, up to 5 MB. Report and navigation sizes are generated automatically.</p>
            <p *ngIf="logoWarning" role="status" class="mt-2 text-sm text-amber-700">{{ logoWarning }}</p>
           </div>
           <div class="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50">
            <img *ngIf="preview || savedLogo; else noLogo" [src]="preview || savedLogo" alt="Company logo preview" class="h-20 w-20 object-contain">
            <ng-template #noLogo><span class="text-xs text-gray-400">No logo</span></ng-template>
           </div>
          </div>
        </div>
        <button type="submit" [disabled]="saving || processingLogo || form.invalid"
          class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed">
          {{ saving ? 'Saving...' : 'Save company details' }}
        </button>
      </form>
     </div>
    </div>
  `
})
export class CompanySettingsComponent implements OnInit {
  readonly form = this.fb.nonNullable.group({
    firstName: '', lastName: '', mobile: '',
    organizationName: ['', [Validators.required]],
    officeAddress: '', officeContact: '',
    supportMail: ['', [Validators.email]], supportContact: '',
    sessionTimeInMinute: [30, [Validators.required, Validators.min(1)]]
  });
  ownerEmail = '';
  loading = true;
  loaded = false;
  saving = false;
  processingLogo = false;
  error = '';
  preview: string | null = null;
  savedLogo: string | null = null;
  logoWarning = '';
  logoFileName = '';
  private logos: { reportLogo: string; navigationLogo: string } | null = null;
  private logoSelection = 0;
  private logoLoadId = 0;

  constructor(
    private readonly fb: FormBuilder,
    private readonly company: CompanySettingsService,
    private readonly changeDetector: ChangeDetectorRef,
    private readonly toastr: ToastrNotificationService
  ) {}

  ngOnInit(): void {
    this.company.getSettings().subscribe({
      next: settings => {
        this.form.patchValue(settings);
        this.ownerEmail = settings.email;
        this.loaded = true;
        this.loading = false;
        this.changeDetector.markForCheck();
        if (settings.hasLogo) this.loadSavedLogo();
      },
      error: error => {
        this.loading = false;
        this.error = this.message(error, 'Unable to load company details.');
        this.changeDetector.markForCheck();
      }
    });
  }

  async selectLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const selection = ++this.logoSelection;
    this.logos = null;
    this.preview = null;
    this.logoFileName = '';
    this.error = '';
    if (!file) { this.processingLogo = false; return; }
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.processingLogo = false;
      this.error = 'Choose a PNG or JPEG image no larger than 5 MB.';
      input.value = '';
      return;
    }
    this.processingLogo = true;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The image could not be decoded.'));
        image.src = url;
      });
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 8192 || image.naturalHeight > 8192) {
        throw new Error('Image dimensions must be between 1 and 8192 pixels.');
      }
      const resize = (size: number): string => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable in this browser.');
        const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        return canvas.toDataURL('image/png');
      };
      const reportLogo = resize(512);
      const navigationLogo = resize(64);
      if (selection === this.logoSelection) {
        this.logos = { reportLogo, navigationLogo };
        this.logoFileName = file.name;
        this.preview = navigationLogo;
      }
    } catch (error) {
      if (selection === this.logoSelection) {
        this.error = error instanceof Error ? error.message : 'Unable to process the logo.';
        input.value = '';
      }
    } finally {
      URL.revokeObjectURL(url);
      if (selection === this.logoSelection) {
        this.processingLogo = false;
        this.changeDetector.markForCheck();
      }
    }
  }

  save(): void {
    if (this.form.invalid || this.saving || this.processingLogo) return;
    this.saving = true;
    this.error = '';
    const payload: CompanyUpdate = { ...this.form.getRawValue(), ...this.logos };
    this.company.update(payload).subscribe({
      next: settings => {
        this.saving = false;
        this.logos = null;
        this.logoFileName = '';
        this.preview = null;
        this.toastr.showSuccess('Company details updated successfully.');
        this.changeDetector.markForCheck();
        this.loadSavedLogo(settings.hasLogo);
      },
      error: error => {
        this.saving = false;
        this.error = this.message(error, 'Unable to save company details.');
        this.changeDetector.markForCheck();
      }
    });
  }

  private loadSavedLogo(hasLogo = true): void {
    const loadId = ++this.logoLoadId;
    this.company.refreshBranding().subscribe({
      next: branding => {
        if (loadId !== this.logoLoadId) return;
        this.savedLogo = branding.logoDataUrl;
        this.logoWarning = hasLogo && !branding.logoDataUrl ? 'The saved logo file is unavailable. Upload a new logo.' : '';
        this.changeDetector.markForCheck();
      },
      error: error => {
        if (loadId !== this.logoLoadId) return;
        console.error('Unable to load the saved company logo:', error);
        this.logoWarning = 'Unable to load the saved logo.';
        this.changeDetector.markForCheck();
      }
    });
  }

  private message(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) return 'Only the company owner can update these settings.';
      if (typeof error.error?.detail === 'string') return error.error.detail;
    }
    return fallback;
  }
}
