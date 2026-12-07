import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { type Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import type {
  EmprendimientoFavoritoResponseDto,
  ProductoFavoritoResponseDto,
} from '../models/bloque3.models';

@Injectable({ providedIn: 'root' })
export class FavoritosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/favoritos`;

  private readonly _emprendimientos = signal<EmprendimientoFavoritoResponseDto[]>([]);
  private readonly _productos = signal<ProductoFavoritoResponseDto[]>([]);
  private readonly _loadingEmprendimientos = signal(false);
  private readonly _loadingProductos = signal(false);

  readonly emprendimientos = this._emprendimientos.asReadonly();
  readonly productos = this._productos.asReadonly();
  readonly loadingEmprendimientos = this._loadingEmprendimientos.asReadonly();
  readonly loadingProductos = this._loadingProductos.asReadonly();

  readonly emprendimientoIds = computed(
    () => new Set(this._emprendimientos().map((f) => f.emprendimientoId)),
  );

  readonly productoIds = computed(
    () => new Set(this._productos().map((f) => f.productoId)),
  );

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.syncAll();
      } else {
        this._emprendimientos.set([]);
        this._productos.set([]);
      }
    });
  }

  isEmprendimientoFavorito(emprendimientoId: string): boolean {
    return this.emprendimientoIds().has(emprendimientoId);
  }

  isProductoFavorito(productoId: string): boolean {
    return this.productoIds().has(productoId);
  }

  syncAll(): void {
    if (!this.auth.isAuthenticated()) return;
    this.loadEmprendimientos().subscribe({ error: () => undefined });
    this.loadProductos().subscribe({ error: () => undefined });
  }

  loadEmprendimientos(): Observable<EmprendimientoFavoritoResponseDto[]> {
    this._loadingEmprendimientos.set(true);
    return this.http
      .get<EmprendimientoFavoritoResponseDto[]>(`${this.baseUrl}/emprendimientos`)
      .pipe(
        tap({
          next: (items) => {
            this._emprendimientos.set(items ?? []);
            this._loadingEmprendimientos.set(false);
          },
          error: () => this._loadingEmprendimientos.set(false),
        }),
      );
  }

  loadProductos(): Observable<ProductoFavoritoResponseDto[]> {
    this._loadingProductos.set(true);
    return this.http
      .get<ProductoFavoritoResponseDto[]>(`${this.baseUrl}/productos`)
      .pipe(
        tap({
          next: (items) => {
            this._productos.set(items ?? []);
            this._loadingProductos.set(false);
          },
          error: () => this._loadingProductos.set(false),
        }),
      );
  }

  toggleEmprendimiento(emprendimientoId: string): Observable<boolean> {
    if (this.isEmprendimientoFavorito(emprendimientoId)) {
      return this.quitarEmprendimiento(emprendimientoId).pipe(map(() => false));
    }
    return this.agregarEmprendimiento(emprendimientoId).pipe(map(() => true));
  }

  agregarEmprendimiento(emprendimientoId: string): Observable<EmprendimientoFavoritoResponseDto> {
    return this.http
      .post<EmprendimientoFavoritoResponseDto>(
        `${this.baseUrl}/emprendimientos/${emprendimientoId}`,
        {},
      )
      .pipe(
        tap((fav) => {
          this._emprendimientos.update((list) => {
            const exists = list.some((f) => f.emprendimientoId === fav.emprendimientoId);
            return exists ? list : [fav, ...list];
          });
        }),
      );
  }

  quitarEmprendimiento(emprendimientoId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/emprendimientos/${emprendimientoId}`)
      .pipe(
        tap(() => {
          this._emprendimientos.update((list) =>
            list.filter((f) => f.emprendimientoId !== emprendimientoId),
          );
        }),
      );
  }

  toggleProducto(productoId: string): Observable<boolean> {
    if (this.isProductoFavorito(productoId)) {
      return this.quitarProducto(productoId).pipe(map(() => false));
    }
    return this.agregarProducto(productoId).pipe(map(() => true));
  }

  agregarProducto(productoId: string): Observable<ProductoFavoritoResponseDto> {
    return this.http
      .post<ProductoFavoritoResponseDto>(`${this.baseUrl}/productos/${productoId}`, {})
      .pipe(
        tap((fav) => {
          this._productos.update((list) => {
            const exists = list.some((f) => f.productoId === fav.productoId);
            return exists ? list : [fav, ...list];
          });
        }),
      );
  }

  quitarProducto(productoId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/productos/${productoId}`).pipe(
      tap(() => {
        this._productos.update((list) => list.filter((f) => f.productoId !== productoId));
      }),
    );
  }
}
