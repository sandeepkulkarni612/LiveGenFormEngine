import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';
import { firstValueFrom, timeout } from 'rxjs';

export interface KnowledgeHubArticlePayload {
  title: string;
  category: string;
  contentHtml: string;
  excerpt: string;
}

@Injectable({
  providedIn: 'root'
})
export class KnowledgeHubService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  listArticles(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/KnowledgeHub/ListArticles`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const articles = Array.isArray(camelData?.apiData) ? camelData.apiData : [];
          resolve(articles);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  addArticle(payload: KnowledgeHubArticlePayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/KnowledgeHub/AddArticle`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  updateArticle(recordId: string, payload: KnowledgeHubArticlePayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/KnowledgeHub/UpdateArticle/${recordId}`;

      this.http.put<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteArticle(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/KnowledgeHub/DeleteArticle/${recordId}`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  getPublicArticle(recordId: string): Promise<any> {
    return new Promise(async (resolve, reject) => {
      try {
        const url = `${this.envService.siteUrl}/api/KnowledgeHub/PublicArticle/${recordId}`;
        const data = await firstValueFrom(
          this.http.get<any>(url).pipe(timeout(15000))
        );

        const camelData = this.utilityHelperService.toCamelCaseKeys(data);
        resolve(camelData?.apiData ?? null);
      } catch (error: unknown) {
        reject(error);
      }
    });
  }

  uploadFilesForArticle(recordId: string, files: File[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      if (!recordId || !files?.length) {
        resolve([]);
        return;
      }

      const headers = this.authService.getJwtToken();
      const formCode = 'KNOWLEDGE_HUB';
      const formName = 'KnowledgeHub';
      const userEmail = localStorage.getItem('userEmail') || '';
      const url = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;

      const uploads = files.map(file => new Promise<any>((innerResolve, innerReject) => {
        const formData = new FormData();
        formData.append('file', file, file.name);
        formData.append('FormCode', formCode);
        formData.append('UserEmail', userEmail);
        formData.append('RecordId', recordId);
        formData.append('FileUploadColumnName', `knowledge_article_${recordId}`);
        formData.append('RecordGuid', recordId);

        this.http.post<any>(url, formData, { headers }).subscribe({
          next: (data: any) => innerResolve(this.utilityHelperService.toCamelCaseKeys(data)),
          error: (error: unknown) => innerReject(error)
        });
      }));

      Promise.all(uploads).then(resolve).catch(reject);
    });
  }

  getFilesForArticle(columnName: string, recordId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const formCode = 'KNOWLEDGE_HUB';
      const formName = 'KnowledgeHub';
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
      const url = `${this.envService.siteUrl}/api/FileUpload/DeleteDataByRecordId/${recordId}/KNOWLEDGE_HUB`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }
}


