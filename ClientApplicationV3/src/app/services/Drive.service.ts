import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface DriveTransferResponse {
  message: string;
  succeeded: string[];
  failed: { source: string; error: string }[];
}

@Injectable({ providedIn: 'root' })
export class DriveService {
  private api = `${environment.siteUrl}/api/CloudDrive`;

  constructor(private http: HttpClient) {}

  list(path: string) {
    return this.http.get<any[]>(`${this.api}/list?path=${encodeURIComponent(path)}`);
  }

  upload(path: string, file: File): Observable<any> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post(
      `${this.api}/upload?path=${encodeURIComponent(path)}`,
      form,
      { reportProgress: true, observe: 'events' }
    );
  }

  createFolder(path: string) {
    return this.http.post(`${this.api}/create-folder?path=${encodeURIComponent(path)}`, {});
  }

  delete(path: string) {
    return this.http.delete(`${this.api}/delete?path=${encodeURIComponent(path)}`);
  }

  moveToTrash(path: string) {
    return this.http.post(`${this.api}/trash?path=${encodeURIComponent(path)}`, {});
  }

  listTrash() {
    return this.http.get<any[]>(`${this.api}/list-trash`);
  }

  restore(guid: string) {
    return this.http.post(`${this.api}/restore?name=${encodeURIComponent(guid)}`, {});
  }

  emptyTrash() {
    return this.http.delete(`${this.api}/empty-trash`);
  }

  rename(oldPath: string, newPath: string) {
    return this.http.post(
      `${this.api}/rename?oldPath=${encodeURIComponent(oldPath)}&newPath=${encodeURIComponent(newPath)}`,
      {}
    );
  }

  copy(src: string, dest: string) {
    return this.http.post(
      `${this.api}/copy?source=${encodeURIComponent(src)}&destination=${encodeURIComponent(dest)}`,
      {}
    );
  }

  move(src: string, dest: string) {
    return this.http.post(
      `${this.api}/move?source=${encodeURIComponent(src)}&destination=${encodeURIComponent(dest)}`,
      {}
    );
  }

  copyBatch(sources: string[], targetFolder: string): Observable<DriveTransferResponse> {
    return this.http.post<DriveTransferResponse>(`${this.api}/copy-batch`, { sources, targetFolder });
  }

  moveBatch(sources: string[], targetFolder: string): Observable<DriveTransferResponse> {
    return this.http.post<DriveTransferResponse>(`${this.api}/move-batch`, { sources, targetFolder });
  }

  download(path: string): Observable<Blob> {
    return this.http.get(`${this.api}/download?path=${encodeURIComponent(path)}`, { responseType: 'blob' });
  }

  /**
   * Returns a preview URL including the JWT token as a query param.
   * Required because browser-native <img src>, <video src>, <iframe src>
   * cannot set the Authorization header - the server validates ?token= instead.
   */
  getPreviewUrl(path: string): string {
    const token = localStorage.getItem('authGuard') || '';
    return `${this.api}/preview?path=${encodeURIComponent(path)}&token=${encodeURIComponent(token)}`;
  }

  /** Generates a share token. Returns { token, shareUrl, expiresAt, fileName }. */
  generateShareLink(path: string, expiryHours: number = 72): Observable<any> {
    return this.http.post(
      `${this.api}/share?path=${encodeURIComponent(path)}&expiryHours=${expiryHours}`,
      {}
    );
  }

  /** Public shared-file URL (no auth). inline=true for in-browser viewing. */
  getSharedFileUrl(token: string, inline: boolean = false): string {
    return `${this.api}/shared/${token}?inline=${inline}`;
  }

  /** Returns storage stats: { usedBytes, limitBytes, usedFormatted, limitFormatted, percentUsed, breakdown }. */
  storageInfo(): Observable<any> {
    return this.http.get(`${this.api}/storage-info`);
  }
}
