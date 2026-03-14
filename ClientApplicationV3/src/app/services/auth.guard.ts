import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    // Check if user is authenticated (authGuard token exists in localStorage)
    const token = localStorage.getItem('authGuard');
    
    console.log('[AuthGuard] Checking access for route:', state.url);
    console.log('[AuthGuard] Token present:', !!token);

    if (token) {
      // User is authenticated and has a token
      console.log('[AuthGuard] ✓ Authentication token found. Allowing access to:', state.url);
      return true;
    }

    // User is not authenticated, redirect to login
    console.warn('[AuthGuard] ✗ No authentication token found. Redirecting to login from:', state.url);
    return this.router.createUrlTree(['/login']);
  }
}
