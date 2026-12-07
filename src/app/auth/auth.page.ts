import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logoWhatsapp } from 'ionicons/icons';

import { CodigoSolicitadoDto } from '../core/auth/auth.models';
import { AuthService } from '../core/auth/auth.service';
import { LegalService } from '../core/legal/legal.service';

type Modo = 'login' | 'registro';
type Campo = 'telefono' | 'nombres' | 'apellidos' | 'correo' | 'documentos' | 'codigo';

const TELEFONO_EC = /^9\d{8}$/; // móvil ecuatoriano sin prefijo
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REENVIO_ESPERA_S = 45;

@Component({
  selector: 'app-auth',
  templateUrl: 'auth.page.html',
  imports: [
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonToolbar,
  ],
})
export class AuthPage implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly legal = inject(LegalService);

  /** Query params enlazados por withComponentInputBinding */
  readonly modoInicial = input<string | undefined>(undefined, { alias: 'modo' });
  readonly redirect = input<string | undefined>(undefined);
  readonly returnUrl = input<string | undefined>(undefined);

  protected readonly modo = signal<Modo>('login');
  protected readonly paso = signal<1 | 2>(1);
  protected readonly telefono = signal('');
  protected readonly nombres = signal('');
  protected readonly apellidos = signal('');
  protected readonly correo = signal('');
  protected readonly codigo = signal('');
  protected readonly aceptados = signal<ReadonlySet<string>>(new Set());
  protected readonly leidos = signal<ReadonlySet<string>>(new Set());

  protected readonly touched = signal<ReadonlySet<Campo>>(new Set());
  protected readonly submitted = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly anuncio = signal('');

  protected readonly solicitud = signal<CodigoSolicitadoDto | null>(null);
  protected readonly restante = signal(0);
  protected readonly esperaReenvio = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;
  private expiraEn = 0;
  private reenvioEn = 0;

  protected readonly telefonoE164 = computed(() => `+593${this.telefono()}`);
  protected readonly expiracionTexto = computed(() => {
    const s = this.restante();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  protected readonly errores = computed<Partial<Record<Campo, string>>>(() => {
    const e: Partial<Record<Campo, string>> = {};
    if (!TELEFONO_EC.test(this.telefono())) e.telefono = 'Ingresa tu celular de 9 dígitos, empezando con 9 (ej. 991234567).';
    if (this.modo() === 'registro') {
      if (!this.nombres().trim()) e.nombres = 'Cuéntanos tu nombre.';
      if (!this.apellidos().trim()) e.apellidos = 'Cuéntanos tu apellido.';
      if (this.correo().trim() && !CORREO.test(this.correo().trim())) e.correo = 'Ese correo no parece válido.';
      const docs = this.legal.documentos();
      if (docs.length === 0 || docs.some((d) => !this.aceptados().has(d.id))) {
        e.documentos = 'Debes aceptar todos los documentos para crear tu cuenta.';
      }
    }
    if (!/^\d{6}$/.test(this.codigo())) e.codigo = 'El código tiene 6 dígitos.';
    return e;
  });

  constructor() {
    addIcons({ logoWhatsapp });
  }

  ngOnInit(): void {
    if (this.modoInicial() === 'registro') this.modo.set('registro');
    this.legal.load();
  }

  ngOnDestroy(): void {
    this.detenerTimer();
  }

  protected cambiarModo(valor: unknown): void {
    if (valor !== 'login' && valor !== 'registro') return;
    this.modo.set(valor);
    this.reiniciar();
  }

  protected setTelefono(raw: string): void {
    let d = raw.replace(/\D/g, '');
    if (d.startsWith('593')) d = d.slice(3);
    if (d.startsWith('0')) d = d.slice(1);
    this.telefono.set(d.slice(0, 9));
  }

  protected setCodigo(raw: string): void {
    this.codigo.set(raw.replace(/\D/g, '').slice(0, 6));
  }

  protected marcar(campo: Campo): void {
    this.touched.update((s) => new Set(s).add(campo));
    const msg = this.err(campo);
    if (msg) this.anuncio.set(msg);
  }

  /** Muestra el error solo tras interacción (blur) o intento de envío. */
  protected err(campo: Campo): string | null {
    if (!this.touched().has(campo) && !this.submitted()) return null;
    return this.errores()[campo] ?? null;
  }

  protected toggleDoc(id: string, checked: boolean): void {
    this.aceptados.update((s) => {
      const n = new Set(s);
      if (checked) n.add(id);
      else n.delete(id);
      return n;
    });
    this.touched.update((s) => new Set(s).add('documentos'));
  }

  protected marcarLeido(id: string): void {
    this.leidos.update((s) => new Set(s).add(id));
  }

  protected async pedirCodigo(): Promise<void> {
    this.submitted.set(true);
    const campos: Campo[] = ['telefono', ...(this.modo() === 'registro' ? (['nombres', 'apellidos', 'correo', 'documentos'] as Campo[]) : [])];
    if (this.enfocarPrimerError(campos)) return;
    this.solicitar();
  }

  protected reenviar(): void {
    if (this.esperaReenvio() > 0 || this.enviando()) return;
    this.solicitar();
  }

  private solicitar(): void {
    this.enviando.set(true);
    this.errorServidor.set(null);
    this.auth.solicitarCodigo(this.telefonoE164(), this.modo()).subscribe({
      next: (res) => {
        this.enviando.set(false);
        this.solicitud.set(res);
        this.submitted.set(false);
        this.codigo.set('');
        this.touched.set(new Set());
        this.paso.set(2);
        this.iniciarTimer(res);
        this.anuncio.set('Código solicitado. Abre WhatsApp para verificar.');
      },
      error: (e: HttpErrorResponse) => this.fallar(e),
    });
  }

  protected verificar(): void {
    this.submitted.set(true);
    if (this.enfocarPrimerError(['codigo'])) return;
    this.enviando.set(true);
    this.errorServidor.set(null);

    const tokens$ =
      this.modo() === 'registro'
        ? this.auth.registro({
            nombres: this.nombres().trim(),
            apellidos: this.apellidos().trim(),
            telefono: this.telefonoE164(),
            codigo: this.codigo(),
            ...(this.correo().trim() ? { correo: this.correo().trim() } : {}),
            documentos_aceptados_ids: this.legal.documentos().map((d) => d.id),
          })
        : this.auth.login(this.telefonoE164(), this.codigo());

    tokens$.subscribe({
      next: () =>
        this.auth.loadProfile().subscribe({
          next: () => this.terminar(),
          error: () => this.terminar(),
        }),
      error: (e: HttpErrorResponse) => this.fallar(e),
    });
  }

  protected volverAPaso1(): void {
    this.detenerTimer();
    this.paso.set(1);
    this.errorServidor.set(null);
    this.submitted.set(false);
  }

  protected reintentarLegal(): void {
    this.legal.load(true);
  }

  private terminar(): void {
    this.enviando.set(false);
    this.detenerTimer();
    const destino = this.returnUrl() ?? this.redirect();
    void this.router.navigateByUrl(destino && destino.startsWith('/') ? destino : '/tabs/perfil', { replaceUrl: true });
  }

  private fallar(e: HttpErrorResponse): void {
    this.enviando.set(false);
    let msg = 'No pudimos conectar con el servidor. Revisa tu internet e inténtalo de nuevo.';
    if (e.status === 409) msg = 'Este número ya tiene una cuenta. Prueba con "Iniciar sesión".';
    else if (e.status === 429) msg = 'Demasiados intentos. Espera unos minutos antes de volver a probar.';
    else if (e.status === 401) msg = 'El código es incorrecto o ya venció. Revisa el número o pide uno nuevo.';
    else if (e.status === 404) msg = 'No encontramos una cuenta con ese número. Prueba con "Crear cuenta".';
    else if (e.status === 400) msg = 'Revisa los datos ingresados e inténtalo otra vez.';
    this.errorServidor.set(msg);
    this.anuncio.set(msg);
  }

  /** Mueve el foco al primer campo inválido (patrón de accesibilidad tras envío fallido). */
  private enfocarPrimerError(campos: Campo[]): boolean {
    const primero = campos.find((c) => this.errores()[c]);
    if (!primero) return false;
    this.anuncio.set(this.errores()[primero] ?? '');
    setTimeout(() => document.getElementById(`f-${primero}`)?.focus());
    return true;
  }

  private iniciarTimer(res: CodigoSolicitadoDto): void {
    this.detenerTimer();
    const ahora = Date.now();
    this.expiraEn = ahora + res.expiraEnSegundos * 1000;
    this.reenvioEn = ahora + REENVIO_ESPERA_S * 1000;
    const tick = () => {
      const t = Date.now();
      this.restante.set(Math.max(0, Math.ceil((this.expiraEn - t) / 1000)));
      this.esperaReenvio.set(Math.max(0, Math.ceil((this.reenvioEn - t) / 1000)));
    };
    tick();
    this.timer = setInterval(tick, 1000);
  }

  private detenerTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private reiniciar(): void {
    this.detenerTimer();
    this.paso.set(1);
    this.codigo.set('');
    this.touched.set(new Set());
    this.submitted.set(false);
    this.errorServidor.set(null);
  }
}


