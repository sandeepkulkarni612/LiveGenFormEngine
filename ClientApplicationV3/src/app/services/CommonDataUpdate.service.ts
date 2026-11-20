import { Injectable } from '@angular/core';;
import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})

export class CommonDataUpdateService {
  private formCreatedSubject = new Subject<void>();
  formCreated$ = this.formCreatedSubject.asObservable();

  private formListChangedSubject = new Subject<void>();
  formListChanged$ = this.formListChangedSubject.asObservable();

  notifyFormListChanged() {
    this.formListChangedSubject.next();
  }

  constructor(
    private authService: AuthService,
    private envService: EnvService,
    private http: HttpClient
  ) { }

  async createForm(formName: string, formControlJson: any) {
    return new Promise((resolve, reject) => {
      const payload = {
        FormName: formName,
        FormDescription: formControlJson.description || '',
        UserEmail: localStorage.getItem("userEmail") || '',
        FormControlsJson: JSON.stringify(formControlJson),
  
      };

      console.log(payload);
      try {
        const headers = this.authService.getJwtToken();
        const url = `${this.envService.siteUrl}/api/Database/CreateForm`;

        this.http.post<any>(url, payload, { headers }).subscribe({
          next: (data: any) => {
            console.log('Form list fetched successfully:', data);
            this.formCreatedSubject.next();
            resolve(data);
          },
          error: (err) => {
            console.error('Error fetching form list', err);
            reject(err);
          }
        });
      } catch (e) {
        console.log('Unexpected Error:', e);
      }
    });
  }


  updateApplicationFormFieldSetting(payload: any): Promise<any> {
    return new Promise((resolve, reject) => {

      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CommonDataUpdate/UpdateApplicatinFormFieldData`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          console.log('Form list fetched successfully:', data);
          resolve(data);
        },
        error: (err) => {
          console.error('Error fetching form list', err);
          reject(err);
        }
      });
    });
  }

  GetUniqueGuid(formCode: any, columnName: any): Promise<any> {
    return new Promise((resolve, reject) => {

      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/GetUniqueGuid/${formCode}/${columnName}`;

      this.http.post<any>(url, { headers }).subscribe({
        next: (data: any) => {          console.log('Form list fetched successfully:', data);          resolve(data.uniqueGuid);
        },

        error: (err) => {
          console.error('Error fetching form list', err);
          reject(err);
        }
      });
    });
  }

  async deleteForm(formCode: string, otp: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const payload = {
        FormCode: formCode,
        UserEmail: localStorage.getItem('userEmail') || '',
        Otp: otp
      };
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Database/DeleteForm`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          console.log('Form deleted successfully:', data);
          resolve(data);
        },
        error: (err: any) => {
          console.error('Error deleting form:', err);
          reject(err);
        }
      });
    });
  }

  async sendFormUpdateOtp(formCode: string, operation: 'update' | 'delete' = 'update'): Promise<any> {
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/Database/SendFormUpdateOtp`;
    return new Promise((resolve, reject) => {
      this.http.post<any>(url, { FormCode: formCode, Operation: operation }, { headers }).subscribe({
        next: resolve,
        error: reject
      });
    });
  }

  async getFormUpdateHistory(formCode: string): Promise<any[]> {
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/Database/GetFormUpdateHistory/${encodeURIComponent(formCode)}`;
    return new Promise((resolve, reject) => {
      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const rows = Array.isArray(data?.apiData) ? data.apiData : [];
          resolve(rows.map((row: any) => ({
            recordId: row.recordId ?? row.RecordId,
            formVersion: row.formVersion ?? row.FormVersion,
            updatedBy: row.updatedByEmail ?? row.UpdatedByEmail ?? row.updatedBy ?? row.UpdatedBy,
            updatedDate: row.formUpdatedAt ?? row.FormUpdatedAt ?? row.updatedDate ?? row.UpdatedDate,
            previousFormName: row.previousFormName ?? row.PreviousFormName,
            previousFormJson: row.previousFormJson ?? row.PreviousFormJson,
            updatedFormName: row.updatedFormName ?? row.UpdatedFormName,
            updatedFormJson: row.updatedFormJson ?? row.UpdatedFormJson
          })));
        },
        error: reject
      });
    });
  }

  async updateForm(formCode: string, formName: string, formControlJson: any, otp: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const payload = {
        FormCode: formCode,
        FormName: formName,
        UserEmail: localStorage.getItem('userEmail') || '',
        Otp: otp,
        FormControlsJson: typeof formControlJson === 'string'
          ? formControlJson
          : JSON.stringify(formControlJson)
      };
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Database/UpdateForm`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          console.log('Form updated successfully:', data);
          resolve(data);
        },
        error: (err: any) => {
          console.error('Error updating form:', err);
          reject(err);
        }
      });
    });
  }

  GetAllDataTypes(): Promise<{ label: string; value: string }[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Database/GetAllDataTypes`;
      this.http.get<any[]>(url, { headers }).subscribe({
        next: (data: any[]) => {
          const mapped = (Array.isArray(data) ? data : []).map((dt: any) => ({
            label: String(dt?.SampleValue ?? dt?.sample_value ?? dt?.DataTypeName ?? dt?.data_type_name ?? ''),
            value: String(dt?.DataTypeName ?? dt?.data_type_name ?? '')
          }));
          resolve(mapped);
        },
        error: (err: any) => {
          console.error('Error fetching data types:', err);
          reject(err);
        }
      });
    });
  }

  GetAllValidationPatterns(): Promise<{ label: string; value: string }[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Database/GetAllValidationPatterns`;
      this.http.get<any[]>(url, { headers }).subscribe({
        next: (data: any[]) => {
          const mapped = (Array.isArray(data) ? data : []).map((p: any) => ({
            label: String(p?.PatternType ?? p?.pattern_type ?? ''),
            value: String(p?.Pattern ?? p?.pattern ?? '')
          }));
          resolve(mapped);
        },
        error: (err: any) => {
          console.error('Error fetching validation patterns:', err);
          reject(err);
        }
      });
    });
  }

  GetAllFormControls(): Promise<{ icon: string; type: string; label: string; groupName: string | null }[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Database/GetAllFormControls`;
      this.http.get<any[]>(url, { headers }).subscribe({
        next: (data: any[]) => {
          const mapped = (Array.isArray(data) ? data : []).map((c: any) => ({
            icon:      String(c?.Icon      ?? c?.icon      ?? ''),
            type:      String(c?.ControlValue ?? c?.control_value ?? ''),
            label:     String(c?.ControlType  ?? c?.control_type  ?? ''),
            groupName: c?.GroupName ?? c?.group_name ?? null
          }));
          resolve(mapped);
        },
        error: (err: any) => {
          console.error('Error fetching form controls:', err);
          reject(err);
        }
      });
    });
  }
}
