import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  EmprendimientoDetalleDto,
  EmprendimientosQuery,
  PaginatedEmprendimientosDto,
  PaginatedResenasDto,
} from '../models/explorar.models';

@Injectable({ providedIn: 'root' })
export class EmprendimientosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  listar(query: EmprendimientosQuery = {}): Observable<PaginatedEmprendimientosDto> {
    let params = new HttpParams();
    if (query.page != null) params = params.set('page', String(query.page));
    if (query.limit != null) params = params.set('limit', String(query.limit));
    if (query.q?.trim()) params = params.set('q', query.q.trim());
    if (query.categoriaId) params = params.set('categoriaId', query.categoriaId);
    if (query.provinciaId) params = params.set('provinciaId', query.provinciaId);
    if (query.cantonId) params = params.set('cantonId', query.cantonId);
    if (query.orden) params = params.set('orden', query.orden);
    if (query.lat != null && query.lng != null) {
      params = params.set('lat', String(query.lat)).set('lng', String(query.lng));
    }

    return this.http.get<PaginatedEmprendimientosDto>(`${this.baseUrl}/emprendimientos`, { params });
  }

  obtenerDetalle(slugOrId: string): Observable<EmprendimientoDetalleDto> {
    return this.http.get<EmprendimientoDetalleDto>(
      `${this.baseUrl}/emprendimientos/${encodeURIComponent(slugOrId)}`,
    );
  }

  listarResenas(
    emprendimientoId: string,
    page = 1,
    limit = 10,
  ): Observable<PaginatedResenasDto> {
    const params = new HttpParams().set('page', String(page)).set('limit', String(limit));
    return this.http.get<PaginatedResenasDto>(
      `${this.baseUrl}/emprendimientos/${encodeURIComponent(emprendimientoId)}/resenas`,
      { params },
    );
  }
}
