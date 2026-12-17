import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CompanySettingsService } from '../../services/company-settings.service';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-cookie-policy',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <!-- Backdrop -->
    <div class="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" (click)="onBackdropClick($event)">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center">
              <mat-icon class="text-amber-600" style="font-size:20px;width:20px;height:20px;line-height:20px;">cookie</mat-icon>
            </div>
            <h2 class="text-xl font-bold text-gray-800">Cookie Policy</h2>
          </div>
          <button (click)="close.emit()" class="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition">
            <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">close</mat-icon>
          </button>
        </div>

        <!-- Content -->
        <div class="overflow-y-auto px-6 py-5 text-gray-700 text-sm leading-relaxed space-y-5">
          <p class="text-xs text-gray-400">Last updated: April 11, 2026</p>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">1. What Are Cookies?</h3>
            <p>Cookies are small text files that are placed on your device when you visit a website. They are widely used to make websites work efficiently and to provide information to the website owners. Cookies help us remember your preferences and improve your experience on our platform.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">2. Types of Cookies We Use</h3>

            <div class="mt-2 space-y-3">
              <div class="p-3 bg-blue-50 rounded-lg border border-blue-100">
                <h4 class="font-semibold text-gray-700 mb-1">Essential Cookies</h4>
                <p>These cookies are necessary for the platform to function and cannot be switched off. They are usually set in response to actions you take, such as logging in or filling out forms.</p>
              </div>
              <div class="p-3 bg-green-50 rounded-lg border border-green-100">
                <h4 class="font-semibold text-gray-700 mb-1">Performance & Analytics Cookies</h4>
                <p>These cookies help us understand how visitors interact with our platform by collecting and reporting information anonymously. This helps us improve the platform's performance and user experience.</p>
              </div>
              <div class="p-3 bg-purple-50 rounded-lg border border-purple-100">
                <h4 class="font-semibold text-gray-700 mb-1">Functional Cookies</h4>
                <p>These cookies enable the platform to provide enhanced functionality and personalization, such as remembering your language preference or login status between sessions.</p>
              </div>
              <div class="p-3 bg-amber-50 rounded-lg border border-amber-100">
                <h4 class="font-semibold text-gray-700 mb-1">Targeting / Advertising Cookies</h4>
                <p>These cookies may be set through our platform by advertising partners to build a profile of your interests. We currently do not use third-party advertising cookies on our platform.</p>
              </div>
            </div>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">3. How We Use Cookies</h3>
            <ul class="list-disc pl-5 space-y-1">
              <li>To keep you signed in during your session.</li>
              <li>To remember your preferences and settings.</li>
              <li>To monitor platform performance and detect errors.</li>
              <li>To analyze user behavior to improve our services.</li>
              <li>To ensure the security of your account and data.</li>
            </ul>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">4. Session Storage & Local Storage</h3>
            <p>In addition to cookies, we use browser <strong>session storage</strong> and <strong>local storage</strong> to store temporary data such as authentication tokens and user preferences. This data is stored locally on your device and is not transmitted to our servers independently.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">5. Third-Party Cookies</h3>
            <p>Some pages on our platform may include content from third-party services (e.g., embedded maps or analytics tools) that may set their own cookies. We have no control over these cookies. Please refer to the respective third-party privacy policies for more information.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">6. Managing Cookies</h3>
            <p>You can control and/or delete cookies at any time through your browser settings. Most browsers allow you to:</p>
            <ul class="list-disc pl-5 mt-2 space-y-1">
              <li>View what cookies are stored on your device.</li>
              <li>Delete all or specific cookies.</li>
              <li>Block cookies from specific or all websites.</li>
            </ul>
            <p class="mt-2">Please note that disabling essential cookies may affect the functionality of the platform, including your ability to log in.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">7. Cookie Retention</h3>
            <p>Session cookies are deleted when you close your browser. Persistent cookies remain on your device for a set period or until you delete them manually.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">8. Updates to This Policy</h3>
            <p>We may update this Cookie Policy from time to time to reflect changes in technology or regulations. We will notify you of significant changes by updating the date at the top of this page.</p>
          </section>

          <section>
            <h3 class="text-base font-semibold text-gray-800 mb-2">9. Contact Us</h3>
            <p>If you have questions about our use of cookies, please contact us at:</p>
            <p *ngIf="supportMail" class="mt-1">            <strong>Email:</strong> {{ supportMail }}</p>
                        <p *ngIf="supportContact"><strong>Phone:</strong> {{ supportContact }}</p>
          </section>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 border-t border-gray-200 flex justify-end flex-shrink-0">
          <button (click)="close.emit()" class="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium rounded-lg transition">
            Close
          </button>
        </div>
      </div>
    </div>
  `
})
export class CookiePolicyComponent {
  @Output() close = new EventEmitter<void>();
  private readonly company = inject(CompanySettingsService);
  get supportMail(): string { return this.company.currentBranding?.supportMail?.trim() || ''; }
  get supportContact(): string { return this.company.currentBranding?.supportContact?.trim() || ''; }

  onBackdropClick(event: MouseEvent) {
    this.close.emit();
  }
}
