import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CompanySettingsService } from '../../services/company-settings.service';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-terms-of-service',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <!-- Backdrop -->
    <div class="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" (click)="onBackdropClick($event)">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center">
              <mat-icon class="text-green-600" style="font-size:20px;width:20px;height:20px;line-height:20px;">gavel</mat-icon>
            </div>
            <h2 class="text-xl font-bold text-gray-800">Terms of Service</h2>
          </div>
          <button (click)="close.emit()" class="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition">
            <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">close</mat-icon>
          </button>
        </div>

        <!-- Content -->
        <div class="overflow-y-auto px-6 py-5 text-gray-700 text-sm leading-relaxed space-y-5">
          <p class="text-xs text-gray-400">Last updated: April 11, 2026</p>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">1. Acceptance of Terms</h3>
            <p>By accessing or using the <strong>Dynamic Forms</strong> platform, you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using this platform.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">2. Use License</h3>
            <p>Permission is granted to use the Dynamic Forms platform for personal and commercial purposes, subject to the following restrictions:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li>You may not modify or copy the source code of the platform.</li>
              <li>You may not use the platform for any unlawful purpose or to solicit others to perform unlawful acts.</li>
              <li>You may not attempt to gain unauthorized access to any part of the service.</li>
              <li>You may not transmit malicious code, viruses, or harmful data.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">3. User Accounts</h3>
            <p>You are responsible for maintaining the confidentiality of your account credentials. You agree to:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li>Provide accurate and complete information during registration.</li>
              <li>Keep your password secure and notify us immediately of any unauthorized use.</li>
              <li>Accept responsibility for all activities that occur under your account.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">4. Content and Data</h3>
            <p>You retain ownership of all data and content you submit through the platform. By using our services, you grant us a limited, non-exclusive license to store and process your data solely to provide the service. We do not claim ownership of your content.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">5. Service Availability</h3>
            <p>We strive to maintain high availability but do not guarantee uninterrupted access. We reserve the right to modify, suspend, or discontinue any part of the service at any time with or without notice. We will not be liable for any downtime or service interruption.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">6. Intellectual Property</h3>
            <p>The Dynamic Forms platform, including its design, code, logos, and content, is the exclusive property of Dynamic Forms and protected by applicable intellectual property laws. Unauthorized use is strictly prohibited.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">7. Limitation of Liability</h3>
            <p>To the fullest extent permitted by law, Dynamic Forms shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or goodwill, arising out of or in connection with your use of the platform.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">8. Termination</h3>
            <p>We reserve the right to terminate or suspend your account at our sole discretion, without prior notice, if you violate these Terms of Service or engage in conduct that we deem harmful to the platform or other users.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">9. Governing Law</h3>
            <p>These Terms shall be governed by and construed in accordance with the laws of India. Any disputes arising under these terms shall be subject to the exclusive jurisdiction of courts located in Solapur, Maharashtra, India.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">10. Changes to Terms</h3>
            <p>We reserve the right to update these Terms at any time. Continued use of the platform following any changes constitutes your acceptance of the new terms. We encourage you to review these Terms periodically.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">11. Contact</h3>
            <p>For questions regarding these Terms, contact us at:</p>
            <p *ngIf="supportMail" class="mt-1">            <strong>Email:</strong> {{ supportMail }}</p>
                        <p *ngIf="supportContact"><strong>Phone:</strong> {{ supportContact }}</p>
          </section>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 border-t border-gray-200 flex justify-end flex-shrink-0">
          <button (click)="close.emit()" class="px-5 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition">
            Close
          </button>
        </div>
      </div>
    </div>
  `
})
export class TermsOfServiceComponent {
  @Output() close = new EventEmitter<void>();
  private readonly company = inject(CompanySettingsService);
  get supportMail(): string { return this.company.currentBranding?.supportMail?.trim() || ''; }
  get supportContact(): string { return this.company.currentBranding?.supportContact?.trim() || ''; }

  onBackdropClick(event: MouseEvent) {
    this.close.emit();
  }
}
