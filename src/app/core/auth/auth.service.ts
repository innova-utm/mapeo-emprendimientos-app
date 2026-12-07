import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  CodigoSolicitadoDto,
  LoginDto,
  PropositoCodigo,
  RefreshDto,
  RegistroDto,
  TokensDto,
  UpdatePerfilDto,
  UsuarioPerfilDto,
} from './auth.models';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorage);
  private readonly api = environment.apiUrl;

  private readonly user = signal<UsuarioPerfilDto | null>(null);
  private readonly hasToken = signal(!!this.storage.accessToken);
  private readonly pending = signal(0);
  private refreshInFlight$: Observable<TokensDto> | null = null;

  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.hasToken());
  readonly isLoading = computed(() => this.pending() > 0);

  get accessToken(): string | null {
    return this.storage.accessToken;
  }

  get hasRefreshToken(): boolean {
    return !!this.storage.refreshToken;
  }

  /** Al iniciar la app: si hay sesión guardada, carga el perfil (sin bloquear si falla). */
  init(): Promise<void> {
    if (!this.storage.accessToken) return Promise.resolve();
    return new Promise((resolve) => {
      this.loadProfile().subscribe({ next: () => resolve(), error: () => resolve() });
    });
  }

  solicitarCodigo(telefono: string, proposito: PropositoCodigo): Observable<CodigoSolicitadoDto> {
    return this.track(this.http.post<CodigoSolicitadoDto>(`${this.api}/auth/solicitar-codigo`, { telefono, proposito }));
  }

  registro(dto: RegistroDto): Observable<TokensDto> {
    return this.track(this.http.post<TokensDto>(`${this.api}/auth/registro`, dto)).pipe(tap((t) => this.setTokens(t)));
  }

  login(telefono: string, codigo: string): Observable<TokensDto> {
    const body: LoginDto = { telefono, codigo };
    return this.track(this.http.post<TokensDto>(`${this.api}/auth/login`, body)).pipe(tap((t) => this.setTokens(t)));
  }

  /** Renueva tokens. Si hay varias llamadas simultáneas comparten una sola petición. */
  refresh(): Observable<TokensDto> {
    const refreshToken = this.storage.refreshToken;
    if (!refreshToken) return throwError(() => new Error('Sin refresh token'));
    if (!this.refreshInFlight$) {
      const body: RefreshDto = { refreshToken };
      this.refreshInFlight$ = this.http.post<TokensDto>(`${this.api}/auth/refresh`, body).pipe(
        tap((t) => this.setTokens(t)),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.refreshInFlight$;
  }

  loadProfile(): Observable<UsuarioPerfilDto> {
    return this.track(this.http.get<UsuarioPerfilDto>(`${this.api}/auth/me`)).pipe(tap((u) => this.user.set(u)));
  }

  actualizarPerfil(dto: UpdatePerfilDto): Observable<UsuarioPerfilDto> {
    return this.track(this.http.patch<UsuarioPerfilDto>(`${this.api}/usuarios/perfil`, dto)).pipe(
      tap((u) => this.user.set(u)),
    );
  }

  logout(): void {
    this.storage.clear();
    this.hasToken.set(false);
    this.user.set(null);
  }

  private setTokens(t: TokensDto): void {
    this.storage.save(t.accessToken, t.refreshToken);
    this.hasToken.set(true);
  }

  private track<T>(source$: Observable<T>): Observable<T> {
    return new Observable<T>((subscriber) => {
      this.pending.update((n) => n + 1);
      const sub = source$.subscribe(subscriber);
      return () => {
        sub.unsubscribe();
        this.pending.update((n) => Math.max(0, n - 1));
      };
    });
  }
}

