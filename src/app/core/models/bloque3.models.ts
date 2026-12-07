import type { PaginacionMetaDto } from './explorar.models';

export type EstadoPedido = 'nuevo' | 'confirmado' | 'preparando' | 'entregado' | 'cancelado';

export interface PedidoItemDto {
  presentacionId: string;
  cantidad: number;
}

export interface NotaEmprendimientoDto {
  emprendimientoId: string;
  nota: string;
}

export interface CrearPedidoDto {
  items: PedidoItemDto[];
  notasPorEmprendimiento?: NotaEmprendimientoDto[];
  notaComprador?: string;
}

export interface DetallePedidoResponseDto {
  id: string;
  nombreProducto: string;
  nombrePresentacion: string;
  requiereCotizacion: boolean;
  precioUnitario?: number | string | null;
  cantidad: number;
}

export interface CompradorContactoDto {
  id: string;
  nombre: string;
  telefono: string;
}

export interface PedidoResponseDto {
  id: string;
  codigoPedido: string;
  emprendimientoId: string;
  nombreEmprendimiento: string;
  estado: EstadoPedido;
  notaComprador?: string | null;
  totalReferencial?: number | string | null;
  tieneItemsPorCotizar: boolean;
  compradorConfirmoRecepcion: boolean;
  fechaConfirmacionComprador?: string | null;
  detalles: DetallePedidoResponseDto[];
  comprador?: CompradorContactoDto | null;
  fechaCreacion: string;
  fechaActualizacion?: string | null;
}

export interface PedidoCreadoResponseDto extends PedidoResponseDto {
  whatsappUrl: string;
  avisoSeguridad: string;
}

export interface PaginatedPedidosDto {
  items: PedidoResponseDto[];
  meta: PaginacionMetaDto;
}

export interface CreateResenaDto {
  pedidoId: string;
  valoracion: number;
  comentario?: string;
}

export interface UpdateResenaDto {
  valoracion?: number;
  comentario?: string;
}

export type EstadoEmprendimiento = 'activo' | 'inactivo' | 'suspendido';
export type EstadoProducto = 'activo' | 'inactivo';

export interface EmprendimientoFavoritoResponseDto {
  id: string;
  emprendimientoId: string;
  nombre: string;
  slug: string;
  estado: EstadoEmprendimiento;
  categoriaNombre: string | null;
  imagenPrincipalUrl: string | null;
  fechaCreacion: string;
}

export interface ProductoFavoritoResponseDto {
  id: string;
  productoId: string;
  nombre: string;
  estado: EstadoProducto;
  emprendimientoId: string;
  emprendimientoNombre: string;
  emprendimientoEstado: EstadoEmprendimiento;
  categoriaNombre: string | null;
  imagenPrincipalUrl: string | null;
  fechaCreacion: string;
}

export type MotivoReporte =
  | 'posible_estafa'
  | 'producto_enganoso'
  | 'incumplimiento_pedido'
  | 'ubicacion_falsa'
  | 'contenido_inapropiado'
  | 'otro';

export type EstadoReporte = 'pendiente' | 'en_revision' | 'resuelto' | 'descartado';

export interface CreateReporteDto {
  emprendimientoId: string;
  pedidoId?: string;
  motivo: MotivoReporte;
  descripcion: string;
}

export interface ReporteResponseDto {
  id: string;
  reportadoPor: string;
  emprendimientoId: string;
  emprendimientoNombre: string;
  pedidoId: string | null;
  motivo: MotivoReporte;
  descripcion: string;
  estado: EstadoReporte;
  resolucion: string | null;
  fechaCreacion: string;
  fechaResolucion: string | null;
}

export interface PaginatedReportesDto {
  items: ReporteResponseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
