import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { type Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { CreateResenaDto, UpdateResenaDto } from '../models/bloque3.models';
import type { PaginatedResenasDto, ResenaResponseDto } from '../models/explorar.models';

@Injectable({ providedIn: 'root' })
export class ResenasService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Caché reactiva de reseñas propias indexadas por pedidoId. */
  private readonly byPedidoId = signal<Record<string, ResenaResponseDto>>({});

  crear(dto: CreateResenaDto): Observable<ResenaResponseDto> {
    return this.http.post<ResenaResponseDto>(`${this.api}/resenas`, dto).pipe(
      tap((resena) => this.cacheResena(resena)),
    );
  }

  actualizar(resenaId: string, dto: UpdateResenaDto): Observable<ResenaResponseDto> {
    return this.http.patch<ResenaResponseDto>(`${this.api}/resenas/${resenaId}`, dto).pipe(
      tap((resena) => this.cacheResena(resena)),
    );
  }

  listarPorEmprendimiento(
    emprendimientoId: string,
    page = 1,
    limit = 50,
  ): Observable<PaginatedResenasDto> {
    const params = new HttpParams().set('page', String(page)).set('limit', String(limit));
    return this.http.get<PaginatedResenasDto>(
      `${this.api}/emprendimientos/${emprendimientoId}/resenas`,
      { params },
    );
  }

  getCachedByPedido(pedidoId: string): ResenaResponseDto | null {
    return this.byPedidoId()[pedidoId] ?? null;
  }

  cacheResena(resena: ResenaResponseDto): void {
    this.byPedidoId.update((prev) => ({
      ...prev,
      [resena.pedidoId]: resena,
    }));
  }
}
