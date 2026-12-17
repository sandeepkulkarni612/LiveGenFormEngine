import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { EnvService } from './EnvService';

export interface CompanySettings {
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  organizationName: string;
  officeAddress: string;
  officeContact: string;
  supportMail: string;
  supportContact: string;
  sessionTimeInMinute: number;
  hasLogo: boolean;
}

export interface CompanyBranding {
  organizationName: string;
  logoDataUrl: string | null;
  supportMail?: string;
  supportContact?: string;
  officeAddress?: string;
}

export type CompanyUpdate = Omit<CompanySettings, 'email' | 'hasLogo'> & {
  reportLogo?: string;
  navigationLogo?: string;
};

@Injectable({ providedIn: 'root' })
export class CompanySettingsService {
  private readonly brandingSubject = new BehaviorSubject<CompanyBranding | null>(null);
  readonly branding$ = this.brandingSubject.asObservable();
  private readonly url: string;
  private brandingRequest = 0;

  constructor(private readonly http: HttpClient, private readonly env: EnvService) {
    this.url = `${env.siteUrl}/api/company-settings`;
  }

  get currentBranding(): CompanyBranding | null { return this.brandingSubject.value; }

  getSettings(): Observable<CompanySettings> {
    return this.http.get<CompanySettings>(this.url, { headers: this.env.getJwtToken() });
  }

  getPublicBranding(): Observable<CompanyBranding> {
    return this.http.get<CompanyBranding>(`${this.url}/public-branding`);
  }

  update(settings: CompanyUpdate): Observable<CompanySettings> {
    return this.http.put<CompanySettings>(this.url, settings, { headers: this.env.getJwtToken() });
  }

  refreshBranding(): Observable<CompanyBranding> {
    const request = ++this.brandingRequest;
    this.brandingSubject.next(null);
    return this.http.get<CompanyBranding>(`${this.url}/branding`, { headers: this.env.getJwtToken() })
      .pipe(tap(branding => {
        if (request === this.brandingRequest) this.brandingSubject.next(branding);
      }));
  }
}
