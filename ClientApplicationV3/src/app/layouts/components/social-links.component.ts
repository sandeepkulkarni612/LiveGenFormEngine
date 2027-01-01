import { Component, ChangeDetectorRef, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { CompanySettingsService } from '../../services/company-settings.service';
import { CommonModule } from '@angular/common';
import { PrivacyPolicyComponent } from './privacy-policy.component';
import { TermsOfServiceComponent } from './terms-of-service.component';
import { CookiePolicyComponent } from './cookie-policy.component';
import { LanguageService } from '../../services/Language.service';

@Component({
  selector: 'app-social-links',
  standalone: true,
  imports: [CommonModule, PrivacyPolicyComponent, TermsOfServiceComponent, CookiePolicyComponent],
  template: `
     <!-- Bottom Footer -->
        <div class="border-t border-gray-800 pt-2 flex flex-col md:flex-row justify-between items-center text-sm text-gray-400">
       
            <!-- Contact Us - horizontal single line, left aligned -->
          <div class="flex items-center gap-3 text-sm flex-wrap">
            <!-- <span class="font-semibold text-white">Contact Us:</span> -->
            <a *ngIf="supportMail" [href]="'mailto:' + supportMail" class="flex items-center gap-1.5 hover:text-blue-400 transition">
              <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
              </svg>
              {{ supportMail }}
            </a>
            <a *ngIf="supportContact" [href]="'tel:' + supportContactHref" class="flex items-center gap-1.5 hover:text-blue-400 transition">
              <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
              </svg>
              {{ supportContact }}
            </a>
            <span class="flex items-center gap-1.5">
              <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
              </svg>
              <!-- 104, Aryanandi Nagar, Vasant Vihar Street, Puna Naka,   Solapur, India -->
                  
            <p>&copy; {{ currentYear }} <strong>{{ organizationName }} </strong>
          {{ languageService.translate('footer.allRightsReserved') }} <span class="font-semibold text-white"> {{ websiteDomain }} </span> </p>

          <div class="flex gap-3 mt-1 md:mt-0">
            <button (click)="showPrivacy = true" class="hover:text-gray-200 transition cursor-pointer">{{ languageService.translate('footer.privacyPolicy') }}</button>
            <button (click)="showTerms = true" class="hover:text-gray-200 transition cursor-pointer">{{ languageService.translate('footer.termsOfService') }}</button>
            <button (click)="showCookies = true" class="hover:text-gray-200 transition cursor-pointer">{{ languageService.translate('footer.cookiePolicy') }}</button>
          </div>
          <!-- Social Icons - right side -->
          <div class="flex items-center gap-2">

          <!-- Facebook -->
          <a href="https://www.facebook.com/livegentechnologies"
             target="_blank"
             rel="noopener noreferrer"
             class="text-gray-400 hover:text-blue-600 transition"
             title="Facebook">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12S0 5.446 0 12.073c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
            </svg>
          </a>

          <!-- X (Twitter) -->
          <a href="https://x.com/livegentech"
             target="_blank"
             rel="noopener noreferrer"
             class="text-gray-400 hover:text-black transition"
             title="X (Twitter)">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M18.901 1.153H22.58l-8.03 9.18L24 22.847h-7.406l-5.8-7.584-6.63 7.584H.48l8.59-9.82L0 1.153h7.594l5.243 6.932L18.901 1.153zM17.61 20.644h2.048L6.478 3.24H4.28L17.61 20.644z"/>
            </svg>
          </a>

          <!-- GitHub -->
          <a href="https://github.com/livegentechnologies"
             target="_blank"
             rel="noopener noreferrer"
             class="text-gray-400 hover:text-gray-900 transition"
             title="GitHub">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0C5.373 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.562 21.8 24 17.302 24 12c0-6.627-5.373-12-12-12z"/>
            </svg>
          </a>

          <!-- LinkedIn -->
          <a href="https://www.linkedin.com/company/livegentechnologies"
             target="_blank"
             rel="noopener noreferrer"
             class="text-gray-400 hover:text-blue-700 transition"
             title="LinkedIn">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.475-2.236-1.986-2.236-1.081 0-1.722.722-2.004 1.418-.103.249-.129.597-.129.946v5.441h-3.554V9.724h3.554v1.375c.427-.659 1.191-1.599 2.898-1.599 2.117 0 3.704 1.385 3.704 4.362v5.59zM5.337 9.433c-1.144 0-1.915-.759-1.915-1.71 0-.955.77-1.71 1.958-1.71 1.188 0 1.914.755 1.938 1.71 0 .951-.75 1.71-1.981 1.71zm1.946 10.019H3.39V9.724h3.893v9.728zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/>
            </svg>
          </a>

          <!-- YouTube -->
          <a href="https://www.youtube.com/@LiveGenTechnologies"
             target="_blank"
             rel="noopener noreferrer"
             class="text-gray-400 hover:text-red-600 transition"
             title="YouTube">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M23.498 6.186a2.99 2.99 0 0 0-2.104-2.116C19.548 3.5 12 3.5 12 3.5s-7.548 0-9.394.57A2.99 2.99 0 0 0 .502 6.186C0 8.05 0 12 0 12s0 3.95.502 5.814a2.99 2.99 0 0 0 2.104 2.116C4.452 20.5 12 20.5 12 20.5s7.548 0 9.394-.57a2.99 2.99 0 0 0 2.104-2.116C24 15.95 24 12 24 12s0-3.95-.502-5.814zM9.75 15.568V8.432L15.818 12 9.75 15.568z"/>
            </svg>
          </a>

        </div>

         <!-- Popups -->
    <app-privacy-policy *ngIf="showPrivacy" (close)="showPrivacy = false"></app-privacy-policy>
    <app-terms-of-service *ngIf="showTerms" (close)="showTerms = false"></app-terms-of-service>
    <app-cookie-policy *ngIf="showCookies" (close)="showCookies = false"></app-cookie-policy>
  `,
  styles: []
})
export class SocialLinksComponent implements OnInit, OnDestroy {
  currentYear = new Date().getFullYear();
  showPrivacy = false;
  showTerms = false;
  showCookies = false;
  organizationName = '';
  supportMail = '';
  supportContact = '';
  readonly websiteDomain = `https://${window.location.hostname}`;
  private subscription?: Subscription;

  constructor(
    private readonly company: CompanySettingsService,
    private readonly changeDetector: ChangeDetectorRef,
    readonly languageService: LanguageService
  ) {}

  get supportContactHref(): string {
    return this.supportContact.replace(/[^\d+]/g, '');
  }

  ngOnInit(): void {
    this.subscription = this.company.branding$.subscribe(branding => {
      if (!branding) return;
      this.organizationName = branding.organizationName?.trim() || '';
      this.supportMail = branding.supportMail?.trim() || '';
      this.supportContact = branding.supportContact?.trim() || '';
      this.changeDetector.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }
}

