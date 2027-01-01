import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { EnvService } from './EnvService';

export interface AuthenticatorDevice {
  deviceId: string;
  deviceName: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface AuthenticatorLoginDetails {
  userEmail: string;
  deviceName: string;
  userAgent: string;
  ipAddress: string;
  requestedAt: string;
  expiresAt: string;
}

export interface AuthenticatorLoginStatus {
  status: 'pending' | 'approved' | 'denied' | 'cancelled' | 'expired' | 'delivery_failed' | 'consumed';
  expiresAt: string;
}

@Injectable({ providedIn: 'root' })
export class AuthenticatorService {
  private readonly baseUrl: string;

  constructor(private readonly http: HttpClient, envService: EnvService) {
    this.baseUrl = `${envService.siteUrl}/api/Authenticator`;
  }

  getVapidPublicKey(): Observable<{ publicKey: string }> {
    return this.http.get<{ publicKey: string }>(`${this.baseUrl}/vapid-public-key`);
  }

  getDevices(): Observable<AuthenticatorDevice[]> {
    return this.http.get<AuthenticatorDevice[]>(`${this.baseUrl}/devices`);
  }

  registerDevice(deviceName: string, subscription: PushSubscriptionJSON): Observable<{ deviceId: string }> {
    return this.http.post<{ deviceId: string }>(`${this.baseUrl}/devices`, {
      deviceName,
      subscription: {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys?.['p256dh'],
        auth: subscription.keys?.['auth']
      }
    });
  }

  revokeDevice(deviceId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/devices/${encodeURIComponent(deviceId)}`);
  }

  getLoginRequestDetails(challengeId: string, approvalToken: string): Observable<AuthenticatorLoginDetails> {
    return this.http.post<AuthenticatorLoginDetails>(`${this.baseUrl}/login-requests/details`, {
      challengeId,
      approvalToken
    });
  }

  decideLoginRequest(
    challengeId: string,
    approvalToken: string,
    approve: boolean,
    confirmationCode?: string
  ): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`${this.baseUrl}/login-requests/decision`, {
      challengeId,
      approvalToken,
      approve,
      confirmationCode
    });
  }

  getLoginRequestStatus(challengeId: string): Observable<AuthenticatorLoginStatus> {
    return this.http.get<AuthenticatorLoginStatus>(
      `${this.baseUrl}/login-requests/${encodeURIComponent(challengeId)}/status`
    );
  }

  completeLogin(challengeId: string): Observable<{ apiData: Record<string, unknown> }> {
    return this.http.post<{ apiData: Record<string, unknown> }>(
      `${this.baseUrl}/login-requests/complete`,
      { challengeId }
    );
  }

  cancelLoginRequest(challengeId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/login-requests/cancel`, { challengeId });
  }
}
