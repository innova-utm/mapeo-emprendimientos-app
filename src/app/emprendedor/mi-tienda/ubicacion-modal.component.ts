import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
  type ViewDidEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, locateOutline, locationOutline } from 'ionicons/icons';
import * as L from 'leaflet';

import type {
  CantonResponseDto,
  ParroquiaResponseDto,
  UbicacionResumenDto,
} from '../../core/models/explorar.models';
import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import {
  GeolocationService,
  PORTOVIEJO_COORDS,
} from '../../core/services/geolocation.service';
import {
  type CreateUbicacionDto,
  MiEmprendimientoService,
  type UpdateUbicacionDto,
  isWithinEcuadorBounds,
} from '../../core/services/mi-emprendimiento.service';

type Campo = 'provinciaId' | 'cantonId' | 'direccion' | 'coordenadas';

function createEditablePinIcon(): L.DivIcon {
  const svg = `
    <div class="app-pin-wrap app-pin-wrap--selected">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 1C7.716 1 1 7.716 1 16C1 26.5 16 39 16 39C16 39 31 26.5 31 16C31 7.716 24.284 1 16 1Z" fill="#E85D3F" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    html: svg,
    className: 'app-leaflet-pin',
    iconSize: [36, 44],
    iconAnchor: [18, 42],
  });
}

@Component({
  selector: 'app-ubicacion-modal',
  templateUrl: './ubicacion-modal.component.html',
  styleUrls: ['./ubicacion-modal.component.scss'],
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class UbicacionModalComponent implements OnInit, OnDestroy, ViewDidEnter {
  @Input() ubicacion?: UbicacionResumenDto;

  @ViewChild('mapEl') private mapEl?: ElementRef<HTMLDivElement>;

  private readonly modalCtrl = inject(ModalController);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly geo = inject(GeolocationService);
  private readonly miEmprendimiento = inject(MiEmprendimientoService);

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private initTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly provincias = this.catalogos.provincias;
  protected readonly locating = this.geo.locating;

  protected readonly cantones = signal<CantonResponseDto[]>([]);
  protected readonly parroquias = signal<ParroquiaResponseDto[]>([]);
  protected readonly cargandoCantones = signal(false);
  protected readonly cargandoParroquias = signal(false);

  protected readonly nombreSucursal = signal('');
  protected readonly provinciaId = signal('');
  protected readonly cantonId = signal('');
  protected readonly parroquiaId = signal('');
  protected readonly direccion = signal('');
  protected readonly referencia = signal('');
  protected readonly horarioTexto = signal('');
  protected readonly latitud = signal<number>(PORTOVIEJO_COORDS.lat);
  protected readonly longitud = signal<number>(PORTOVIEJO_COORDS.lng);
  protected readonly activa = signal(true);

  protected readonly touched = signal<ReadonlySet<Campo>>(new Set());
  protected readonly submitted = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly avisoMapa = signal<string | null>(null);

  protected readonly esEdicion = computed(() => !!this.ubicacion);
  protected readonly coordsLabel = computed(
    () => `${this.latitud().toFixed(5)}, ${this.longitud().toFixed(5)}`,
  );

  protected readonly errores = computed<Partial<Record<Campo, string>>>(() => {
    const e: Partial<Record<Campo, string>> = {};
    if (!this.provinciaId()) {
      e.provinciaId = 'Selecciona una provincia.';
    }
    if (!this.cantonId()) {
      e.cantonId = 'Selecciona un cantón.';
    }
    if (!this.direccion().trim()) {
      e.direccion = 'Escribe la dirección de tu local o punto de entrega.';
    }
    if (!isWithinEcuadorBounds(this.latitud(), this.longitud())) {
      e.coordenadas = 'El pin debe quedar dentro del territorio de Ecuador.';
    }
    return e;
  });

  protected readonly formularioValido = computed(() => Object.keys(this.errores()).length === 0);

  constructor() {
    addIcons({
      closeOutline,
      locateOutline,
      locationOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadProvincias();

    if (this.ubicacion) {
      const u = this.ubicacion;
      this.nombreSucursal.set(u.nombreSucursal ?? '');
      this.direccion.set(u.direccion);
      this.referencia.set(u.referencia ?? '');
      this.horarioTexto.set(u.horarioTexto ?? '');
      this.latitud.set(Number(u.latitud));
      this.longitud.set(Number(u.longitud));
      this.activa.set(u.estado === 'activo');

      this.provinciaId.set(u.provincia.id);
      this.cargarCantones(u.provincia.id, u.canton.id, u.parroquia?.id ?? '');
    }
  }

  ionViewDidEnter(): void {
    this.initMap();
    // Asegurar recálculo de tiles tras la transición del modal
    this.initTimer = setTimeout(() => {
      this.map?.invalidateSize();
    }, 180);
  }

  ngOnDestroy(): void {
    if (this.initTimer) clearTimeout(this.initTimer);
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  protected cerrar(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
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

  protected onProvinciaChange(provId: string): void {
    this.provinciaId.set(provId);
    this.cantonId.set('');
    this.parroquiaId.set('');
    this.cantones.set([]);
    this.parroquias.set([]);
    this.marcarTocado('provinciaId');

    if (provId) {
      this.cargarCantones(provId);
    }
  }

  protected onCantonChange(cantonId: string): void {
    this.cantonId.set(cantonId);
    this.parroquiaId.set('');
    this.parroquias.set([]);
    this.marcarTocado('cantonId');

    if (cantonId) {
      this.cargarParroquias(cantonId);
    }
  }

  protected async usarMiUbicacion(): Promise<void> {
    this.avisoMapa.set(null);
    const res = await this.geo.requestCurrentPosition();
    if (!res.coords) {
      this.avisoMapa.set(
        res.error === 'denied'
          ? 'Permiso de ubicación denegado. Puedes mover el pin tocando el mapa.'
          : 'No pudimos obtener tu ubicación ahora. Arrastra el pin manualmente.',
      );
      return;
    }

    const { lat, lng } = res.coords;
    if (!isWithinEcuadorBounds(lat, lng)) {
      this.avisoMapa.set(
        'Tu ubicación actual está fuera de Ecuador. Mueve el pin dentro del país.',
      );
      return;
    }

    this.fijarCoordenadas(lat, lng, true);
  }

  protected guardar(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.errorServidor.set(null);

    if (!this.formularioValido() || this.guardando()) return;

    this.guardando.set(true);
    const lat = Number(this.latitud().toFixed(6));
    const lng = Number(this.longitud().toFixed(6));

    if (this.ubicacion) {
      const dto: UpdateUbicacionDto = {
        cantonId: this.cantonId(),
        parroquiaId: this.parroquiaId() || null,
        nombreSucursal: this.nombreSucursal().trim() || null,
        direccion: this.direccion().trim(),
        referencia: this.referencia().trim() || null,
        horarioTexto: this.horarioTexto().trim() || null,
        latitud: lat,
        longitud: lng,
        estado: this.activa() ? 'activo' : 'inactivo',
      };

      this.miEmprendimiento.actualizarUbicacion(this.ubicacion.id, dto).subscribe({
        next: (updated) => {
          this.guardando.set(false);
          void this.modalCtrl.dismiss(updated, 'saved');
        },
        error: (err: unknown) => {
          this.guardando.set(false);
          this.errorServidor.set(this.extraerMensajeError(err));
        },
      });
      return;
    }

    const dto: CreateUbicacionDto = {
      cantonId: this.cantonId(),
      direccion: this.direccion().trim(),
      latitud: lat,
      longitud: lng,
    };
    if (this.parroquiaId()) dto.parroquiaId = this.parroquiaId();
    if (this.nombreSucursal().trim()) dto.nombreSucursal = this.nombreSucursal().trim();
    if (this.referencia().trim()) dto.referencia = this.referencia().trim();
    if (this.horarioTexto().trim()) dto.horarioTexto = this.horarioTexto().trim();

    this.miEmprendimiento.crearUbicacion(dto).subscribe({
      next: (created) => {
        this.guardando.set(false);
        void this.modalCtrl.dismiss(created, 'saved');
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.errorServidor.set(this.extraerMensajeError(err));
      },
    });
  }

  private cargarCantones(provinciaId: string, preselectCantonId = '', preselectParroquiaId = ''): void {
    this.cargandoCantones.set(true);
    this.catalogos.getCantones(provinciaId).subscribe({
      next: (items) => {
        this.cantones.set(items);
        this.cargandoCantones.set(false);
        if (preselectCantonId) {
          this.cantonId.set(preselectCantonId);
          this.cargarParroquias(preselectCantonId, preselectParroquiaId);
        }
      },
      error: () => {
        this.cargandoCantones.set(false);
      },
    });
  }

  private cargarParroquias(cantonId: string, preselectParroquiaId = ''): void {
    this.cargandoParroquias.set(true);
    this.catalogos.getParroquias(cantonId).subscribe({
      next: (items) => {
        this.parroquias.set(items);
        this.cargandoParroquias.set(false);
        if (preselectParroquiaId) {
          this.parroquiaId.set(preselectParroquiaId);
        }
      },
      error: () => {
        this.cargandoParroquias.set(false);
      },
    });
  }

  private initMap(): void {
    const el = this.mapEl?.nativeElement;
    if (!el) return;

    if (this.map) {
      this.map.invalidateSize();
      return;
    }

    const startLat = this.latitud();
    const startLng = this.longitud();

    this.map = L.map(el, {
      center: [startLat, startLng],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);

    this.marker = L.marker([startLat, startLng], {
      icon: createEditablePinIcon(),
      draggable: true,
    }).addTo(this.map);

    this.marker.on('dragend', () => {
      const pos = this.marker?.getLatLng();
      if (pos) {
        this.fijarCoordenadas(pos.lat, pos.lng, false);
      }
    });

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.fijarCoordenadas(e.latlng.lat, e.latlng.lng, false);
    });

    this.map.invalidateSize();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize();
      });
      this.resizeObserver.observe(el);
    }
  }

  private fijarCoordenadas(lat: number, lng: number, panMap: boolean): void {
    const rLat = Number(lat.toFixed(6));
    const rLng = Number(lng.toFixed(6));
    this.latitud.set(rLat);
    this.longitud.set(rLng);
    this.marcarTocado('coordenadas');
    this.avisoMapa.set(null);

    if (this.marker) {
      this.marker.setLatLng([rLat, rLng]);
    }
    if (panMap && this.map) {
      this.map.setView([rLat, rLng], 16, { animate: true });
    }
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
    }
    return 'No pudimos guardar esta ubicación. Revisa los datos e inténtalo de nuevo.';
  }
}
