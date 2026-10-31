import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

@Injectable({
  providedIn: 'root'
})
export class LiveMeetingService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  getSettings(): Promise<Record<string, boolean>> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/LiveMeeting/GetSettings`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const features = camelData?.apiData?.features;
          resolve(this.normalizeFeatures(features));
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  saveSettings(features: Record<string, boolean>): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/LiveMeeting/SaveSettings`;

      this.http.post<any>(url, { features }, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  private normalizeFeatures(raw: any): Record<string, boolean> {
    const normalized: Record<string, boolean> = {};
    if (!raw || typeof raw !== 'object') {
      return normalized;
    }

    Object.keys(raw).forEach((key) => {
      normalized[key] = raw[key] === true;
    });

    return normalized;
  }
}


