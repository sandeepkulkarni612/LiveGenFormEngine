import { Injectable } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { EnvService } from './EnvService';

@Injectable({
    providedIn: 'root'
})
export class AuthService {

    constructor(private envService: EnvService) { }

      // Method to get JWT token from local storage and return headers
    getJwtToken(): HttpHeaders {
        const token = typeof localStorage !== 'undefined' ? localStorage.getItem(`${this.envService.jwtTokenKey}`) : null;
        return new HttpHeaders().set('Authorization', `Bearer ${token}`);
    }
}
