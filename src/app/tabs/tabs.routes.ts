import type { Routes } from '@angular/router';

// Public-First: ningún tab exige sesión. Las rutas privadas futuras usarán `authGuard`.
export const tabsRoutes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'explorar', loadComponent: () => import('./explorar/explorar.page').then((m) => m.ExplorarPage) },
      { path: 'mapa', loadComponent: () => import('./mapa/mapa.page').then((m) => m.MapaPage) },
      { path: 'carrito', loadComponent: () => import('./carrito/carrito.page').then((m) => m.CarritoPage) },
      { path: 'perfil', loadComponent: () => import('./perfil/perfil.page').then((m) => m.PerfilPage) },
      { path: '', redirectTo: 'explorar', pathMatch: 'full' },
    ],
  },
];

