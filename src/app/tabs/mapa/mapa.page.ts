import {
  Component,
  ViewChild,
  computed,
  inject,
  signal,
  type AfterViewInit,
  type ElementRef,
  type OnDestroy,
  type OnInit,
} from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon, type ViewDidEnter } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  locateOutline,
  navigateOutline,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';
import * as L from 'leaflet';

import type { MapaMarcadorDto } from '../../core/models/explorar.models';
import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import {
  GeolocationService,
  PORTOVIEJO_COORDS,
  type GeoCoords,
} from '../../core/services/geolocation.service';
import { MapaService } from '../../core/services/mapa.service';
import { buildGoogleMapsUrl, formatDistanceKm, MediaUrlPipe } from '../../core/utils/media-url';

function createPinIcon(selected: boolean): L.DivIcon {
  const fill = selected ? '#18181B' : '#E85D3F';
  const stroke = '#FFFFFF';
  const svg = `
    <div class="app-pin-wrap ${selected ? 'app-pin-wrap--selected' : ''}">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 1C7.716 1 1 7.716 1 16C1 26.5 16 39 16 39C16 39 31 26.5 31 16C31 7.716 24.284 1 16 1Z" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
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

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    html: '<div class="app-user-dot"></div>',
    className: 'app-leaflet-pin',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.page.html',
  styleUrls: ['./mapa.page.scss'],
  imports: [IonContent, IonIcon, MediaUrlPipe],
})
export class MapaPage implements OnInit, AfterViewInit, OnDestroy, ViewDidEnter {
  private readonly mapaService = inject(MapaService);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly geo = inject(GeolocationService);
  private readonly router = inject(Router);

  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private userMarker: L.Marker | null = null;
  private markerById = new Map<string, L.Marker>();
  private resizeObserver: ResizeObserver | null = null;

  readonly radios = [2, 5, 10, 25];
  readonly categorias = this.catalogos.categoriasEmprendimiento;
  readonly locating = this.geo.locating;

  readonly radioKm = signal(10);
  readonly selectedCategoriaId = signal<string | null>(null);
  readonly centerCoords = signal<GeoCoords>(PORTOVIEJO_COORDS);
  readonly usingUserLocation = signal(false);
  readonly notice = signal<string | null>(null);
  readonly loading = signal(false);
  readonly marcadores = signal<MapaMarcadorDto[]>([]);
  readonly selectedPin = signal<MapaMarcadorDto | null>(null);
  readonly failedImages = signal<Record<string, boolean>>({});

  readonly countLabel = computed(() => {
    const n = this.marcadores().length;
    if (this.loading()) return 'Buscando negocios...';
    if (n === 0) return 'Sin locales en este radio';
    return n === 1 ? '1 local encontrado' : `${n} locales encontrados`;
  });

  constructor() {
    addIcons({
      closeOutline,
      locateOutline,
      navigateOutline,
      storefrontOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadCategoriasEmprendimiento();
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.loadUbicaciones();
  }

  ionViewDidEnter(): void {
    // Evita mosaicos grises al entrar o volver al tab Mapa en Ionic
    requestAnimationFrame(() => {
      this.map?.invalidateSize();
      setTimeout(() => this.map?.invalidateSize(), 200);
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  private initMap(): void {
    const el = this.mapContainer.nativeElement;
    const { lat, lng } = this.centerCoords();

    this.map = L.map(el, {
      center: [lat, lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);

    this.map.on('click', () => {
      if (this.selectedPin()) {
        this.clearSelectedPin();
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize();
      });
      this.resizeObserver.observe(el);
    }
  }

  async usarMiUbicacion(): Promise<void> {
    this.notice.set(null);
    const res = await this.geo.requestCurrentPosition();

    if (res.coords) {
      this.centerCoords.set(res.coords);
      this.usingUserLocation.set(true);
      this.updateUserMarker(res.coords);
      this.map?.flyTo([res.coords.lat, res.coords.lng], 14, { duration: 0.6 });
      this.loadUbicaciones();
      return;
    }

    // Fallback elegante a Portoviejo sin bloquear la pantalla
    this.centerCoords.set(PORTOVIEJO_COORDS);
    this.usingUserLocation.set(false);
    this.map?.flyTo([PORTOVIEJO_COORDS.lat, PORTOVIEJO_COORDS.lng], 13, { duration: 0.6 });
    this.notice.set(
      res.error === 'denied'
        ? 'Ubicación no autorizada. Mostrando negocios en Portoviejo.'
        : 'No pudimos detectar tu GPS. Mostrando negocios en Portoviejo.',
    );
    this.loadUbicaciones();
  }

  selectRadio(km: number): void {
    if (this.radioKm() === km) return;
    this.radioKm.set(km);
    this.loadUbicaciones();
  }

  selectCategoria(categoriaId: string | null): void {
    if (this.selectedCategoriaId() === categoriaId) return;
    this.selectedCategoriaId.set(categoriaId);
    this.loadUbicaciones();
  }

  dismissNotice(): void {
    this.notice.set(null);
  }

  clearSelectedPin(): void {
    const prev = this.selectedPin();
    this.selectedPin.set(null);
    if (prev) {
      const m = this.markerById.get(prev.ubicacionId);
      m?.setIcon(createPinIcon(false));
    }
  }

  verTienda(pin: MapaMarcadorDto): void {
    void this.router.navigate(['/emprendimiento', pin.emprendimiento.slug || pin.emprendimiento.id]);
  }

  comoLlegarUrl(pin: MapaMarcadorDto): string {
    return buildGoogleMapsUrl(pin.latitud, pin.longitud);
  }

  formatDist(km: number | null | undefined): string | null {
    return formatDistanceKm(km);
  }

  markImageFailed(key: string): void {
    this.failedImages.update((prev) => ({ ...prev, [key]: true }));
  }

  private updateUserMarker(coords: GeoCoords): void {
    if (!this.map) return;
    if (this.userMarker) {
      this.userMarker.setLatLng([coords.lat, coords.lng]);
    } else {
      this.userMarker = L.marker([coords.lat, coords.lng], {
        icon: createUserLocationIcon(),
        interactive: false,
      }).addTo(this.map);
    }
  }

  private loadUbicaciones(): void {
    this.loading.set(true);
    const { lat, lng } = this.centerCoords();
    this.mapaService
      .listarUbicaciones({
        lat,
        lng,
        radioKm: this.radioKm(),
        categoriaId: this.selectedCategoriaId() ?? undefined,
      })
      .subscribe({
        next: (list) => {
          this.marcadores.set(list);
          this.renderMarkers(list);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notice.set('No pudimos cargar las ubicaciones. Revisa tu conexión.');
        },
      });
  }

  private renderMarkers(list: MapaMarcadorDto[]): void {
    if (!this.markersLayer) return;
    this.markersLayer.clearLayers();
    this.markerById.clear();

    const currentSelectedId = this.selectedPin()?.ubicacionId ?? null;
    let stillExists = false;

    for (const item of list) {
      const isSelected = item.ubicacionId === currentSelectedId;
      if (isSelected) stillExists = true;

      const marker = L.marker([item.latitud, item.longitud], {
        icon: createPinIcon(isSelected),
        title: item.emprendimiento.nombre,
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        this.selectPin(item);
      });

      marker.addTo(this.markersLayer);
      this.markerById.set(item.ubicacionId, marker);
    }

    if (currentSelectedId && !stillExists) {
      this.selectedPin.set(null);
    }
  }

  private selectPin(pin: MapaMarcadorDto): void {
    const prev = this.selectedPin();
    if (prev && prev.ubicacionId !== pin.ubicacionId) {
      this.markerById.get(prev.ubicacionId)?.setIcon(createPinIcon(false));
    }
    this.selectedPin.set(pin);
    this.markerById.get(pin.ubicacionId)?.setIcon(createPinIcon(true));
    this.map?.panTo([pin.latitud, pin.longitud], { animate: true, duration: 0.4 });
  }
}
