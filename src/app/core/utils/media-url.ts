import { Pipe, type PipeTransform } from '@angular/core';

import { environment } from '../../../environments/environment';
import type { PresentacionResponseDto, ProductoResponseDto } from '../models/explorar.models';

function getApiOrigin(): string {
  try {
    return new URL(environment.apiUrl).origin;
  } catch {
    return environment.apiUrl.replace(/\/api\/v\d+\/?$/, '');
  }
}

const API_ORIGIN = getApiOrigin();

/**
 * Resuelve rutas relativas del backend (ej. `/uploads/...`) contra el origen configurado en `environment.apiUrl`.
 * Retorna `null` cuando no hay imagen para mostrar un estado visual limpio.
 */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${API_ORIGIN}${normalizedPath}`;
}

@Pipe({
  name: 'mediaUrl',
  standalone: true,
  pure: true,
})
export class MediaUrlPipe implements PipeTransform {
  transform(url: string | null | undefined): string | null {
    return resolveMediaUrl(url);
  }
}

export function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function formatDistanceKm(km: number | null | undefined): string | null {
  if (km == null || Number.isNaN(km)) return null;
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function getProductoPriceDisplay(producto: ProductoResponseDto): {
  label: string;
  isQuote: boolean;
} {
  const activas = (producto.presentaciones ?? []).filter((p) => p.estado === 'activo');
  const conPrecio = activas
    .filter((p) => !p.requiereCotizacion && p.precio != null && !Number.isNaN(Number(p.precio)))
    .map((p) => Number(p.precio));

  if (conPrecio.length === 0) {
    return { label: 'A cotizar', isQuote: true };
  }

  const min = Math.min(...conPrecio);
  const max = Math.max(...conPrecio);
  if (min === max) {
    return { label: formatCurrency(min), isQuote: false };
  }
  return { label: `Desde ${formatCurrency(min)}`, isQuote: false };
}

export function getPresentacionPriceLabel(presentacion: PresentacionResponseDto): string {
  if (presentacion.requiereCotizacion || presentacion.precio == null) {
    return 'A cotizar por WhatsApp';
  }
  return formatCurrency(Number(presentacion.precio));
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}
