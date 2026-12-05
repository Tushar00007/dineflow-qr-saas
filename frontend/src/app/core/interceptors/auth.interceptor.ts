import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const toast = inject(ToastService);

  const token = auth.token();
  const isPublicEndpoint = req.url.includes('/api/public/') || req.url.includes('/api/auth/login');

  const authReq =
    token && !isPublicEndpoint
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        })
      : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isPublicEndpoint && auth.isLoggedIn()) {
        toast.warning('Session Expired', 'Please sign in again to continue.');
        auth.logout(true);
      }
      return throwError(() => err);
    })
  );
};
