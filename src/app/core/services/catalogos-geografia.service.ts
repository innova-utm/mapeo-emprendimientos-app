import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { type Observable, of, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CantonResponseDto,
  CategoriaCatalogoDto,
  ParroquiaResponseDto,
  ProvinciaResponseDto,
} from '../models/explorar.models';

@Injectable({ providedIn: 'root' })
export class CatalogosGeografiaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  private readonly _categoriasEmprendimiento = signal<CategoriaCatalogoDto[]>([]);
  private readonly _categoriasProducto = signal<CategoriaCatalogoDto[]>([]);
  private readonly _provincias = signal<ProvinciaResponseDto[]>([]);
  private readonly _cantonesByProvincia = signal<Record<string, CantonResponseDto[]>>({});
  private readonly _parroquiasByCanton = signal<Record<string, ParroquiaResponseDto[]>>({});

  private readonly _loadingCatEmp = signal(false);
  private readonly _loadingCatProd = signal(false);
  private readonly _loadingProvincias = signal(false);

  readonly categoriasEmprendimiento = this._categoriasEmprendimiento.asReadonly();
  readonly categoriasProducto = this._categoriasProducto.asReadonly();
  readonly provincias = this._provincias.asReadonly();
  readonly cantonesByProvincia = this._cantonesByProvincia.asReadonly();
  readonly parroquiasByCanton = this._parroquiasByCanton.asReadonly();

  loadCategoriasEmprendimiento(force = false): void {
    if (this._loadingCatEmp() || (!force && this._categoriasEmprendimiento().length > 0)) return;
    this._loadingCatEmp.set(true);
    this.http
      .get<CategoriaCatalogoDto[]>(`${this.baseUrl}/catalogos/categorias-emprendimiento`)
      .subscribe({
        next: (cats) => {
          this._categoriasEmprendimiento.set(cats.filter((c) => c.estado === 'activo'));
          this._loadingCatEmp.set(false);
        },
        error: () => {
          this._loadingCatEmp.set(false);
        },
      });
  }

  loadCategoriasProducto(force = false): void {
    if (this._loadingCatProd() || (!force && this._categoriasProducto().length > 0)) return;
    this._loadingCatProd.set(true);
    this.http
      .get<CategoriaCatalogoDto[]>(`${this.baseUrl}/catalogos/categorias-producto`)
      .subscribe({
        next: (cats) => {
          this._categoriasProducto.set(cats.filter((c) => c.estado === 'activo'));
          this._loadingCatProd.set(false);
        },
        error: () => {
          this._loadingCatProd.set(false);
        },
      });
  }

  loadProvincias(force = false): void {
    if (this._loadingProvincias() || (!force && this._provincias().length > 0)) return;
    this._loadingProvincias.set(true);
    this.http.get<ProvinciaResponseDto[]>(`${this.baseUrl}/geografia/provincias`).subscribe({
      next: (provs) => {
        this._provincias.set(provs);
        this._loadingProvincias.set(false);
      },
      error: () => {
        this._loadingProvincias.set(false);
      },
    });
  }

  getCantones(provinciaId: string): Observable<CantonResponseDto[]> {
    const cached = this._cantonesByProvincia()[provinciaId];
    if (cached) {
      return of(cached);
    }
    return this.http
      .get<CantonResponseDto[]>(`${this.baseUrl}/geografia/provincias/${provinciaId}/cantones`)
      .pipe(
        tap((cantones) => {
          this._cantonesByProvincia.update((prev) => ({
            ...prev,
            [provinciaId]: cantones,
          }));
        }),
      );
  }

  getParroquias(cantonId: string): Observable<ParroquiaResponseDto[]> {
    const cached = this._parroquiasByCanton()[cantonId];
    if (cached) {
      return of(cached);
    }
    return this.http
      .get<ParroquiaResponseDto[]>(`${this.baseUrl}/geografia/cantones/${cantonId}/parroquias`)
      .pipe(
        tap((parroquias) => {
          this._parroquiasByCanton.update((prev) => ({
            ...prev,
            [cantonId]: parroquias,
          }));
        }),
      );
  }
}
