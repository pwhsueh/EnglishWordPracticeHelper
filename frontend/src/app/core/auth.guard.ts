import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Wait for the very first auth state resolution before deciding.
  if (!auth.ready()) {
    await new Promise<void>((resolve) => {
      const interval = setInterval(() => {
        if (auth.ready()) {
          clearInterval(interval);
          resolve();
        }
      }, 30);
    });
  }

  if (auth.user()) return true;
  return router.createUrlTree(['/login']);
};
