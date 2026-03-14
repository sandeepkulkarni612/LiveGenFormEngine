import { Injectable } from '@angular/core';;
import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';

@Injectable({
  providedIn: 'root'
})

export class CommonDataUpdateService {
  constructor(
    private authService: AuthService,
    private envService: EnvService,
    private http: HttpClient
  ) { }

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

      this.http.post<any>(url,  { headers }).subscribe({
        next: (data: any) => {
          debugger;
          console.log('Form list fetched successfully:', data);
           debugger;
          resolve(data.uniqueGuid);
        },
        error: (err) => {
          console.error('Error fetching form list', err);
          reject(err);
        }
      });
    });
  }

  
}
