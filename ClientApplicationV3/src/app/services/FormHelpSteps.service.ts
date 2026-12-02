import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';

export interface FormHelpStep {
  recordId: string;
  formCode: string;
  stepOrder: number;
  title: string;
  contentHtml: string;
  tips: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveFormHelpStepRequest {
  stepOrder: number;
  title: string;
  contentHtml: string;
  tips: string;
}

@Injectable({ providedIn: 'root' })
export class FormHelpStepsService {
  private readonly endpoint: string;

  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
    envService: EnvService
  ) {
    this.endpoint = `${envService.siteUrl}/api/FormHelpSteps`;
  }

  getByForm(formCode: string): Promise<FormHelpStep[]> {
    const url = `${this.endpoint}?formCode=${encodeURIComponent(formCode)}`;
    return firstValueFrom(this.http.get<FormHelpStep[]>(url, {
      headers: this.authService.getJwtToken()
    }));
  }

  create(request: SaveFormHelpStepRequest & { formCode: string }): Promise<FormHelpStep> {
    return firstValueFrom(this.http.post<FormHelpStep>(this.endpoint, request, {
      headers: this.authService.getJwtToken()
    }));
  }

  update(recordId: string, request: SaveFormHelpStepRequest): Promise<FormHelpStep> {
    const url = `${this.endpoint}/${encodeURIComponent(recordId)}`;
    return firstValueFrom(this.http.put<FormHelpStep>(url, request, {
      headers: this.authService.getJwtToken()
    }));
  }

  delete(recordId: string): Promise<void> {
    const url = `${this.endpoint}/${encodeURIComponent(recordId)}`;
    return firstValueFrom(this.http.delete<void>(url, {
      headers: this.authService.getJwtToken()
    }));
  }
}
