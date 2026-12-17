import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CompanySettingsService } from '../../services/company-settings.service';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-privacy-policy',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <!-- Backdrop -->
    <div class="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" (click)="onBackdropClick($event)">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center">
              <mat-icon class="text-blue-600" style="font-size:20px;width:20px;height:20px;line-height:20px;">privacy_tip</mat-icon>
            </div>
            <h2 class="text-xl font-bold text-gray-800">Privacy Policy</h2>
          </div>
          <button (click)="close.emit()" class="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition">
            <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">close</mat-icon>
          </button>
        </div>

        <!-- Content -->
        <div class="overflow-y-auto px-6 py-5 text-gray-700 text-sm leading-relaxed space-y-5">
          <p class="text-xs text-gray-400">Last updated: April 11, 2026</p>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">1. Introduction</h3>
            <p>Welcome to <strong>LiveGen Forms</strong> ("we", "our", or "us"). We are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">2. Information We Collect</h3>
            <p>We may collect the following types of information:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li><strong>Personal Identification Information:</strong> Name, email address, phone number, and other details you provide during registration.</li>
              <li><strong>Usage Data:</strong> Information about how you interact with the platform, including pages visited, forms created, and actions performed.</li>
              <li><strong>Device & Technical Data:</strong> IP address, browser type, operating system, and access times.</li>
              <li><strong>Form Data:</strong> Data entered into or submitted through forms you create or fill out on our platform.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">3. How We Use Your Information</h3>
            <ul class="list-disc pl-5 space-y-1">
              <li>To provide, operate, and maintain our services.</li>
              <li>To improve, personalize, and expand our platform.</li>
              <li>To communicate with you, including for customer support and updates.</li>
              <li>To process transactions and manage your account.</li>
              <li>To comply with legal obligations.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">4. Sharing Your Information</h3>
            <p>We do not sell, trade, or rent your personal information to third parties. We may share data with:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li><strong>Service Providers:</strong> Trusted third parties who assist us in operating our platform under strict confidentiality agreements.</li>
              <li><strong>Legal Authorities:</strong> When required by law or to protect our rights.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">5. Data Retention</h3>
            <p>We retain your personal data only for as long as necessary to fulfil the purposes outlined in this policy, or as required by law. You may request deletion of your data at any time by contacting us.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">6. Data Security</h3>
            <p>We implement industry-standard security measures including encryption, secure servers, and access controls. However, no method of transmission over the internet is 100% secure. We encourage you to use strong passwords and keep your login credentials confidential.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">7. Your Rights</h3>
            <p>You have the right to:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li>Access the personal data we hold about you.</li>
              <li>Request correction of inaccurate data.</li>
              <li>Request deletion of your data.</li>
              <li>Withdraw consent at any time (where processing is based on consent).</li>
              <li>Lodge a complaint with a supervisory authority.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">8. Third-Party Links</h3>
            <p>Our platform may contain links to third-party websites. We are not responsible for the privacy practices of those sites and encourage you to review their privacy policies.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">9. Changes to This Policy</h3>
            <p>We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated date. Continued use of the platform after changes constitutes acceptance of the revised policy.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">10. Contact Us</h3>
            <p>If you have questions about this Privacy Policy, please contact us at:</p>
            <p *ngIf="supportMail" class="mt-1">            <strong>Email:</strong> {{ supportMail }}</p>
                        <p *ngIf="supportContact"><strong>Phone:</strong> {{ supportContact }}</p>
                        <p *ngIf="officeAddress"><strong>Address:</strong> {{ officeAddress }}</p>
          </section>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 border-t border-gray-200 flex justify-end flex-shrink-0">
          <button (click)="close.emit()" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition">
            Close
          </button>
        </div>
      </div>
    </div>
  `
})
export class PrivacyPolicyComponent {
  @Output() close = new EventEmitter<void>();
  private readonly company = inject(CompanySettingsService);
  get supportMail(): string { return this.company.currentBranding?.supportMail?.trim() || ''; }
  get supportContact(): string { return this.company.currentBranding?.supportContact?.trim() || ''; }
  get officeAddress(): string { return this.company.currentBranding?.officeAddress?.trim() || ''; }

  onBackdropClick(event: MouseEvent) {
    this.close.emit();
  }
}
