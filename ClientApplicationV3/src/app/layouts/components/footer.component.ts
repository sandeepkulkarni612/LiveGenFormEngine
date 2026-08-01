import { Component } from '@angular/core';
import { SocialLinksComponent } from './social-links.component';
import { ContactInfoComponent } from './contact-info.component';
import { CommonModule } from '@angular/common';
import { PrivacyPolicyComponent } from './privacy-policy.component';
import { TermsOfServiceComponent } from './terms-of-service.component';
import { CookiePolicyComponent } from './cookie-policy.component';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, SocialLinksComponent,],
  template: `
    <footer class="bg-gray-900 text-gray-300 border-t border-gray-800">
      <div class="w-full mx-auto px-3 pb-4 pt-0">

        <!-- Bottom Footer -->
        <app-social-links></app-social-links>

      </div>
    </footer>
  `,
  styles: []
})
export class FooterComponent {}
