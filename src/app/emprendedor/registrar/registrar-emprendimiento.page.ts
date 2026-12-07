import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  logoWhatsapp,
  refreshOutline,
  storefrontOutline,
} from 'ionicons/icons';
import { catchError, of, switchMap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import {
  type CreateEmprendimientoDto,
  MiEmprendimientoService,
} from '../../core/services/mi-emprendimiento.service';

type Campo = 'nombre' | 'categoriaId' | 'descripcion' | 'historia' | 'telefonoWhatsapp';

const TELEFONO_EC_LOCAL = /^9\d{8}$/;

@Component({
  selector: 'app-registrar-emprendimiento',
  templateUrl: './registrar-emprendimiento.page.html',
  styleUrls: ['./registrar-emprendimiento.page.scss'],
  imports: [
    RouterLink,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class RegistrarEmprendimientoPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly miEmprendimiento = inject(MiEmprendimientoService);
  private readonly router = inject(Router);
  private readonly toastCtrl = inject(ToastController);

  protected readonly categorias = this.catalogos.categoriasEmprendimiento;
  protected readonly currentUser = this.auth.currentUser;
  protected readonly yaEsEmprendedor = computed(() => this.currentUser()?.rol === 'emprendedor');

  protected readonly nombre = signal('');
  protected readonly categoriaId = signal('');
  protected readonly descripcion = signal('');
  protected readonly historia = signal('');
  protected readonly telefonoLocal = signal('');

  protected readonly touched = signal<ReadonlySet<Campo>>(new Set());
  protected readonly submitted = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);

  protected readonly telefonoCuenta = computed(() => this.currentUser()?.telefono ?? '');

  protected readonly errores = computed<Partial<Record<Campo, string>>>(() => {
    const e: Partial<Record<Campo, string>> = {};
    const nombreVal = this.nombre().trim();
    if (!nombreVal) {
      e.nombre = 'Escribe el nombre comercial de tu emprendimiento.';
    } else if (nombreVal.length < 3) {
      e.nombre = 'Usa al menos 3 caracteres para que tus clientes te reconozcan.';
    } else if (nombreVal.length > 150) {
      e.nombre = 'El nombre no puede superar los 150 caracteres.';
    }

    if (!this.categoriaId()) {
      e.categoriaId = 'Elige la categoría que mejor describe tu negocio.';
    }

    const tel = this.telefonoLocal().trim();
    if (tel && !TELEFONO_EC_LOCAL.test(tel)) {
      e.telefonoWhatsapp = 'Ingresa 9 dígitos empezando con 9 (ej. 991234567) o déjalo vacío.';
    }

    return e;
  });

  protected readonly formularioValido = computed(() => Object.keys(this.errores()).length === 0);

  constructor() {
    addIcons({
      checkmarkCircleOutline,
      logoWhatsapp,
      refreshOutline,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadCategoriasEmprendimiento();
    if (this.auth.isAuthenticated() && !this.auth.currentUser()) {
      this.auth.loadProfile().subscribe({ error: () => undefined });
    }
  }

  protected recargarCategorias(): void {
    this.catalogos.loadCategoriasEmprendimiento(true);
  }

  protected marcarTocado(campo: Campo): void {
    this.touched.update((prev) => {
      if (prev.has(campo)) return prev;
      const next = new Set(prev);
      next.add(campo);
      return next;
    });
  }

  protected mostrarError(campo: Campo): string | null {
    if (!this.submitted() && !this.touched().has(campo)) return null;
    return this.errores()[campo] ?? null;
  }

  protected onTelefonoInput(raw: string): void {
    const digits = raw.replace(/\D/g, '').slice(0, 9);
    this.telefonoLocal.set(digits);
  }

  protected enviar(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.errorServidor.set(null);

    if (!this.formularioValido() || this.enviando()) return;

    const dto: CreateEmprendimientoDto = {
      nombre: this.nombre().trim(),
      categoriaId: this.categoriaId(),
    };
    const desc = this.descripcion().trim();
    if (desc) dto.descripcion = desc;
    const hist = this.historia().trim();
    if (hist) dto.historia = hist;
    const tel = this.telefonoLocal().trim();
    if (tel) dto.telefonoWhatsapp = `+593${tel}`;

    this.enviando.set(true);

    this.miEmprendimiento
      .crearEmprendimiento(dto)
      .pipe(
        // Regla crítica: refrescar JWT y perfil para reflejar el nuevo rol `emprendedor` sin cerrar sesión
        switchMap(() =>
          this.auth.refresh().pipe(
            catchError(() => of(null)),
            switchMap(() => this.auth.loadProfile().pipe(catchError(() => of(null)))),
          ),
        ),
      )
      .subscribe({
        next: () => {
          this.enviando.set(false);
          void this.mostrarBienvenidaYRedirigir();
        },
        error: (err: unknown) => {
          this.enviando.set(false);
          if (err instanceof HttpErrorResponse && err.status === 409) {
            this.sincronizarSiYaExiste();
            return;
          }
          this.errorServidor.set(this.extraerMensajeError(err));
        },
      });
  }

  private sincronizarSiYaExiste(): void {
    this.enviando.set(true);
    this.auth
      .refresh()
      .pipe(
        catchError(() => of(null)),
        switchMap(() => this.auth.loadProfile().pipe(catchError(() => of(null)))),
      )
      .subscribe({
        next: () => {
          this.enviando.set(false);
          void this.router.navigate(['/emprendedor/mi-tienda'], { replaceUrl: true });
        },
        error: () => {
          this.enviando.set(false);
          this.errorServidor.set('Ya tienes un emprendimiento registrado. Ingresa desde tu perfil.');
        },
      });
  }

  private async mostrarBienvenidaYRedirigir(): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: '¡Bienvenido al modo emprendedor! Ya puedes personalizar tu tienda.',
      duration: 3000,
      position: 'top',
      color: 'dark',
    });
    await toast.present();
    await this.router.navigate(['/emprendedor/mi-tienda'], { replaceUrl: true });
  }

  private extraerMensajeError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as { message?: string | string[] } | null;
      if (Array.isArray(body?.message) && body.message.length > 0) {
        return body.message[0];
      }
      if (typeof body?.message === 'string' && body.message.trim()) {
        return body.message;
      }
      if (err.status === 403) {
        return 'Tu cuenta actual no tiene permiso para crear una nueva tienda.';
      }
      if (err.status === 0) {
        return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo otra vez.';
      }
    }
    return 'No pudimos registrar tu emprendimiento. Inténtalo de nuevo en un momento.';
  }
}
