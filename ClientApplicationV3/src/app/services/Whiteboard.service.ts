import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

export interface WhiteboardPayload {
  recordId?: string;
  title: string;
  boardDataJson: string;
  backgroundColor?: string;
}

export interface WhiteboardCommentPayload {
  commentText: string;
  x?: number | null;
  y?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class WhiteboardService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  listBoards(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/ListBoards`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  getBoard(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/GetBoard/${recordId}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(camelData?.apiData ?? null);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  saveBoard(payload: WhiteboardPayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/SaveBoard`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteBoard(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/DeleteBoard/${recordId}`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  listComments(recordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/ListComments/${recordId}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  addComment(recordId: string, payload: WhiteboardCommentPayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Whiteboard/AddComment/${recordId}`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  uploadFilesForBoard(recordId: string, files: File[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      if (!recordId || !files?.length) {
        resolve([]);
        return;
      }

      const headers = this.authService.getJwtToken();
      const formCode = 'WHITEBOARD';
      const userEmail = localStorage.getItem('userEmail') || '';
      const url = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;

      const uploads = files.map(file => new Promise<any>((innerResolve, innerReject) => {
        const formData = new FormData();
        formData.append('file', file, file.name);
        formData.append('FormCode', formCode);
        formData.append('UserEmail', userEmail);
        formData.append('RecordId', recordId);
        formData.append('FileUploadColumnName', `whiteboard_${recordId}`);
        formData.append('RecordGuid', recordId);

        this.http.post<any>(url, formData, { headers }).subscribe({
          next: (data: any) => innerResolve(this.utilityHelperService.toCamelCaseKeys(data)),
          error: (error: unknown) => innerReject(error)
        });
      }));

      Promise.all(uploads).then(resolve).catch(reject);
    });
  }

  getFilesForBoard(recordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const formCode = 'WHITEBOARD';
      const formName = 'Whiteboard';
      const columnName = `whiteboard_${recordId}`;
      const url = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/${encodeURIComponent(formCode)}/${encodeURIComponent(formName)}/${encodeURIComponent(recordId)}/${encodeURIComponent(columnName)}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const list = Array.isArray(data?.apiData) ? data.apiData : [];
          resolve(list.map((item: any) => this.utilityHelperService.toCamelCaseKeys(item)));
        },
        error: (error: unknown) => reject(error)
      });
    });
  }
}


