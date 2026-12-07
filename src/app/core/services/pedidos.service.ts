import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { type Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CrearPedidoDto,
  EstadoPedido,
  PaginatedPedidosDto,
  PedidoCreadoResponseDto,
  PedidoResponseDto,
} from '../models/bloque3.models';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pedidos`;

  /** Caché en memoria de enlaces WhatsApp devueltos al crear un pedido. */
  private readonly whatsappByPedidoId = signal<Record<string, string>>({});

  crearPedidos(dto: CrearPedidoDto): Observable<PedidoCreadoResponseDto[]> {
    return this.http.post<PedidoCreadoResponseDto[]>(this.baseUrl, dto).pipe(
      tap((creados) => {
        if (!Array.isArray(creados) || creados.length === 0) return;
        this.whatsappByPedidoId.update((prev) => {
          const next = { ...prev };
          for (const p of creados) {
            if (p.id && p.whatsappUrl) next[p.id] = p.whatsappUrl;
          }
          return next;
        });
      }),
    );
  }

  misPedidos(options?: {
    page?: number;
    limit?: number;
    estado?: EstadoPedido;
  }): Observable<PaginatedPedidosDto> {
    let params = new HttpParams()
      .set('page', String(options?.page ?? 1))
      .set('limit', String(options?.limit ?? 12));
    if (options?.estado) {
      params = params.set('estado', options.estado);
    }
    return this.http.get<PaginatedPedidosDto>(`${this.baseUrl}/mis-pedidos`, { params });
  }

  obtenerDetalle(pedidoId: string): Observable<PedidoResponseDto> {
    return this.http.get<PedidoResponseDto>(`${this.baseUrl}/${pedidoId}`);
  }

  confirmarRecepcion(pedidoId: string): Observable<PedidoResponseDto> {
    return this.http.patch<PedidoResponseDto>(`${this.baseUrl}/${pedidoId}/confirmar-recepcion`, {});
  }

  getCachedWhatsappUrl(pedidoId: string): string | null {
    return this.whatsappByPedidoId()[pedidoId] ?? null;
  }
}
