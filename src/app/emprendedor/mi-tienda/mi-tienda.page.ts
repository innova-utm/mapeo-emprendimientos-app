import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonModal,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
  ToastController,
  type RefresherCustomEvent,
  type SegmentCustomEvent,
  type ToggleCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  cameraOutline,
  createOutline,
  globeOutline,
  imagesOutline,
  linkOutline,
  locationOutline,
  logoFacebook,
  logoInstagram,
  logoTiktok,
  logoTwitter,
  logoWhatsapp,
  logoYoutube,
  openOutline,
  shareSocialOutline,
  star,
  starOutline,
  storefrontOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';

import type {
  EmprendimientoDetalleDto,
  ImagenEmprendimientoResponseDto,
  RedSocialResponseDto,
  UbicacionResumenDto,
} from '../../core/models/explorar.models';
import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import { MediaPickerService } from '../../core/services/media-picker.service';
import {
  MiEmprendimientoService,
  PLATAFORMAS_RED_SOCIAL,
  type PlataformaRedSocial,
  type UpdateEmprendimientoDto,
} from '../../core/services/mi-emprendimiento.service';
import { MediaUrlPipe } from '../../core/utils/media-url';
import { UbicacionModalComponent } from './ubicacion-modal.component';

type SeccionTienda = 'datos' | 'galeria' | 'ubicaciones' | 'redes';
type CampoDatos = 'nombre' | 'categoriaId' | 'telefonoWhatsapp';
type CampoRed = 'plataforma' | 'url';

const TELEFONO_EC_LOCAL = /^9\d{8}$/;

