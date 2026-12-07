import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { type Observable, finalize, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  ImagenProductoResponseDto,
  PresentacionResponseDto,
  ProductoResponseDto,
} from '../models/explorar.models';

export type { ImagenProductoResponseDto, PresentacionResponseDto, ProductoResponseDto };

export type EstadoProducto = 'activo' | 'inactivo';
export type EstadoPresentacion = 'activo' | 'inactivo';

/** POST /api/v1/emprendimientos/mi-emprendimiento/productos */
export interface CreateProductoDto {
  categoriaId: string;
  nombre: string;
  descripcion?: string;
}

/** PATCH /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId} */
export interface UpdateProductoDto {
  categoriaId?: string;
  nombre?: string;
  descripcion?: string;
  estado?: EstadoProducto;
}

/** POST /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/presentaciones */
export interface CreatePresentacionDto {
  nombre: string;
  descripcion?: string;
  requiereCotizacion: boolean;
  precio?: number;
}

/** PATCH /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/presentaciones/{presentacionId} */
export interface UpdatePresentacionDto {
  nombre?: string;
  descripcion?: string;
  requiereCotizacion?: boolean;
  precio?: number;
  estado?: EstadoPresentacion;
}

@Injectable({ providedIn: 'root' })
export class MisProductosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/emprendimientos/mi-emprendimiento/productos`;

  private readonly _productos = signal<ProductoResponseDto[]>([]);
  private readonly _loading = signal(false);

  readonly productos = this._productos.asReadonly();
  readonly loading = this._loading.asReadonly();

  /** GET /api/v1/emprendimientos/mi-emprendimiento/productos (activos e inactivos) */
  listarProductos(): Observable<ProductoResponseDto[]> {
    this._loading.set(true);
    return this.http.get<ProductoResponseDto[]>(this.base).pipe(
      tap((items) => this._productos.set(items)),
      finalize(() => this._loading.set(false)),
    );
  }

  obtenerEnCache(productoId: string): ProductoResponseDto | null {
    return this._productos().find((p) => p.id === productoId) ?? null;
  }

  /** POST /api/v1/emprendimientos/mi-emprendimiento/productos */
  crearProducto(dto: CreateProductoDto): Observable<ProductoResponseDto> {
    return this.http.post<ProductoResponseDto>(this.base, dto).pipe(
      tap((creado) => {
        this._productos.update((curr) => [creado, ...curr.filter((p) => p.id !== creado.id)]);
      }),
    );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId} */
  actualizarProducto(productoId: string, dto: UpdateProductoDto): Observable<ProductoResponseDto> {
    return this.http.patch<ProductoResponseDto>(`${this.base}/${productoId}`, dto).pipe(
      tap((actualizado) => {
        this._productos.update((curr) =>
          curr.some((p) => p.id === productoId)
            ? curr.map((p) => (p.id === productoId ? actualizado : p))
            : [actualizado, ...curr],
        );
      }),
    );
  }

  /**
   * Borrado lógico / cambio de visibilidad del producto según OpenAPI (RF-CAT-03):
   * usa PATCH con `estado: 'inactivo' | 'activo'`.
   */
  cambiarEstadoProducto(
    productoId: string,
    estado: EstadoProducto,
  ): Observable<ProductoResponseDto> {
    return this.actualizarProducto(productoId, { estado });
  }

  desactivarProducto(productoId: string): Observable<ProductoResponseDto> {
    return this.cambiarEstadoProducto(productoId, 'inactivo');
  }

  /** POST /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/presentaciones */
  crearPresentacion(
    productoId: string,
    dto: CreatePresentacionDto,
  ): Observable<PresentacionResponseDto> {
    return this.http
      .post<PresentacionResponseDto>(`${this.base}/${productoId}/presentaciones`, dto)
      .pipe(
        tap((pres) => {
          this.patchLocalProducto(productoId, (p) => ({
            ...p,
            presentaciones: [...(p.presentaciones ?? []), pres],
          }));
        }),
      );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/presentaciones/{presentacionId} */
  actualizarPresentacion(
    productoId: string,
    presentacionId: string,
    dto: UpdatePresentacionDto,
  ): Observable<PresentacionResponseDto> {
    return this.http
      .patch<PresentacionResponseDto>(
        `${this.base}/${productoId}/presentaciones/${presentacionId}`,
        dto,
      )
      .pipe(
        tap((updated) => {
          this.patchLocalProducto(productoId, (p) => ({
            ...p,
            presentaciones: (p.presentaciones ?? []).map((item) =>
              item.id === presentacionId ? updated : item,
            ),
          }));
        }),
      );
  }

  /** DELETE /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/presentaciones/{presentacionId} */
  eliminarPresentacion(productoId: string, presentacionId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.base}/${productoId}/presentaciones/${presentacionId}`)
      .pipe(
        tap(() => {
          this.patchLocalProducto(productoId, (p) => ({
            ...p,
            presentaciones: (p.presentaciones ?? []).map((item) =>
              item.id === presentacionId ? { ...item, estado: 'inactivo' as const } : item,
            ),
          }));
        }),
      );
  }

  /**
   * POST /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/imagenes
   * Envía FormData sin sobreescribir Content-Type para conservar el boundary automático.
   */
  subirImagen(
    productoId: string,
    file: File | Blob,
    esPrincipal = false,
  ): Observable<ImagenProductoResponseDto> {
    const formData = new FormData();
    const filename = file instanceof File ? file.name : `producto-${Date.now()}.jpg`;
    formData.append('file', file, filename);
    formData.append('esPrincipal', String(esPrincipal));

    return this.http
      .post<ImagenProductoResponseDto>(`${this.base}/${productoId}/imagenes`, formData)
      .pipe(
        tap((img) => {
          this.patchLocalProducto(productoId, (p) => {
            const prevImgs = img.esPrincipal
              ? (p.imagenes ?? []).map((item) => ({ ...item, esPrincipal: false }))
              : (p.imagenes ?? []);
            return {
              ...p,
              imagenPrincipal: img.esPrincipal ? img.url : (p.imagenPrincipal ?? img.url),
              imagenes: [...prevImgs, img],
            };
          });
        }),
      );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/imagenes/{imagenId}/principal */
  marcarImagenPrincipal(
    productoId: string,
    imagenId: string,
  ): Observable<ImagenProductoResponseDto> {
    return this.http
      .patch<ImagenProductoResponseDto>(
        `${this.base}/${productoId}/imagenes/${imagenId}/principal`,
        {},
      )
      .pipe(
        tap((img) => {
          this.patchLocalProducto(productoId, (p) => ({
            ...p,
            imagenPrincipal: img.url,
            imagenes: (p.imagenes ?? []).map((item) => ({
              ...item,
              esPrincipal: item.id === imagenId,
            })),
          }));
        }),
      );
  }

  /** DELETE /api/v1/emprendimientos/mi-emprendimiento/productos/{productoId}/imagenes/{imagenId} */
  eliminarImagen(productoId: string, imagenId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${productoId}/imagenes/${imagenId}`).pipe(
      tap(() => {
        this.patchLocalProducto(productoId, (p) => {
          const remaining = (p.imagenes ?? []).filter((item) => item.id !== imagenId);
          const principal = remaining.find((item) => item.esPrincipal) ?? remaining[0] ?? null;
          return {
            ...p,
            imagenPrincipal: principal?.url ?? null,
            imagenes: remaining,
          };
        });
      }),
    );
  }

  clear(): void {
    this._productos.set([]);
  }

  private patchLocalProducto(
    productoId: string,
    updater: (producto: ProductoResponseDto) => ProductoResponseDto,
  ): void {
    this._productos.update((curr) =>
      curr.map((p) => (p.id === productoId ? updater(p) : p)),
    );
  }
}
