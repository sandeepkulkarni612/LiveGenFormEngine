import { Injectable } from '@angular/core';
import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { UtilityHelperService } from '../utils/UtilityHelper.service';
import { AuthService } from './AuthService';



@Injectable({
  providedIn: 'root'
})
export class FormGridSettingService {

  constructor(
    private authService: AuthService,  private envService: EnvService,
    private http: HttpClient,  private utilityHelperService: UtilityHelperService ) { }

  GetFormGridDataSettingsList(formCode: string): Promise<any[]> {
    return new Promise((resolve, reject) => {

      // Obtain JWT token headers
      const headers = this.authService.getJwtToken();
      // Construct the URL
      const url = `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridColumnsList/${formCode}`;
      // Make the HTTP GET request with headers

      this.http.get<any[]>(url, { headers }).subscribe({
        next: (data: any) => {
         console.log('Form Grid list fetched successfully:', data);
         var camelCaseData = this.utilityHelperService.toCamelCaseKeys(data);
         resolve(camelCaseData);
        },
        error: (err) => {
          console.error('Error fetching form list', err);
          reject(err);
        }
      });
    });
  }

  GetFormGridInformationForGridSettingView(formCode: string): Promise<any[]> {
    return new Promise((resolve, reject) => {

      // Obtain JWT token headers
      const headers = this.authService.getJwtToken();
      // Construct the URL
      const url = `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridInformationForGridSettingView/${formCode}`;
      // Make the HTTP GET request with headers

      this.http.get<any[]>(url, { headers }).subscribe({
        next: (data: any) => {
         console.log('Form Field list fetched successfully:', data);
         var camelCaseData = this.utilityHelperService.toCamelCaseKeys(data);
         debugger;
         resolve(camelCaseData);
        },
        error: (err) => {
          console.error('Error fetching form list', err);
          reject(err);
        }
      });
    });
  }
}


