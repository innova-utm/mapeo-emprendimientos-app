import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CategoriaResumenDto,
  EmprendimientoDetalleDto,
  ImagenEmprendimientoResponseDto,
  RedSocialResponseDto,
  TerritorioRefDto,
  UbicacionResumenDto,
} from '../models/explorar.models';

export type {
  CategoriaResumenDto,
  EmprendimientoDetalleDto,
  ImagenEmprendimientoResponseDto,
  RedSocialResponseDto,
  TerritorioRefDto,
  UbicacionResumenDto,
};

export type EstadoEmprendimiento = 'activo' | 'inactivo' | 'suspendido';
export type EstadoEmprendimientoEditable = 'activo' | 'inactivo';
export type EstadoUbicacion = 'activo' | 'inactivo';

/** Plataformas sugeridas alineadas con el campo libre `plataforma` (maxLength 50) de OpenAPI. */
export const PLATAFORMAS_RED_SOCIAL = [
  { value: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/tu_negocio' },
  { value: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/tu_negocio' },
  { value: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@tu_negocio' },
  { value: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@tu_negocio' },
  { value: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/tu_negocio' },
  { value: 'web', label: 'Sitio web', placeholder: 'https://tunegocio.ec' },
] as const;

export type PlataformaRedSocial = (typeof PLATAFORMAS_RED_SOCIAL)[number]['value'];

/** POST /api/v1/emprendimientos */
export interface CreateEmprendimientoDto {
  categoriaId: string;
  nombre: string;
  descripcion?: string;
  historia?: string;
  telefonoWhatsapp?: string;
}

/** PATCH /api/v1/emprendimientos/mi-emprendimiento */
export interface UpdateEmprendimientoDto {
  categoriaId?: string;
  nombre?: string;
  descripcion?: string | null;
  historia?: string | null;
  telefonoWhatsapp?: string;
  estado?: EstadoEmprendimientoEditable;
}

/** POST /api/v1/emprendimientos/mi-emprendimiento/redes */
export interface CreateRedSocialDto {
  plataforma: string;
  url: string;
}

/** PATCH /api/v1/emprendimientos/mi-emprendimiento/redes/{redId} */
export interface UpdateRedSocialDto {
  plataforma?: string;
  url?: string;
}

/** POST /api/v1/emprendimientos/mi-emprendimiento/ubicaciones */
export interface CreateUbicacionDto {
  cantonId: string;
  parroquiaId?: string;
  nombreSucursal?: string;
  direccion: string;
  referencia?: string;
  horarioTexto?: string;
  latitud: number;
  longitud: number;
}

/** PATCH /api/v1/emprendimientos/mi-emprendimiento/ubicaciones/{ubicacionId} */
export interface UpdateUbicacionDto {
  cantonId?: string;
  parroquiaId?: string | null;
  nombreSucursal?: string | null;
  direccion?: string;
  referencia?: string | null;
  horarioTexto?: string | null;
  latitud?: number;
  longitud?: number;
  estado?: EstadoUbicacion;
}

/** Valida coordenadas WGS84 dentro de Ecuador (continental o Galápagos) según el contrato OpenAPI. */
export function isWithinEcuadorBounds(lat: number, lng: number): boolean {
  const continental = lat >= -5.1 && lat <= 1.5 && lng >= -81.1 && lng <= -75.1;
  const galapagos = lat >= -1.5 && lat <= 1.7 && lng >= -92.1 && lng <= -89.2;
  return continental || galapagos;
}

@Injectable({ providedIn: 'root' })
export class MiEmprendimientoService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;
  private readonly base = `${this.api}/emprendimientos/mi-emprendimiento`;

  private readonly _emprendimiento = signal<EmprendimientoDetalleDto | null>(null);
  private readonly _loading = signal(false);

  readonly emprendimiento = this._emprendimiento.asReadonly();
  readonly loading = this._loading.asReadonly();

  /** POST /api/v1/emprendimientos — Crea el emprendimiento 1:1 (requiere rol consumidor). */
  crearEmprendimiento(dto: CreateEmprendimientoDto): Observable<EmprendimientoDetalleDto> {
    return this.http
      .post<EmprendimientoDetalleDto>(`${this.api}/emprendimientos`, dto)
      .pipe(tap((emp) => this._emprendimiento.set(emp)));
  }

  /** GET /api/v1/emprendimientos/mi-emprendimiento */
  obtenerMiEmprendimiento(): Observable<EmprendimientoDetalleDto> {
    this._loading.set(true);
    return this.http.get<EmprendimientoDetalleDto>(this.base).pipe(
      tap((emp) => this._emprendimiento.set(emp)),
      finalize(() => this._loading.set(false)),
    );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento */
  actualizarMiEmprendimiento(dto: UpdateEmprendimientoDto): Observable<EmprendimientoDetalleDto> {
    return this.http
      .patch<EmprendimientoDetalleDto>(this.base, dto)
      .pipe(tap((emp) => this._emprendimiento.set(emp)));
  }

  /** POST /api/v1/emprendimientos/mi-emprendimiento/redes */
  agregarRedSocial(dto: CreateRedSocialDto): Observable<RedSocialResponseDto> {
    return this.http.post<RedSocialResponseDto>(`${this.base}/redes`, dto).pipe(
      tap((red) => {
        this._emprendimiento.update((curr) =>
          curr ? { ...curr, redesSociales: [...curr.redesSociales, red] } : curr,
        );
      }),
    );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/redes/{redId} */
  actualizarRedSocial(redId: string, dto: UpdateRedSocialDto): Observable<RedSocialResponseDto> {
    return this.http.patch<RedSocialResponseDto>(`${this.base}/redes/${redId}`, dto).pipe(
      tap((updated) => {
        this._emprendimiento.update((curr) =>
          curr
            ? {
                ...curr,
                redesSociales: curr.redesSociales.map((r) => (r.id === redId ? updated : r)),
              }
            : curr,
        );
      }),
    );
  }

  /** DELETE /api/v1/emprendimientos/mi-emprendimiento/redes/{redId} */
  eliminarRedSocial(redId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/redes/${redId}`).pipe(
      tap(() => {
        this._emprendimiento.update((curr) =>
          curr
            ? {
                ...curr,
                redesSociales: curr.redesSociales.filter((r) => r.id !== redId),
              }
            : curr,
        );
      }),
    );
  }

  /**
   * POST /api/v1/emprendimientos/mi-emprendimiento/imagenes
   * Envía FormData sin fijar Content-Type manualmente para que el navegador agregue el boundary.
   */
  subirImagen(file: File | Blob, esPrincipal = false): Observable<ImagenEmprendimientoResponseDto> {
    const formData = new FormData();
    const filename = file instanceof File ? file.name : `foto-${Date.now()}.jpg`;
    formData.append('file', file, filename);
    formData.append('esPrincipal', String(esPrincipal));

    return this.http.post<ImagenEmprendimientoResponseDto>(`${this.base}/imagenes`, formData).pipe(
      tap((img) => {
        this._emprendimiento.update((curr) => {
          if (!curr) return curr;
          const prevImagenes = img.esPrincipal
            ? curr.imagenes.map((item) => ({ ...item, esPrincipal: false }))
            : curr.imagenes;
          return {
            ...curr,
            imagenPrincipal: img.esPrincipal ? img.url : (curr.imagenPrincipal ?? img.url),
            imagenes: [...prevImagenes, img],
          };
        });
      }),
    );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/imagenes/{imagenId}/principal */
  marcarImagenPrincipal(imagenId: string): Observable<ImagenEmprendimientoResponseDto> {
    return this.http
      .patch<ImagenEmprendimientoResponseDto>(`${this.base}/imagenes/${imagenId}/principal`, {})
      .pipe(
        tap((img) => {
          this._emprendimiento.update((curr) =>
            curr
              ? {
                  ...curr,
                  imagenPrincipal: img.url,
                  imagenes: curr.imagenes.map((item) => ({
                    ...item,
                    esPrincipal: item.id === imagenId,
                  })),
                }
              : curr,
          );
        }),
      );
  }

  /** DELETE /api/v1/emprendimientos/mi-emprendimiento/imagenes/{imagenId} */
  eliminarImagen(imagenId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/imagenes/${imagenId}`).pipe(
      tap(() => {
        this._emprendimiento.update((curr) => {
          if (!curr) return curr;
          const remaining = curr.imagenes.filter((item) => item.id !== imagenId);
          const principal = remaining.find((item) => item.esPrincipal) ?? remaining[0] ?? null;
          return {
            ...curr,
            imagenPrincipal: principal?.url ?? null,
            imagenes: remaining,
          };
        });
      }),
    );
  }

  /** POST /api/v1/emprendimientos/mi-emprendimiento/ubicaciones */
  crearUbicacion(dto: CreateUbicacionDto): Observable<UbicacionResumenDto> {
    return this.http.post<UbicacionResumenDto>(`${this.base}/ubicaciones`, dto).pipe(
      tap((ubicacion) => {
        this._emprendimiento.update((curr) =>
          curr ? { ...curr, ubicaciones: [...curr.ubicaciones, ubicacion] } : curr,
        );
      }),
    );
  }

  /** PATCH /api/v1/emprendimientos/mi-emprendimiento/ubicaciones/{ubicacionId} */
  actualizarUbicacion(
    ubicacionId: string,
    dto: UpdateUbicacionDto,
  ): Observable<UbicacionResumenDto> {
    return this.http
      .patch<UbicacionResumenDto>(`${this.base}/ubicaciones/${ubicacionId}`, dto)
      .pipe(
        tap((updated) => {
          this._emprendimiento.update((curr) =>
            curr
              ? {
                  ...curr,
                  ubicaciones: curr.ubicaciones.map((u) => (u.id === ubicacionId ? updated : u)),
                }
              : curr,
          );
        }),
      );
  }

  /** DELETE /api/v1/emprendimientos/mi-emprendimiento/ubicaciones/{ubicacionId} (borrado lógico) */
  eliminarUbicacion(ubicacionId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/ubicaciones/${ubicacionId}`).pipe(
      tap(() => {
        this._emprendimiento.update((curr) =>
          curr
            ? {
                ...curr,
                ubicaciones: curr.ubicaciones.filter((u) => u.id !== ubicacionId),
              }
            : curr,
        );
      }),
    );
  }

  clear(): void {
    this._emprendimiento.set(null);
  }
}
