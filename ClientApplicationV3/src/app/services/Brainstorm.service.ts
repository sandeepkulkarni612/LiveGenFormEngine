import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

export interface BrainstormIdeaPayload {
  recordId?: string;
  boardCode?: string;
  title: string;
  description: string;
  noteColor?: string;
  category?: string;
  tags?: string[];
  kanbanStatus?: string;
  sortOrder?: number;
  positionX?: number;
  positionY?: number;
  convertToTask?: boolean;
}

export interface BrainstormSearchPayload {
  boardCode?: string;
  query?: string;
  category?: string;
  tag?: string;
  kanbanStatus?: string;
}

@Injectable({
  providedIn: 'root'
})
export class BrainstormService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  saveIdea(payload: BrainstormIdeaPayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/SaveIdea`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  listIdeas(payload?: BrainstormSearchPayload): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/ListIdeas`;

      this.http.post<any>(url, payload ?? {}, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteIdea(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/DeleteIdea/${recordId}`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  addComment(ideaRecordId: string, commentText: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/AddComment/${ideaRecordId}`;

      this.http.post<any>(url, { ideaRecordId, commentText }, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  listComments(ideaRecordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/ListComments/${ideaRecordId}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  vote(ideaRecordId: string, upvote: boolean): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/Vote/${ideaRecordId}`;

      this.http.post<any>(url, { ideaRecordId, upvote }, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  convertToTask(ideaRecordId: string, kanbanStatus: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/ConvertToTask/${ideaRecordId}`;

      this.http.post<any>(url, { ideaRecordId, kanbanStatus }, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  listNotifications(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/ListNotifications`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  markNotificationAsRead(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/MarkNotificationAsRead/${recordId}`;

      this.http.put<any>(url, {}, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  getIdeaHistory(ideaRecordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/IdeaHistory/${ideaRecordId}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          resolve(Array.isArray(camelData?.apiData) ? camelData.apiData : []);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  exportBoard(boardCode: string): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Brainstorm/ExportBoard?boardCode=${encodeURIComponent(boardCode)}`;

      this.http.get(url, { headers, responseType: 'blob' }).subscribe({
        next: (blob: Blob) => resolve(blob),
        error: (error: unknown) => reject(error)
      });
    });
  }

  uploadFilesForIdea(recordId: string, files: File[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      if (!recordId || !files?.length) {
        resolve([]);
        return;
      }

      const headers = this.authService.getJwtToken();
      const formCode = 'BRAINSTORM';
      const formName = 'Brainstorm';
      const userEmail = localStorage.getItem('userEmail') || '';
      const url = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;

      const uploads = files.map(file => new Promise<any>((innerResolve, innerReject) => {
        const formData = new FormData();
        formData.append('file', file, file.name);
        formData.append('FormCode', formCode);
        formData.append('UserEmail', userEmail);
        formData.append('RecordId', recordId);
        formData.append('FileUploadColumnName', `brainstorm_${recordId}`);
        formData.append('RecordGuid', recordId);

        this.http.post<any>(url, formData, { headers }).subscribe({
          next: (data: any) => innerResolve(this.utilityHelperService.toCamelCaseKeys(data)),
          error: (error: unknown) => innerReject(error)
        });
      }));

      Promise.all(uploads).then(resolve).catch(reject);
    });
  }

  getFilesForIdea(recordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const formCode = 'BRAINSTORM';
      const formName = 'Brainstorm';
      const columnName = `brainstorm_${recordId}`;
      const url = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/${encodeURIComponent(formCode)}/${encodeURIComponent(formName)}/${encodeURIComponent(recordId)}/${encodeURIComponent(columnName)}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const files = Array.isArray(data?.apiData) ? data.apiData : [];
          resolve(files.map((item: any) => {
            const file = this.utilityHelperService.toCamelCaseKeys(item);
            const name = file.issueName ?? file.originalFileName ?? file.azureFileName ?? file.fileName ?? file.name ?? 'Attachment';
            const sizeValue = file.fileSize ?? file.size ?? file.contentLength ?? file.file_size ?? 0;
            const uploadedDate = file.createdAt ?? file.uploadedDate ?? file.createdDate ?? file.uploaded_date ?? file.created_date ?? file.uploadDate ?? file.uploadedOn ?? null;
            const fileType = file.contentType ?? file.type ?? file.fileType ?? file.documentType ?? file.mimeType ?? file.mime_type ?? 'N/A';
            const uploadedBy = file.createdBy ?? file.uploadedBy ?? file.uploaded_by ?? file.userEmail ?? file.user ?? '';
            return {
              recordId: String(file.recordId ?? ''),
              name: String(name),
              fileName: String(name),
              fileType: String(fileType),
              size: sizeValue ? `${(Number(sizeValue) / 1024).toFixed(2)} KB` : 'N/A',
              createdDate: uploadedDate,
              downloadLink: String(file.downloadLink ?? file.fileUrl ?? ''),
              uploadedBy: String(uploadedBy)
            };
          }));
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteFile(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DeleteDataByRecordId/${recordId}/BRAINSTORM`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }
}


