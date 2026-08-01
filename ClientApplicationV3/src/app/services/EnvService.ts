import { Injectable } from '@angular/core';
import { environment } from '../environments/environment';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
    providedIn: 'root'
})
export class EnvService {
    siteUrl = environment.siteUrl;
    jwtTokenKey = environment.jwtTokenKey;
    notificationWsPath = environment.notificationWsPath;
    notificationWsEnabled = environment.notificationWsEnabled;
    notificationPollingMs = environment.notificationPollingMs;

   

    getJwtToken(): HttpHeaders {
        const token = typeof localStorage !== 'undefined' ? localStorage.getItem(environment.jwtTokenKey) : null;

        return new HttpHeaders().set('Authorization', `Bearer ${token}`);
    }
}
