import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { EnvService } from './EnvService';
import { AuthService } from './AuthService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';


@Injectable({
  providedIn: 'root',
})
export class FormGenerationService {
      constructor(
        private authService: AuthService,
        private envService: EnvService,
        private http: HttpClient,
        private utilityHelperService: UtilityHelperService
    ) { }
  
  GetTablePipeFilterData(formCode: string): Promise<any[]> {
        return new Promise((resolve, reject) => {

            // Obtain JWT token headers
            const headers = this.authService.getJwtToken();
            // Construct the URL
            const url = `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridColumnsList/${formCode}`;
            // Make the HTTP GET request with headers

            this.http.get<any[]>(url, { headers }).subscribe({
                next: (data: any) => {
                    console.log('Form list fetched successfully:', data);
                    debugger;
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
}
