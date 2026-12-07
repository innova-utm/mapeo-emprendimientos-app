import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CreateReporteDto,
  PaginatedReportesDto,
  ReporteResponseDto,
} from '../models/bloque3.models';

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes`;

  crear(dto: CreateReporteDto): Observable<ReporteResponseDto> {
    return this.http.post<ReporteResponseDto>(this.baseUrl, dto);
  }

  misReportes(page = 1, limit = 12): Observable<PaginatedReportesDto> {
    const params = new HttpParams().set('page', String(page)).set('limit', String(limit));
    return this.http.get<PaginatedReportesDto>(`${this.baseUrl}/mis-reportes`, { params });
  }
}
