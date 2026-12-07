import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { AuthService } from './auth.service';

/**
 * Protege rutas exclusivas del rol `emprendedor` (ej. `/emprendedor/mi-tienda`).
 * Si el usuario no está autenticado redirige a `/auth`; si es consumidor redirige a `/emprendedor/registrar`.
 */
export const emprendedorGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth'], { queryParams: { redirect: state.url } });
  }

  const user = auth.currentUser();
  if (user) {
    if (user.rol === 'emprendedor') return true;
    return router.createUrlTree([user.rol === 'consumidor' ? '/emprendedor/registrar' : '/tabs/perfil']);
  }

  return auth.loadProfile().pipe(
    map((loaded) => {
      if (loaded.rol === 'emprendedor') return true;
      return router.createUrlTree([
        loaded.rol === 'consumidor' ? '/emprendedor/registrar' : '/tabs/perfil',
      ]);
    }),
    catchError(() => of(router.createUrlTree(['/tabs/perfil']))),
  );
};
