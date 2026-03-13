import { Injectable } from '@angular/core';

import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { HttpHeaders } from '@angular/common/http'; // Optional: if you're constructing headers manually
import { AuthService } from './AuthService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';


@Injectable({
  providedIn: 'root'
})
export class FormFieldSettingService {

  constructor( private authService: AuthService, private envService: EnvService, 
              private http: HttpClient, private utilityHelperService: UtilityHelperService) { }

  GetFormFieldDataSettingsList(formCode: string): Promise<any[]> {
    return new Promise((resolve, reject) => {

      // Obtain JWT token headers
      const headers = this.authService.getJwtToken();
      // Construct the URL
      const url = `${this.envService.siteUrl}/api/FormFieldSetting/GetFormFieldInformation/${formCode}`;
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

  GetFormFieldInformationForGridSettingView(formCode: string): Promise<any[]> {
    return new Promise((resolve, reject) => {

      // Obtain JWT token headers
      const headers = this.authService.getJwtToken();
      // Construct the URL
      const url = `${this.envService.siteUrl}/api/FormFieldSetting/GetFormFieldInformationForGridSettingView/${formCode}`;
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


