import type { Routes } from '@angular/router';

import { authGuard } from './core/auth/auth.guard';
import { emprendedorGuard } from './core/auth/emprendedor.guard';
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
    path: 'emprendedor/registrar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./emprendedor/registrar/registrar-emprendimiento.page').then(
        (m) => m.RegistrarEmprendimientoPage,
      ),
  },
  {
    path: 'emprendedor/mi-tienda',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/mi-tienda/mi-tienda.page').then((m) => m.MiTiendaPage),
  },
  {
    path: 'perfil/pedidos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./perfil/pedidos/pedidos.page').then((m) => m.PedidosPage),
  },
  {
    path: 'perfil/pedidos/:pedidoId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./perfil/pedidos/pedido-detalle.page').then((m) => m.PedidoDetallePage),
  },
  {
    path: 'perfil/favoritos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./perfil/favoritos/favoritos.page').then((m) => m.FavoritosPage),
  },
  {
    path: 'perfil/reportes',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./perfil/reportes/reportes.page').then((m) => m.ReportesPage),
  },
  {
    path: 'auth',
    loadComponent: () => import('./auth/auth.page').then((m) => m.AuthPage),
  },
  { path: '', redirectTo: 'tabs/explorar', pathMatch: 'full' },
  { path: '**', redirectTo: 'tabs/explorar' },
];