function extractLocalEcDigits(e164: string): string {
  const digits = (e164 ?? '').replace(/\D/g, '');
  if (digits.startsWith('593') && digits.length >= 12) {
    return digits.slice(3, 12);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return digits.slice(1);
  }
  return digits.slice(0, 9);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-mi-tienda',
  templateUrl: './mi-tienda.page.html',
  styleUrls: ['./mi-tienda.page.scss'],
  imports: [
    RouterLink,
    MediaUrlPipe,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonLabel,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class MiTiendaPage implements OnInit {
  private readonly miEmprendimiento = inject(MiEmprendimientoService);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly mediaPicker = inject(MediaPickerService);
  private readonly modalCtrl = inject(ModalController);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly tienda = this.miEmprendimiento.emprendimiento;
  protected readonly loading = this.miEmprendimiento.loading;
  protected readonly categorias = this.catalogos.categoriasEmprendimiento;
  protected readonly plataformas = PLATAFORMAS_RED_SOCIAL;

  protected readonly seccion = signal<SeccionTienda>('datos');
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly cambiandoEstado = signal(false);

  // Estado formulario "Datos"
  protected readonly nombre = signal('');
  protected readonly categoriaId = signal('');
  protected readonly descripcion = signal('');
  protected readonly historia = signal('');
  protected readonly telefonoLocal = signal('');
  protected readonly touchedDatos = signal<ReadonlySet<CampoDatos>>(new Set());
  protected readonly submittedDatos = signal(false);
  protected readonly guardandoDatos = signal(false);
  protected readonly errorDatos = signal<string | null>(null);

  // Estado "Galería"
  protected readonly subiendoFoto = signal(false);
  protected readonly procesandoFotoId = signal<string | null>(null);

  // Estado "Ubicaciones"
  protected readonly eliminandoUbicacionId = signal<string | null>(null);

  // Estado "Redes"
  protected readonly modalRedAbierto = signal(false);
  protected readonly redPlataforma = signal<PlataformaRedSocial>('instagram');
  protected readonly redUrl = signal('');
  protected readonly touchedRed = signal<ReadonlySet<CampoRed>>(new Set());
  protected readonly submittedRed = signal(false);
  protected readonly guardandoRed = signal(false);
  protected readonly errorRed = signal<string | null>(null);
  protected readonly eliminandoRedId = signal<string | null>(null);

  protected readonly esSuspendido = computed(() => this.tienda()?.estado === 'suspendido');
  protected readonly esActivo = computed(() => this.tienda()?.estado === 'activo');

  protected readonly erroresDatos = computed<Partial<Record<CampoDatos, string>>>(() => {
    const e: Partial<Record<CampoDatos, string>> = {};
    const nom = this.nombre().trim();
    if (!nom) {
      e.nombre = 'El nombre comercial no puede quedar vacío.';
    } else if (nom.length < 3) {
      e.nombre = 'Usa al menos 3 caracteres.';
    } else if (nom.length > 150) {
      e.nombre = 'Máximo 150 caracteres.';
    }

    if (!this.categoriaId()) {
      e.categoriaId = 'Selecciona una categoría.';
    }

    if (!TELEFONO_EC_LOCAL.test(this.telefonoLocal().trim())) {
      e.telefonoWhatsapp = 'Ingresa 9 dígitos empezando con 9 (ej. 991234567).';
    }
    return e;
  });

  protected readonly placeholderRed = computed(() => {
    const found = this.plataformas.find((p) => p.value === this.redPlataforma());
    return found?.placeholder ?? 'https://...';
  });

  protected readonly erroresRed = computed<Partial<Record<CampoRed, string>>>(() => {
    const e: Partial<Record<CampoRed, string>> = {};
    if (!this.redPlataforma()) {
      e.plataforma = 'Elige una plataforma.';
    }
    const url = this.redUrl().trim();
    if (!url) {
      e.url = 'Pega el enlace de tu perfil o página.';
    } else if (!isValidHttpUrl(url)) {
      e.url = 'Usa un enlace completo que empiece con https://';
    }
    return e;
  });

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      cameraOutline,
      createOutline,
      globeOutline,
      imagesOutline,
      linkOutline,
      locationOutline,
      logoFacebook,
      logoInstagram,
      logoTiktok,
      logoTwitter,
      logoWhatsapp,
      logoYoutube,
      openOutline,
      shareSocialOutline,
      star,
      starOutline,
      storefrontOutline,
      timeOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadCategoriasEmprendimiento();
    this.catalogos.loadProvincias();
    this.cargarTienda();
  }

  protected cargarTienda(refresher?: RefresherCustomEvent): void {
    this.errorCarga.set(null);
    this.miEmprendimiento.obtenerMiEmprendimiento().subscribe({
      next: (emp) => {
        this.poblarFormularioDatos(emp);
        refresher?.target.complete();
      },
      error: (err: unknown) => {
        this.errorCarga.set(this.extraerMensajeError(err, 'No pudimos cargar tu tienda.'));
        refresher?.target.complete();
      },
    });
  }

  protected onSegmentChange(ev: SegmentCustomEvent): void {
    const val = ev.detail.value as SeccionTienda | undefined;
    if (val) this.seccion.set(val);
  }

  protected onToggleEstado(ev: ToggleCustomEvent): void {
    const emp = this.tienda();
    if (!emp || emp.estado === 'suspendido' || this.cambiandoEstado()) return;

    const nuevoEstado = ev.detail.checked ? 'activo' : 'inactivo';
    if (emp.estado === nuevoEstado) return;

    this.cambiandoEstado.set(true);
    this.miEmprendimiento.actualizarMiEmprendimiento({ estado: nuevoEstado }).subscribe({
      next: () => {
        this.cambiandoEstado.set(false);
        void this.mostrarToast(
          nuevoEstado === 'activo'
            ? 'Tu tienda ya está visible al público.'
            : 'Tienda pausada. Puedes activarla cuando quieras.',
        );
      },
      error: (err: unknown) => {
        this.cambiandoEstado.set(false);
        ev.target.checked = emp.estado === 'activo';
        void this.mostrarToast(
          this.extraerMensajeError(err, 'No pudimos actualizar la visibilidad de tu tienda.'),
          'danger',
        );
      },
    });
  }

  // ==================== SECCIÓN DATOS ====================

  protected marcarTocadoDatos(campo: CampoDatos): void {
    this.touchedDatos.update((prev) => {
      if (prev.has(campo)) return prev;
      const next = new Set(prev);
      next.add(campo);
      return next;
    });
  }

  protected mostrarErrorDatos(campo: CampoDatos): string | null {
    if (!this.submittedDatos() && !this.touchedDatos().has(campo)) return null;
    return this.erroresDatos()[campo] ?? null;
  }

  protected onTelefonoInput(raw: string): void {
    this.telefonoLocal.set(raw.replace(/\D/g, '').slice(0, 9));
  }

  protected guardarDatos(event: Event): void {
    event.preventDefault();
    this.submittedDatos.set(true);
    this.errorDatos.set(null);

    if (Object.keys(this.erroresDatos()).length > 0 || this.guardandoDatos()) return;

    const dto: UpdateEmprendimientoDto = {
      nombre: this.nombre().trim(),
      categoriaId: this.categoriaId(),
      descripcion: this.descripcion().trim() || null,
      historia: this.historia().trim() || null,
      telefonoWhatsapp: `+593${this.telefonoLocal().trim()}`,
    };

    this.guardandoDatos.set(true);
    this.miEmprendimiento.actualizarMiEmprendimiento(dto).subscribe({
      next: (updated) => {
        this.guardandoDatos.set(false);
        this.poblarFormularioDatos(updated);
        this.submittedDatos.set(false);
        void this.mostrarToast('Datos comerciales actualizados.');
      },
      error: (err: unknown) => {
        this.guardandoDatos.set(false);
        this.errorDatos.set(this.extraerMensajeError(err, 'No pudimos guardar los cambios.'));
      },
    });
  }

  // ==================== SECCIÓN GALERÍA ====================

  protected async agregarFoto(): Promise<void> {
    if (this.subiendoFoto()) return;

    const pick = await this.mediaPicker.pickImage();
    if (pick.status === 'cancelled') return;
    if (pick.status === 'error') {
      void this.mostrarToast(pick.message, 'danger');
      return;
    }

    const esPrimera = (this.tienda()?.imagenes.length ?? 0) === 0;
    this.subiendoFoto.set(true);

    this.miEmprendimiento.subirImagen(pick.image.file, esPrimera).subscribe({
      next: () => {
        this.subiendoFoto.set(false);
        void this.mostrarToast(
          esPrimera ? 'Foto agregada como portada de tu tienda.' : 'Foto agregada a tu galería.',
        );
      },
      error: (err: unknown) => {
        this.subiendoFoto.set(false);
        void this.mostrarToast(
          this.extraerMensajeError(err, 'No pudimos subir la imagen. Inténtalo de nuevo.'),
          'danger',
        );
      },
    });
  }

  protected marcarPortada(img: ImagenEmprendimientoResponseDto): void {
    if (img.esPrincipal || this.procesandoFotoId()) return;
    this.procesandoFotoId.set(img.id);

    this.miEmprendimiento.marcarImagenPrincipal(img.id).subscribe({
      next: () => {
        this.procesandoFotoId.set(null);
        void this.mostrarToast('Portada actualizada.');
      },
      error: (err: unknown) => {
        this.procesandoFotoId.set(null);
        void this.mostrarToast(
          this.extraerMensajeError(err, 'No pudimos cambiar la imagen de portada.'),
          'danger',
        );
      },
    });
  }

  protected async confirmarEliminarFoto(img: ImagenEmprendimientoResponseDto): Promise<void> {
    if (this.procesandoFotoId()) return;

    const alert = await this.alertCtrl.create({
      header: 'Eliminar foto',
      message: img.esPrincipal
        ? 'Esta es tu foto de portada actual. ¿Seguro que quieres eliminarla?'
        : '¿Seguro que quieres quitar esta foto de tu galería?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.eliminarFoto(img.id);
          },
        },
      ],
    });
    await alert.present();
  }

  private eliminarFoto(imagenId: string): void {
    this.procesandoFotoId.set(imagenId);
    this.miEmprendimiento.eliminarImagen(imagenId).subscribe({
      next: () => {
        this.procesandoFotoId.set(null);
        void this.mostrarToast('Foto eliminada.');
      },
      error: (err: unknown) => {
        this.procesandoFotoId.set(null);
        void this.mostrarToast(
          this.extraerMensajeError(err, 'No pudimos eliminar la foto.'),
          'danger',
        );
      },
    });
  }

  // ==================== SECCIÓN UBICACIONES ====================

  protected async abrirModalUbicacion(ubicacion?: UbicacionResumenDto): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: UbicacionModalComponent,
      componentProps: ubicacion ? { ubicacion } : undefined,
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') {
      void this.mostrarToast(ubicacion ? 'Ubicación actualizada.' : 'Ubicación agregada al mapa.');
    }
  }

  protected async confirmarEliminarUbicacion(ubicacion: UbicacionResumenDto): Promise<void> {
    if (this.eliminandoUbicacionId()) return;

    const alert = await this.alertCtrl.create({
      header: 'Desactivar ubicación',
      message: `¿Quieres quitar "${ubicacion.nombreSucursal || ubicacion.direccion}" del mapa público?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Desactivar',
          role: 'destructive',
          handler: () => {
            this.eliminandoUbicacionId.set(ubicacion.id);
            this.miEmprendimiento.eliminarUbicacion(ubicacion.id).subscribe({
              next: () => {
                this.eliminandoUbicacionId.set(null);
                void this.mostrarToast('Ubicación retirada del mapa.');
              },
              error: (err: unknown) => {
                this.eliminandoUbicacionId.set(null);
                void this.mostrarToast(
                  this.extraerMensajeError(err, 'No pudimos desactivar la ubicación.'),
                  'danger',
                );
              },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  protected territorioTexto(u: UbicacionResumenDto): string {
    return [u.parroquia?.nombre, u.canton.nombre, u.provincia.nombre].filter(Boolean).join(', ');
  }

  // ==================== SECCIÓN REDES ====================

  protected abrirModalRed(): void {
    this.redPlataforma.set('instagram');
    this.redUrl.set('');
    this.touchedRed.set(new Set());
    this.submittedRed.set(false);
    this.errorRed.set(null);
    this.modalRedAbierto.set(true);
  }

  protected cerrarModalRed(): void {
    this.modalRedAbierto.set(false);
  }

  protected marcarTocadoRed(campo: CampoRed): void {
    this.touchedRed.update((prev) => {
      if (prev.has(campo)) return prev;
      const next = new Set(prev);
      next.add(campo);
      return next;
    });
  }

  protected mostrarErrorRed(campo: CampoRed): string | null {
    if (!this.submittedRed() && !this.touchedRed().has(campo)) return null;
    return this.erroresRed()[campo] ?? null;
  }

  protected guardarRed(event: Event): void {
    event.preventDefault();
    this.submittedRed.set(true);
    this.errorRed.set(null);

    if (Object.keys(this.erroresRed()).length > 0 || this.guardandoRed()) return;

    this.guardandoRed.set(true);
    this.miEmprendimiento
      .agregarRedSocial({
        plataforma: this.redPlataforma(),
        url: this.redUrl().trim(),
      })
      .subscribe({
        next: () => {
          this.guardandoRed.set(false);
          this.modalRedAbierto.set(false);
          void this.mostrarToast('Red social agregada.');
        },
        error: (err: unknown) => {
          this.guardandoRed.set(false);
          this.errorRed.set(this.extraerMensajeError(err, 'No pudimos agregar esta red social.'));
        },
      });
  }

  protected async confirmarEliminarRed(red: RedSocialResponseDto): Promise<void> {
    if (this.eliminandoRedId()) return;

    const alert = await this.alertCtrl.create({
      header: 'Eliminar red social',
      message: `¿Quieres quitar el enlace de ${this.labelPlataforma(red.plataforma)}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.eliminandoRedId.set(red.id);
            this.miEmprendimiento.eliminarRedSocial(red.id).subscribe({
              next: () => {
                this.eliminandoRedId.set(null);
                void this.mostrarToast('Enlace eliminado.');
              },
              error: (err: unknown) => {
                this.eliminandoRedId.set(null);
                void this.mostrarToast(
                  this.extraerMensajeError(err, 'No pudimos eliminar el enlace.'),
                  'danger',
                );
              },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  protected iconoPlataforma(plataforma: string): string {
    const key = plataforma.toLowerCase();
    if (key.includes('instagram')) return 'logo-instagram';
    if (key.includes('facebook')) return 'logo-facebook';
    if (key.includes('tiktok')) return 'logo-tiktok';
    if (key.includes('youtube')) return 'logo-youtube';
    if (key === 'x' || key.includes('twitter')) return 'logo-twitter';
    if (key.includes('web') || key.includes('sitio')) return 'globe-outline';
    return 'link-outline';
  }

  protected labelPlataforma(plataforma: string): string {
    const found = this.plataformas.find((p) => p.value === plataforma.toLowerCase());
    if (found) return found.label;
    return plataforma.charAt(0).toUpperCase() + plataforma.slice(1);
  }

  // ==================== HELPERS ====================

  private poblarFormularioDatos(emp: EmprendimientoDetalleDto): void {
    this.nombre.set(emp.nombre);
    this.categoriaId.set(emp.categoria.id);
    this.descripcion.set(emp.descripcion ?? '');
    this.historia.set(emp.historia ?? '');
    this.telefonoLocal.set(extractLocalEcDigits(emp.telefonoWhatsapp));
  }

  private async mostrarToast(message: string, color: 'dark' | 'danger' = 'dark'): Promise<void> {
    const t = await this.toastCtrl.create({
      message,
      duration: 2400,
      position: 'top',
      color,
    });
    await t.present();
  }

  private extraerMensajeError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as { message?: string | string[] } | null;
      if (Array.isArray(body?.message) && body.message.length > 0) {
        return body.message[0];
      }
      if (typeof body?.message === 'string' && body.message.trim()) {
        return body.message;
      }
    }
    return fallback;
  }
}
