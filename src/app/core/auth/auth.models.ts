// Interfaces alineadas con docs/openapi.json (components.schemas)

export type PropositoCodigo = 'registro' | 'login';

export interface SolicitarCodigoDto {
  /** Teléfono en formato E.164, ej. +593991234567 */
  telefono: string;
  proposito: PropositoCodigo;
}

export interface CodigoSolicitadoDto {
  expiraEnSegundos: number;
  /** Fecha/hora UTC (ISO date-time) */
  fechaExpiracion: string;
  /** Enlace wa.me de verificación inversa */
  enlaceWhatsapp: string;
  mensaje: string;
}

export interface RegistroDto {
  /** máx. 100 */
  nombres: string;
  /** máx. 100 */
  apellidos: string;
  telefono: string;
  /** Código de 6 dígitos */
  codigo: string;
  correo?: string;
  /** IDs (uuid) de todos los documentos legales activos */
  documentos_aceptados_ids: string[];
}

export interface LoginDto {
  telefono: string;
  codigo: string;
}

export interface RefreshDto {
  refreshToken: string;
}

export interface TokensDto {
  accessToken: string;
  refreshToken: string;
  tipo: string;
  expiraEnSegundos: number;
}

export type EstadoUsuario = 'activo' | 'inactivo' | 'suspendido';

export interface UsuarioPerfilDto {
  id: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  telefonoVerificado: boolean;
  correo: string | null;
  correoVerificado: boolean;
  estado: EstadoUsuario;
  /** Nombre del rol (RBAC), ej. "consumidor" */
  rol: string;
  fechaCreacion: string;
}

export interface UpdatePerfilDto {
  nombres?: string;
  apellidos?: string;
  /** Enviar null para eliminarlo */
  correo?: string | null;
}

export interface DocumentoLegalDto {
  id: string;
  nombre: string;
  tipo: string;
  version: string;
  contenidoUrl: string;
  estado: 'activo' | 'inactivo';
  fechaPublicacion: string | null;
}

