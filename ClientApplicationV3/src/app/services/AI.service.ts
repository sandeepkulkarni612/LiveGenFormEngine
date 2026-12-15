import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { EnvService } from './EnvService';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SuggestFieldInfo {
  name: string;
  label: string;
  type: string;
  optionItems?: { text: string; value: any }[];
}

export interface AIValidationResult {
  isValid: boolean;
  issues: { field: string; message: string }[];
  suggestions?: string;
}

export interface GridCommandResult {
  intent: 'insert' | 'edit' | 'delete' | 'showDocuments' | 'search' | 'unknown';
  message: string;
  fieldValues?: Record<string, any>;
  matchCriteria?: Record<string, any>;
  matchedRecordId?: string;
  fieldName?: string;
  searchQuery?: string;
}

export interface AIDocumentRequest {
  prompt: string;
  documentType?: string;
  tone?: string;
  includeHeadings?: boolean;
  maxWords?: number;
  outputFormat?: 'txt' | 'md' | 'pdf' | 'docx';
}

export interface AIDocumentResult {
  title: string;
  fileName: string;
  content: string;
  outputFormat: 'txt' | 'md' | 'pdf' | 'docx';
}

export interface AIEditDocumentRequest {
  content: string;
  instruction: string;
  tone?: string;
  maxWords?: number;
  outputFormat?: 'txt' | 'md' | 'pdf' | 'docx';
}

export interface AITrainerReviewedPair {
  id: string;
  prompt: string;
  schema: Record<string, any>;
}

export interface AITrainerState {
  currentIndex: number;
  reviewedPairs: AITrainerReviewedPair[];
}

@Injectable({ providedIn: 'root' })
export class AIService {
  private get base() {
    return `${this.env.siteUrl}/api/AI`;
  }

  constructor(private http: HttpClient, private env: EnvService) {}

  /** Generate a new form schema, or modify an existing one when existingSchema is provided */
  generateForm(description: string, existingSchema?: any): Promise<any> {
    const headers = this.env.getJwtToken();
    const body: any = { description };
    if (existingSchema) body.existingSchema = existingSchema;
    return firstValueFrom(
      this.http.post(`${this.base}/generate-form`, body, { headers })
    );
  }

  getTrainerState(): Promise<AITrainerState> {
    return firstValueFrom(
      this.http.get<AITrainerState>(
        `${this.env.siteUrl}/api/AIFormTrainer/state`,
        { headers: this.env.getJwtToken() }
      )
    );
  }

  saveTrainerProgress(currentIndex: number): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(
        `${this.env.siteUrl}/api/AIFormTrainer/progress`,
        { currentIndex },
        { headers: this.env.getJwtToken() }
      )
    );
  }

  saveTrainerReviewedPair(
    pair: AITrainerReviewedPair,
    currentIndex: number
  ): Promise<AITrainerReviewedPair> {
    return firstValueFrom(
      this.http.put<AITrainerReviewedPair>(
        `${this.env.siteUrl}/api/AIFormTrainer/reviewed-pairs/${encodeURIComponent(pair.id)}`,
        { prompt: pair.prompt, schema: pair.schema, currentIndex },
        { headers: this.env.getJwtToken() }
      )
    );
  }

  /** Suggest values for empty fields based on filled data */
  suggestValues(
    filledData: Record<string, any>,
    fields: SuggestFieldInfo[]
  ): Promise<Record<string, any>> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<Record<string, any>>(
        `${this.base}/suggest-values`,
        { filledData, fields },
        { headers }
      )
    );
  }

  /** AI-powered smart validation */
  validateForm(
    formData: Record<string, any>,
    formTitle?: string
  ): Promise<AIValidationResult> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<AIValidationResult>(
        `${this.base}/validate-form`,
        { formData, formTitle },
        { headers }
      )
    );
  }

  /** Chat with the AI assistant */
  chat(userMessage: string, history: ChatMessage[]): Promise<{ reply: string }> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<{ reply: string }>(
        `${this.base}/chat`,
        { userMessage, history },
        { headers }
      )
    );
  }

  /** Parse a natural-language grid command into a structured action */
  gridCommand(
    command: string,
    formTitle: string,
    schema: { fieldName: string; label: string; type: string }[],
    data: any[]
  ): Promise<GridCommandResult> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<GridCommandResult>(
        `${this.base}/grid-command`,
        { command, formTitle, schema, data: data.slice(0, 50) },
        { headers }
      )
    );
  }

  /** Generate a document from a natural-language prompt */
  generateDocument(request: AIDocumentRequest): Promise<AIDocumentResult> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<AIDocumentResult>(`${this.base}/generate-document`, request, { headers })
    );
  }

  /** Edit an existing document using natural-language instructions */
  editDocument(request: AIEditDocumentRequest): Promise<AIDocumentResult> {
    const headers = this.env.getJwtToken();
    return firstValueFrom(
      this.http.post<AIDocumentResult>(`${this.base}/edit-document`, request, { headers })
    );
  }
}
