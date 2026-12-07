import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CompradorContactoDto,
  DetallePedidoResponseDto,
  EstadoPedido,
  PaginatedPedidosDto,
  PedidoResponseDto,
} from '../models/bloque3.models';

export type {
  CompradorContactoDto,
  DetallePedidoResponseDto,
  EstadoPedido,
  PaginatedPedidosDto,
  PedidoResponseDto,
};

/** PATCH /api/v1/pedidos/{pedidoId}/estado */
export interface ActualizarEstadoPedidoDto {
  estado: EstadoPedido;
}

/**
 * Máquina de estados válida del backend (RF-PED-07):
 * nuevo -> confirmado | cancelado
 * confirmado -> preparando | cancelado
 * preparando -> entregado | cancelado
 * entregado y cancelado son estados terminales.
 */
export const TRANSICIONES_PEDIDO_VALIDAS: Record<EstadoPedido, readonly EstadoPedido[]> = {
  nuevo: ['confirmado', 'cancelado'],
  confirmado: ['preparando', 'cancelado'],
  preparando: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

export function getTransicionesValidas(estado: EstadoPedido): readonly EstadoPedido[] {
  return TRANSICIONES_PEDIDO_VALIDAS[estado] ?? [];
}

/** Construye enlace `https://wa.me/...` con el teléfono del comprador si está disponible. */
export function buildWhatsappCompradorUrl(pedido: PedidoResponseDto): string | null {
  const telefono = pedido.comprador?.telefono?.trim();
  if (!telefono) return null;
  const digits = telefono.replace(/[^\d]/g, '');
  if (!digits) return null;
  const nombre = pedido.comprador?.nombre?.trim() || 'cliente';
  const mensaje = `Hola ${nombre}, te escribimos de ${pedido.nombreEmprendimiento} por tu pedido ${pedido.codigoPedido}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(mensaje)}`;
}

@Injectable({ providedIn: 'root' })
export class PedidosVendedorService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pedidos`;

  /** GET /api/v1/pedidos/recibidos */
  listarRecibidos(options?: {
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
    return this.http.get<PaginatedPedidosDto>(`${this.baseUrl}/recibidos`, { params });
  }

  /** GET /api/v1/pedidos/{pedidoId} */
  obtenerDetalle(pedidoId: string): Observable<PedidoResponseDto> {
    return this.http.get<PedidoResponseDto>(`${this.baseUrl}/${pedidoId}`);
  }

  /** PATCH /api/v1/pedidos/{pedidoId}/estado */
  actualizarEstado(pedidoId: string, estado: EstadoPedido): Observable<PedidoResponseDto> {
    const body: ActualizarEstadoPedidoDto = { estado };
    return this.http.patch<PedidoResponseDto>(`${this.baseUrl}/${pedidoId}/estado`, body);
  }
}
