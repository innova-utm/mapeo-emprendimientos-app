import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { MapaMarcadorDto, MapaUbicacionesQuery } from '../models/explorar.models';

@Injectable({ providedIn: 'root' })
export class MapaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  listarUbicaciones(query: MapaUbicacionesQuery = {}): Observable<MapaMarcadorDto[]> {
    let params = new HttpParams();
    if (query.lat != null && query.lng != null) {
      params = params.set('lat', String(query.lat)).set('lng', String(query.lng));
      if (query.radioKm != null) {
        params = params.set('radioKm', String(query.radioKm));
      }
    }
    if (query.categoriaId) params = params.set('categoriaId', query.categoriaId);
    if (query.provinciaId) params = params.set('provinciaId', query.provinciaId);
    if (query.cantonId) params = params.set('cantonId', query.cantonId);

    return this.http.get<MapaMarcadorDto[]>(`${this.baseUrl}/mapa/ubicaciones`, { params });
  }
}
