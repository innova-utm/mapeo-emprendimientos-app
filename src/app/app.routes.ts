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
    path: 'emprendedor/productos',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/productos/mis-productos.page').then((m) => m.MisProductosPage),
  },
  {
    path: 'emprendedor/productos/nuevo',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/productos/producto-editor.page').then((m) => m.ProductoEditorPage),
  },
  {
    path: 'emprendedor/productos/:productoId',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/productos/producto-editor.page').then((m) => m.ProductoEditorPage),
  },
  {
    path: 'emprendedor/pedidos',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/pedidos/pedidos-recibidos.page').then((m) => m.PedidosRecibidosPage),
  },
  {
    path: 'emprendedor/pedidos/:pedidoId',
    canActivate: [authGuard, emprendedorGuard],
    loadComponent: () =>
      import('./emprendedor/pedidos/pedido-recibido-detalle.page').then(
        (m) => m.PedidoRecibidoDetallePage,
      ),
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
