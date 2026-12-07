import { Injectable } from '@angular/core';

const ACCESS_KEY = 'mapeo.accessToken';
const REFRESH_KEY = 'mapeo.refreshToken';

/**
 * Encapsula dónde se guardan los tokens. Hoy usa localStorage; para migrar a
 * `@capacitor/preferences` basta con reimplementar estos métodos (serían async).
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }

  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY);
  }

  save(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  }

  clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }
}

