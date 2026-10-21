import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Alleen voor ingelogde admins; anders naar het inlogscherm. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.whenReady().then(() => auth.isAdmin() || router.parseUrl('/login'));
};
