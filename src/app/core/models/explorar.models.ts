export interface PaginacionMetaDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CategoriaResumenDto {
  id: string;
  nombre: string;
}

export interface CategoriaCatalogoDto {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: 'activo' | 'inactivo';
}

export interface ProvinciaResponseDto {
  id: string;
  nombre: string;
}

export interface CantonResponseDto {
  id: string;
  provinciaId: string;
  nombre: string;
}

export interface ParroquiaResponseDto {
  id: string;
  cantonId: string;
  nombre: string;
  tipo: string;
}

export interface TerritorioRefDto {
  id: string;
  nombre: string;
}

export type EmprendimientoOrden = 'recientes' | 'calificacion' | 'proximidad';

export interface EmprendimientoResumenDto {
  id: string;
  nombre: string;
  slug: string;
  descripcion?: string | null;
  categoria: CategoriaResumenDto;
  imagenPrincipal?: string | null;
  calificacionPromedio: number;
  totalResenas: number;
  distanciaKm?: number | null;
  fechaCreacion: string;
}

export interface PaginatedEmprendimientosDto {
  items: EmprendimientoResumenDto[];
  meta: PaginacionMetaDto;
}

export interface EmprendimientosQuery {
  page?: number;
  limit?: number;
  q?: string;
  categoriaId?: string;
  provinciaId?: string;
  cantonId?: string;
  orden?: EmprendimientoOrden;
  lat?: number;
  lng?: number;
}

export interface ImagenEmprendimientoResponseDto {
  id: string;
  url: string;
  esPrincipal: boolean;
  fechaCreacion: string;
}

export interface RedSocialResponseDto {
  id: string;
  plataforma: string;
  url: string;
}

export interface UbicacionResumenDto {
  id: string;
  nombreSucursal?: string | null;
  direccion: string;
  referencia?: string | null;
  horarioTexto?: string | null;
  latitud: number;
  longitud: number;
  estado: 'activo' | 'inactivo';
  provincia: TerritorioRefDto;
  canton: TerritorioRefDto;
  parroquia?: TerritorioRefDto | null;
}

export interface EmprendimientoDetalleDto {
  id: string;
  nombre: string;
  slug: string;
  descripcion?: string | null;
  historia?: string | null;
  telefonoWhatsapp: string;
  estado: 'activo' | 'inactivo' | 'suspendido';
  categoria: CategoriaResumenDto;
  imagenPrincipal?: string | null;
  imagenes: ImagenEmprendimientoResponseDto[];
  redesSociales: RedSocialResponseDto[];
  ubicaciones: UbicacionResumenDto[];
  calificacionPromedio: number;
  totalResenas: number;
  fechaCreacion: string;
  fechaActualizacion?: string | null;
}

export interface ResenaResponseDto {
  id: string;
  pedidoId: string;
  usuarioId: string;
  autorNombre: string;
  emprendimientoId: string;
  valoracion: number;
  comentario: string | null;
  fechaCreacion: string;
  fechaActualizacion: string | null;
}

export interface PaginatedResenasDto {
  items: ResenaResponseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  promedioValoracion: number | null;
  totalResenas: number;
}

export interface MapaEmprendimientoResumenDto {
  id: string;
  nombre: string;
  slug: string;
  categoria: CategoriaResumenDto;
  imagenPrincipal?: string | null;
}

export interface MapaMarcadorDto {
  ubicacionId: string;
  nombreSucursal?: string | null;
  direccion: string;
  referencia?: string | null;
  horarioTexto?: string | null;
  latitud: number;
  longitud: number;
  distanciaKm?: number | null;
  provincia: TerritorioRefDto;
  canton: TerritorioRefDto;
  parroquia?: TerritorioRefDto | null;
  emprendimiento: MapaEmprendimientoResumenDto;
}

export interface MapaUbicacionesQuery {
  lat?: number;
  lng?: number;
  radioKm?: number;
  categoriaId?: string;
  provinciaId?: string;
  cantonId?: string;
}

export interface ProductoCategoriaRefDto {
  id: string;
  nombre: string;
}

export interface ProductoEmprendimientoRefDto {
  id: string;
  nombre: string;
  slug: string;
}

export interface PresentacionResponseDto {
  id: string;
  nombre: string;
  descripcion?: string | null;
  precio?: number | null;
  requiereCotizacion: boolean;
  estado: 'activo' | 'inactivo';
}

export interface ImagenProductoResponseDto {
  id: string;
  url: string;
  esPrincipal: boolean;
  fechaCreacion: string;
}

export interface ProductoResponseDto {
  id: string;
  nombre: string;
  descripcion?: string | null;
  estado: 'activo' | 'inactivo';
  categoria: ProductoCategoriaRefDto;
  emprendimiento?: ProductoEmprendimientoRefDto;
  imagenPrincipal?: string | null;
  presentaciones: PresentacionResponseDto[];
  imagenes: ImagenProductoResponseDto[];
  fechaCreacion: string;
  fechaActualizacion?: string | null;
}

export interface PaginatedProductosDto {
  items: ProductoResponseDto[];
  meta: PaginacionMetaDto;
}

export interface ProductosQuery {
  page?: number;
  limit?: number;
  q?: string;
  emprendimientoId?: string;
  categoriaId?: string;
  precioMin?: number;
  precioMax?: number;
}
