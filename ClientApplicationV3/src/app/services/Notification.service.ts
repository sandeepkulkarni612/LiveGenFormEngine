import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { EnvService } from './EnvService';

export interface NotificationItem {
  record_id: string;
  notification_type: string;       // 'email_failed' | 'email_delivered' | 'document_expiry'
  notification_title: string;
  notification_message: string;
  notification_status: string;
  notification_is_read: boolean;
  notification_read_date_time: string | null;
  notification_sent_at: string | null;
  reference_table_record_id: string | null;
  form_document_table_record_id: string | null;
  email_job_record_id: string | null;
  form_code: string | null;
  form_name: string | null;
  remind_at: string | null;
  created_date: string;
  updated_date: string | null;
}

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {
  private _notifications$ = new BehaviorSubject<NotificationItem[]>([]);
  private _unreadCount$   = new BehaviorSubject<number>(0);

  readonly notifications$ = this._notifications$.asObservable();
  readonly unreadCount$   = this._unreadCount$.asObservable();

  private ws: WebSocket | null = null;
  private wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;
  private readonly wsReconnectMs = 10_000;

  constructor(private http: HttpClient, private envService: EnvService) {}

  //    public API                                                             

  /** Call once after login to load notifications and open the WS. */
  init(): void {
    this.loadAll();
    if (this.envService.notificationWsEnabled) {
      this.connectWebSocket();
    } else {
      this.startPolling();
    }
  }

  async loadAll(): Promise<void> {
    try {
      const headers = this.envService.getJwtToken();
      const res: any = await firstValueFrom(
        this.http.get(`${this.envService.siteUrl}/api/Notifications/GetAll`, { headers })
      );
      const list: NotificationItem[] = Array.isArray(res?.apiData) ? res.apiData : [];
      this._notifications$.next(list);
      this._unreadCount$.next(list.filter(n => !n.notification_is_read).length);
    } catch (err) {
      console.error('[NotificationService] loadAll failed', err);
    }
  }

  async markAsRead(notificationId: string): Promise<void> {
    try {
      const headers = this.envService.getJwtToken();
      await firstValueFrom(
        this.http.patch(
          `${this.envService.siteUrl}/api/Notifications/MarkAsRead/${notificationId}`,
          null, { headers }
        )
      );
      this.updateLocal(notificationId, n => ({ ...n, notification_is_read: true }));
    } catch (err) {
      console.error('[NotificationService] markAsRead failed', err);
    }
  }

  async markAllAsRead(): Promise<void> {
    try {
      const headers = this.envService.getJwtToken();
      await firstValueFrom(
        this.http.patch(
          `${this.envService.siteUrl}/api/Notifications/MarkAllAsRead`,
          null, { headers }
        )
      );
      const updated = this._notifications$.value.map(n => ({ ...n, notification_is_read: true }));
      this._notifications$.next(updated);
      this._unreadCount$.next(0);
    } catch (err) {
      console.error('[NotificationService] markAllAsRead failed', err);
    }
  }

  async permanentDelete(notificationId: string): Promise<void> {
    try {
      const headers = this.envService.getJwtToken();
      await firstValueFrom(
        this.http.delete(
          `${this.envService.siteUrl}/api/Notifications/PermanentDelete/${notificationId}`,
          { headers }
        )
      );
      const updated = this._notifications$.value.filter(n => n.record_id !== notificationId);
      this._notifications$.next(updated);
      this._unreadCount$.next(updated.filter(n => !n.notification_is_read).length);
    } catch (err) {
      console.error('[NotificationService] permanentDelete failed', err);
    }
  }

  async remindMe(notificationId: string, remindAt: Date): Promise<void> {
    try {
      const headers = this.envService.getJwtToken();
      await firstValueFrom(
        this.http.post(
          `${this.envService.siteUrl}/api/Notifications/RemindMe`,
          { notificationId, remindAt: remindAt.toISOString() },
          { headers }
        )
      );
      // Hide from list until remind_at arrives
      const updated = this._notifications$.value.filter(n => n.record_id !== notificationId);
      this._notifications$.next(updated);
      this._unreadCount$.next(updated.filter(n => !n.notification_is_read).length);
    } catch (err) {
      console.error('[NotificationService] remindMe failed', err);
    }
  }

  /** Fetches full email job details for the notification popup. */
  async getEmailJobDetails(emailJobRecordId: string): Promise<any | null> {
    try {
      const headers = this.envService.getJwtToken();
      const res: any = await firstValueFrom(
        this.http.get(
          `${this.envService.siteUrl}/api/Notifications/EmailJobDetails/${emailJobRecordId}`,
          { headers }
        )
      );
      return res?.apiData ?? null;
    } catch (err) {
      console.error('[NotificationService] getEmailJobDetails failed', err);
      return null;
    }
  }

  //    WebSocket                                                              

  private connectWebSocket(): void {
    if (this.destroyed) return;

    const token = typeof localStorage !== 'undefined'
      ? localStorage.getItem(this.envService.jwtTokenKey)
      : null;

    if (!token) return;

    const wsBase = this.envService.siteUrl
      .replace(/^https:\/\//, 'wss://')
      .replace(/^http:\/\//, 'ws://');
    const paths = this.getWsPathCandidates();
    const urls = paths.map(path => `${wsBase}${path}?token=${encodeURIComponent(token)}`);

    this.tryOpenWebSocket(urls, 0);
  }

  private getWsPathCandidates(): string[] {
    const configuredPath = this.normalizeWsPath(this.envService.notificationWsPath);
    const defaultPath = this.normalizeWsPath('/ws/notifications');
    const apiPrefixedPath = this.normalizeWsPath('/api/ws/notifications');

    return [configuredPath, defaultPath, apiPrefixedPath]
      .filter((path, index, all) => all.indexOf(path) === index);
  }

  private normalizeWsPath(path: string): string {
    const trimmed = (path || '').trim();
    if (!trimmed) return '/ws/notifications';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }

  private tryOpenWebSocket(urls: string[], index: number): void {
    if (this.destroyed) return;

    if (index >= urls.length) {
      // Endpoint is unavailable: fall back to polling to avoid noisy WS errors.
      this.startPolling();
      return;
    }

    const url = urls[index];

    try {
      this.ws = new WebSocket(url);
      let opened = false;

      this.ws.onopen = () => {
        opened = true;
        this.stopPolling();
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === 'notification_update') {
            // Server signals new data - reload
            this.loadAll();
          }
        } catch {
          // Ignore non-JSON payloads.
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
        if (this.destroyed) return;

        // If this endpoint never opened, try the next candidate immediately.
        if (!opened) {
          this.tryOpenWebSocket(urls, index + 1);
          return;
        }

        this.scheduleReconnect();
      };

      this.ws.onerror = () => this.ws?.close();
    } catch (err) {
      console.error('[NotificationService] WebSocket error', err);
      this.tryOpenWebSocket(urls, index + 1);
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;

    if (this.wsReconnectTimer) {
      clearTimeout(this.wsReconnectTimer);
    }

    this.wsReconnectTimer = setTimeout(() => this.connectWebSocket(), this.wsReconnectMs);
  }

  private startPolling(): void {
    if (this.pollTimer) return;
    const intervalMs = Number(this.envService.notificationPollingMs) || 30_000;
    this.pollTimer = setInterval(() => this.loadAll(), intervalMs);
  }

  private stopPolling(): void {
    if (!this.pollTimer) return;
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  //    helpers                                                                

  private updateLocal(id: string, updater: (n: NotificationItem) => NotificationItem): void {
    const updated = this._notifications$.value.map(n => n.record_id === id ? updater(n) : n);
    this._notifications$.next(updated);
    this._unreadCount$.next(updated.filter(n => !n.notification_is_read).length);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.wsReconnectTimer) clearTimeout(this.wsReconnectTimer);
    this.stopPolling();
    this.ws?.close();
  }
}



