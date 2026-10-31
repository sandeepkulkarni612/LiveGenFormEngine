  // Upload files for a sticky note
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

export interface StickyNotePayload {
  title: string;
  noteText: string;
  noteColor: string;
  isPinned: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class StickyNotesService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  listNotes(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/ListNotes`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const notes = Array.isArray(camelData?.apiData) ? camelData.apiData : [];
          resolve(notes);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  addNote(payload: StickyNotePayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/AddNote`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  updateNote(recordId: string, payload: StickyNotePayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/UpdateNote/${recordId}`;

      this.http.put<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteNote(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/DeleteNote/${recordId}`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  exportBackup(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/ExportBackup`;

      this.http.get(url, { headers, responseType: 'blob' }).subscribe({
        next: (blob: Blob) => resolve(blob),
        error: (error: unknown) => reject(error)
      });
    });
  }

  importBackup(file: File): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/ImportBackup`;

      const formData = new FormData();
      formData.append('file', file, file.name);

      this.http.post<any>(url, formData, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  sendBackupToEmail(toEmail: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/StickyNotes/SendBackupToMyEmail`;

      this.http.post<any>(url, { toEmail }, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  uploadFilesForNote(recordId: string, files: File[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      if (!recordId || !files?.length) {
        resolve([]);
        return;
      }

      const headers = this.authService.getJwtToken();
      const formCode = 'STICKY_NOTES';
      const formName = 'StickyNotes';
      const userEmail = localStorage.getItem('userEmail') || '';
      const url = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;

      const uploads = files.map(file => new Promise<any>((innerResolve, innerReject) => {
        const formData = new FormData();
        formData.append('file', file, file.name);
        formData.append('FormCode', formCode);
        formData.append('UserEmail', userEmail);
        formData.append('RecordId', recordId);
        formData.append('FileUploadColumnName', `sticky_note_${recordId}`);
        formData.append('RecordGuid', recordId);

        this.http.post<any>(url, formData, { headers }).subscribe({
          next: (data: any) => innerResolve(this.utilityHelperService.toCamelCaseKeys(data)),
          error: (error: unknown) => innerReject(error)
        });
      }));

      Promise.all(uploads).then(resolve).catch(reject);
    });
  }

  // Get files for a sticky note
  getFilesForNote(columnName: string, recordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const formCode = 'STICKY_NOTES';
      const formName = 'StickyNotes';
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
              downloadLink: String(file.downloadLink ?? file.fileUrl ?? file.downloadLink ?? ''),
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
      const url = `${this.envService.siteUrl}/api/FileUpload/DeleteDataByRecordId/${recordId}/STICKY_NOTES`;
      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }
}


