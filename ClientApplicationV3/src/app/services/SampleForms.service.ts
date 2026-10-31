import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';

export interface SampleForm {
  formCode: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  schema: {
    fields: SampleField[];
  };
}

export interface SampleField {
  name: string;
  label: string;
  type: string;
  isRequired?: boolean;
  fields?: SampleField[];
  optionItems?: { text: string; value: string }[];
  [key: string]: unknown;
}

export interface CreateSampleForm {
  name: string;
  description: string;
  icon: string;
  schema: {
    fields: SampleField[];
  };
}

@Injectable({ providedIn: 'root' })
export class SampleFormsService {
  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
    private readonly envService: EnvService
  ) {}

  getAll(): Promise<SampleForm[]> {
    const url = `${this.envService.siteUrl}/api/SampleForms`;
    return firstValueFrom(this.http.get<SampleForm[]>(url, {
      headers: this.authService.getJwtToken()
    }));
  }

  create(form: CreateSampleForm): Promise<SampleForm> {
    const url = `${this.envService.siteUrl}/api/SampleForms`;
    return firstValueFrom(this.http.post<SampleForm>(url, form, {
      headers: this.authService.getJwtToken()
    }));
  }
}
