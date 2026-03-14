import { Injectable } from '@angular/core';

import { EnvService } from './EnvService';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';

@Injectable({
  providedIn: 'root'
})
export class MobileUsersService {

   constructor(
          private authService: AuthService,
          private envService: EnvService,
          private http: HttpClient
      ) { }
  
      getAllMobileUsersList(): Promise<any[]> {
          return new Promise((resolve, reject) => {
              debugger;
              const headers = this.authService.getJwtToken();
              const url = `${this.envService.siteUrl}/api/MobileUsers/GetListOfAllMobileUsers`;
  
              this.http.get<any[]>(url, { headers }).subscribe({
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

       getAllMobileJobsList(): Promise<any[]> {
          return new Promise((resolve, reject) => {
              debugger;
              const headers = this.authService.getJwtToken();
              const url = `${this.envService.siteUrl}/api/MobileUsers/GetListOfAllMobileJobs`;

              this.http.get<any[]>(url, { headers }).subscribe({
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
  }
  
  
  