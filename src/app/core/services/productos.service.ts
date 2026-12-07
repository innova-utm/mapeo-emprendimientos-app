import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  PaginatedProductosDto,
  ProductoResponseDto,
  ProductosQuery,
} from '../models/explorar.models';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  listar(query: ProductosQuery = {}): Observable<PaginatedProductosDto> {
    let params = new HttpParams();
    if (query.page != null) params = params.set('page', String(query.page));
    if (query.limit != null) params = params.set('limit', String(query.limit));
    if (query.q?.trim()) params = params.set('q', query.q.trim());
    if (query.emprendimientoId) params = params.set('emprendimientoId', query.emprendimientoId);
    if (query.categoriaId) params = params.set('categoriaId', query.categoriaId);
    if (query.precioMin != null && !Number.isNaN(query.precioMin)) {
      params = params.set('precioMin', String(query.precioMin));
    }
    if (query.precioMax != null && !Number.isNaN(query.precioMax)) {
      params = params.set('precioMax', String(query.precioMax));
    }

    return this.http.get<PaginatedProductosDto>(`${this.baseUrl}/productos`, { params });
  }

  obtenerDetalle(productoId: string): Observable<ProductoResponseDto> {
    return this.http.get<ProductoResponseDto>(
      `${this.baseUrl}/productos/${encodeURIComponent(productoId)}`,
    );
  }
}
