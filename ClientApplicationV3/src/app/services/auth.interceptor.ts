import { HttpInterceptorFn } from '@angular/common/http';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  try {
    const isKnowledgeHubPublicArticle = req.url.includes('/api/KnowledgeHub/PublicArticle/');

    if (isKnowledgeHubPublicArticle) {
      return next(req).pipe(
        catchError(error => {
          console.error('HTTP Error in Interceptor:', error);
          return throwError(() => error);
        })
      );
    }

    // Get the auth token from localStorage (stored as "authGuard")
    const token = localStorage.getItem('authGuard');
    
    if (token) {
      // Clone the request and add the Authorization header
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    return next(req).pipe(
      catchError(error => {
        console.error('HTTP Error in Interceptor:', error);
        return throwError(() => error);
      })
    );
  } catch (error) {
    console.error('Error in Auth Interceptor:', error);
    return next(req);
  }
};
