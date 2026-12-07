import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

const NO_REFRESH_ENDPOINTS = /\/auth\/(login|registro|refresh|solicitar-codigo)(\?|$)/;

const withBearer = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  const auth = inject(AuthService);
  const isAuthEndpoint = NO_REFRESH_ENDPOINTS.test(req.url);
  const token = auth.accessToken;
  const sentToken = !!token && !isAuthEndpoint;
  const outgoing = sentToken ? withBearer(req, token) : req;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      const is401 = error instanceof HttpErrorResponse && error.status === 401;
      if (!is401 || isAuthEndpoint || !sentToken || !auth.hasRefreshToken) {
        return throwError(() => error);
      }
      // Renueva una sola vez y reintenta; si falla, cierra sesión.
      return auth.refresh().pipe(
        switchMap((tokens) => next(withBearer(req, tokens.accessToken))),
        catchError((refreshError: unknown) => {
          auth.logout();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};

