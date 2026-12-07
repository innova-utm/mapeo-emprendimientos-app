import type { Routes } from '@angular/router';

import { tabsRoutes } from './tabs/tabs.routes';

export const routes: Routes = [
  ...tabsRoutes,
  {
    path: 'emprendimiento/:slugOrId',
    loadComponent: () =>
      import('./emprendimiento/emprendimiento-detalle.page').then(
        (m) => m.EmprendimientoDetallePage,
      ),
  },
  {
    path: 'auth',
    loadComponent: () => import('./auth/auth.page').then((m) => m.AuthPage),
  },
  { path: '', redirectTo: 'tabs/explorar', pathMatch: 'full' },
  { path: '**', redirectTo: 'tabs/explorar' },
];
