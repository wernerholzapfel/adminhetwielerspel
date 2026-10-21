import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

const NO_CACHE = {
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache',
  Expires: 'Sat, 01 Jan 2000 00:00:00 GMT',
};

/** Voegt het Firebase ID-token toe aan elke API-call en schakelt caching uit. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }
  const auth = inject(AuthService);
  return from(auth.token()).pipe(
    switchMap(token =>
      next(
        req.clone({
          setHeaders: token
            ? { ...NO_CACHE, 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
            : { ...NO_CACHE, 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
};
