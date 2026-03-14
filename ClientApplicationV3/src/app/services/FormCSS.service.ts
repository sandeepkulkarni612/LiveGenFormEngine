import { Injectable } from '@angular/core';
import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { HttpHeaders } from '@angular/common/http'; // Optional: if you're constructing headers manually
import { AuthService } from './AuthService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

@Injectable({
    providedIn: 'root'
})
export class FormCSSService {
    constructor(
        private authService: AuthService,
        private envService: EnvService,
        private http: HttpClient,
        private utilityHelperService: UtilityHelperService
    ) { }
    
    GetAllFormList(): Promise<any[]> {
        return new Promise((resolve, reject) => {
            debugger;
            const headers = this.authService.getJwtToken();
            const url = `${this.envService.siteUrl}/api/FormCSS/ListOfAllFormNames`;

            this.http.get<any[]>(url, { headers }).subscribe({
                next: (data: any) => {
                    console.log('Form list fetched successfully:', data);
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

    GetFormCSSControlAndLabelSettingsList(formCode: string): Promise<any[]> {
        return new Promise((resolve, reject) => {

            // Obtain JWT token headers
            const headers = this.authService.getJwtToken();
            // Construct the URL
            const url = `${this.envService.siteUrl}/api/FormCSS/GetFormDesignCssService/${formCode}`;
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

    GetFormCssGridSettingViewService(formCode: string): Promise<any[]> {
        return new Promise((resolve, reject) => {

            // Obtain JWT token headers
            const headers = this.authService.getJwtToken();
            // Construct the URL
            const url = `${this.envService.siteUrl}/api/FormCSS/GetFormCssGridSettingViewService/${formCode}`;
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


