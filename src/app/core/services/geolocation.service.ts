import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface GeoCoords {
  lat: number;
  lng: number;
}

export interface GeoRequestResult {
  coords: GeoCoords | null;
  error?: 'denied' | 'unavailable';
}

export const PORTOVIEJO_COORDS: GeoCoords = {
  lat: -1.0546,
  lng: -80.4545,
};

/**
 * Servicio de ubicación compatible con Google Play:
 * nunca solicita permiso al arrancar la app; solo cuando el usuario lo activa explícitamente.
 */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private readonly _coords = signal<GeoCoords | null>(null);
  private readonly _locating = signal(false);

  readonly coords = this._coords.asReadonly();
  readonly locating = this._locating.asReadonly();

  async requestCurrentPosition(): Promise<GeoRequestResult> {
    this._locating.set(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          const req = await Geolocation.requestPermissions({ permissions: ['location'] });
          if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
            return { coords: null, error: 'denied' };
          }
        }
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
        });
        const coords: GeoCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        this._coords.set(coords);
        return { coords };
      }

      // En web usamos la API estándar del navegador directamente para mejor compatibilidad
      if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 60000,
          });
        });
        const coords: GeoCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        this._coords.set(coords);
        return { coords };
      }

      return { coords: null, error: 'unavailable' };
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
      if (code === 1 || msg.includes('denied') || msg.includes('permission')) {
        return { coords: null, error: 'denied' };
      }
      return { coords: null, error: 'unavailable' };
    } finally {
      this._locating.set(false);
    }
  }
}
