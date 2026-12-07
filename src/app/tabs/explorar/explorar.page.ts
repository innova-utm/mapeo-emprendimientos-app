import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonLabel,
  IonModal,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSkeletonText,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import type {
  InfiniteScrollCustomEvent,
  RefresherCustomEvent,
  SearchbarCustomEvent,
  SegmentCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  closeOutline,
  compassOutline,
  imageOutline,
  locationOutline,
  optionsOutline,
  pricetagOutline,
  star,
  storefrontOutline,
} from 'ionicons/icons';

import type {
  CantonResponseDto,
  EmprendimientoOrden,
  EmprendimientoResumenDto,
  ProductoResponseDto,
} from '../../core/models/explorar.models';
import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import { EmprendimientosService } from '../../core/services/emprendimientos.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { ProductosService } from '../../core/services/productos.service';
import {
  formatDistanceKm,
  getProductoPriceDisplay,
  MediaUrlPipe,
} from '../../core/utils/media-url';
import { ProductoDetalleSheetComponent } from '../../shared/producto-detalle-sheet/producto-detalle-sheet.component';

type ExplorarMode = 'emprendimientos' | 'productos';

@Component({
  selector: 'app-explorar',
  templateUrl: './explorar.page.html',
  styleUrls: ['./explorar.page.scss'],
  imports: [
    FormsModule,
    IonContent,
    IonHeader,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonLabel,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSkeletonText,
    IonToolbar,
    MediaUrlPipe,
  ],
})
export class ExplorarPage implements OnInit {
  private readonly emprendimientosService = inject(EmprendimientosService);
  private readonly productosService = inject(ProductosService);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly geo = inject(GeolocationService);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);

  readonly mode = signal<ExplorarMode>('emprendimientos');
  readonly searchQuery = signal('');

  // Catálogos cacheados
  readonly categoriasEmprendimiento = this.catalogos.categoriasEmprendimiento;
  readonly categoriasProducto = this.catalogos.categoriasProducto;
  readonly provincias = this.catalogos.provincias;
  readonly cantonesDraft = signal<CantonResponseDto[]>([]);
  readonly loadingCantones = signal(false);

  // Filtros aplicados: Emprendimientos
  readonly empCategoriaId = signal<string | null>(null);
  readonly empProvinciaId = signal<string | null>(null);
  readonly empCantonId = signal<string | null>(null);
  readonly empOrden = signal<EmprendimientoOrden>('recientes');

  // Filtros aplicados: Productos
  readonly prodCategoriaId = signal<string | null>(null);
  readonly prodPrecioMin = signal<number | null>(null);
  readonly prodPrecioMax = signal<number | null>(null);

  // Estado del modal de filtros (borrador)
  readonly filterModalOpen = signal(false);
  draftProvinciaId = '';
  draftCantonId = '';
  draftOrden: EmprendimientoOrden = 'recientes';
  draftProdCategoriaId = '';
  draftPrecioMin = '';
  draftPrecioMax = '';

  // Listados y paginación
  readonly emprendimientos = signal<EmprendimientoResumenDto[]>([]);
  readonly empPage = signal(1);
  readonly empTotalPages = signal(1);
  readonly empLoading = signal(false);
  readonly empError = signal(false);

  readonly productos = signal<ProductoResponseDto[]>([]);
  readonly prodPage = signal(1);
  readonly prodTotalPages = signal(1);
  readonly prodLoading = signal(false);
  readonly prodError = signal(false);

  readonly failedImages = signal<Record<string, boolean>>({});
  readonly skeletonEmp = [1, 2, 3, 4];
  readonly skeletonProd = [1, 2, 3, 4, 5, 6];

  readonly activeCategories = computed(() =>
    this.mode() === 'emprendimientos'
      ? this.categoriasEmprendimiento()
      : this.categoriasProducto(),
  );

  readonly selectedCategoryId = computed(() =>
    this.mode() === 'emprendimientos' ? this.empCategoriaId() : this.prodCategoriaId(),
  );

  readonly activeFilterCount = computed(() => {
    if (this.mode() === 'emprendimientos') {
      let count = 0;
      if (this.empProvinciaId()) count++;
      if (this.empCantonId()) count++;
      if (this.empOrden() !== 'recientes') count++;
      return count;
    }
    let count = 0;
    if (this.prodCategoriaId()) count++;
    if (this.prodPrecioMin() != null) count++;
    if (this.prodPrecioMax() != null) count++;
    return count;
  });

  readonly hasAnyFilter = computed(() => {
    if (this.searchQuery().trim().length > 0) return true;
    if (this.selectedCategoryId()) return true;
    return this.activeFilterCount() > 0;
  });

  readonly canLoadMore = computed(() =>
    this.mode() === 'emprendimientos'
      ? this.empPage() < this.empTotalPages()
      : this.prodPage() < this.prodTotalPages(),
  );

  constructor() {
    addIcons({
      closeOutline,
      compassOutline,
      imageOutline,
      locationOutline,
      optionsOutline,
      pricetagOutline,
      star,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadCategoriasEmprendimiento();
    this.catalogos.loadCategoriasProducto();
    this.catalogos.loadProvincias();
    this.loadEmprendimientos(true);
  }

  onSegmentChange(ev: SegmentCustomEvent): void {
    const val = ev.detail.value as ExplorarMode | undefined;
    if (!val || val === this.mode()) return;
    this.mode.set(val);
    if (val === 'emprendimientos' && this.emprendimientos().length === 0 && !this.empLoading()) {
      this.loadEmprendimientos(true);
    } else if (val === 'productos' && this.productos().length === 0 && !this.prodLoading()) {
      this.loadProductos(true);
    }
  }

  onSearchInput(ev: SearchbarCustomEvent): void {
    const next = (ev.detail.value ?? '').trim();
    if (next === this.searchQuery()) return;
    this.searchQuery.set(next);
    this.reloadCurrent();
  }

  onSearchClear(): void {
    if (!this.searchQuery()) return;
    this.searchQuery.set('');
    this.reloadCurrent();
  }

  onCategorySelect(categoriaId: string | null): void {
    if (this.mode() === 'emprendimientos') {
      if (this.empCategoriaId() === categoriaId) return;
      this.empCategoriaId.set(categoriaId);
      this.loadEmprendimientos(true);
    } else {
      if (this.prodCategoriaId() === categoriaId) return;
      this.prodCategoriaId.set(categoriaId);
      this.loadProductos(true);
    }
  }

  openFilters(): void {
    if (this.mode() === 'emprendimientos') {
      this.draftProvinciaId = this.empProvinciaId() ?? '';
      this.draftCantonId = this.empCantonId() ?? '';
      this.draftOrden = this.empOrden();
      if (this.draftProvinciaId) {
        this.fetchCantonesForDraft(this.draftProvinciaId);
      } else {
        this.cantonesDraft.set([]);
      }
    } else {
      this.draftProdCategoriaId = this.prodCategoriaId() ?? '';
      this.draftPrecioMin = this.prodPrecioMin() != null ? String(this.prodPrecioMin()) : '';
      this.draftPrecioMax = this.prodPrecioMax() != null ? String(this.prodPrecioMax()) : '';
    }
    this.filterModalOpen.set(true);
  }

  closeFilters(): void {
    this.filterModalOpen.set(false);
  }

  onDraftProvinciaChange(): void {
    this.draftCantonId = '';
    if (!this.draftProvinciaId) {
      this.cantonesDraft.set([]);
      return;
    }
    this.fetchCantonesForDraft(this.draftProvinciaId);
  }

  private fetchCantonesForDraft(provinciaId: string): void {
    this.loadingCantones.set(true);
    this.catalogos.getCantones(provinciaId).subscribe({
      next: (list) => {
        this.cantonesDraft.set(list);
        this.loadingCantones.set(false);
      },
      error: () => {
        this.cantonesDraft.set([]);
        this.loadingCantones.set(false);
      },
    });
  }

  async applyFilters(): Promise<void> {
    if (this.mode() === 'emprendimientos') {
      let ordenToApply = this.draftOrden;
      if (ordenToApply === 'proximidad' && !this.geo.coords()) {
        const res = await this.geo.requestCurrentPosition();
        if (!res.coords) {
          ordenToApply = 'recientes';
          const toast = await this.toastCtrl.create({
            message: 'No pudimos obtener tu ubicación. Mostrando los más recientes.',
            duration: 2800,
            position: 'bottom',
          });
          await toast.present();
        }
      }
      this.empProvinciaId.set(this.draftProvinciaId || null);
      this.empCantonId.set(this.draftCantonId || null);
      this.empOrden.set(ordenToApply);
      this.filterModalOpen.set(false);
      this.loadEmprendimientos(true);
    } else {
      const min = this.draftPrecioMin.trim() !== '' ? Number(this.draftPrecioMin) : null;
      const max = this.draftPrecioMax.trim() !== '' ? Number(this.draftPrecioMax) : null;
      this.prodCategoriaId.set(this.draftProdCategoriaId || null);
      this.prodPrecioMin.set(min != null && !Number.isNaN(min) && min >= 0 ? min : null);
      this.prodPrecioMax.set(max != null && !Number.isNaN(max) && max >= 0 ? max : null);
      this.filterModalOpen.set(false);
      this.loadProductos(true);
    }
  }

  resetModalFilters(): void {
    if (this.mode() === 'emprendimientos') {
      this.draftProvinciaId = '';
      this.draftCantonId = '';
      this.draftOrden = 'recientes';
      this.cantonesDraft.set([]);
    } else {
      this.draftProdCategoriaId = '';
      this.draftPrecioMin = '';
      this.draftPrecioMax = '';
    }
  }

  clearAllFilters(): void {
    this.searchQuery.set('');
    if (this.mode() === 'emprendimientos') {
      this.empCategoriaId.set(null);
      this.empProvinciaId.set(null);
      this.empCantonId.set(null);
      this.empOrden.set('recientes');
      this.loadEmprendimientos(true);
    } else {
      this.prodCategoriaId.set(null);
      this.prodPrecioMin.set(null);
      this.prodPrecioMax.set(null);
      this.loadProductos(true);
    }
  }

  reloadCurrent(): void {
    if (this.mode() === 'emprendimientos') {
      this.loadEmprendimientos(true);
    } else {
      this.loadProductos(true);
    }
  }

  onRefresh(ev: RefresherCustomEvent): void {
    const complete = () => void ev.target.complete();
    if (this.mode() === 'emprendimientos') {
      this.loadEmprendimientos(true, complete);
    } else {
      this.loadProductos(true, complete);
    }
  }

  onInfinite(ev: InfiniteScrollCustomEvent): void {
    const complete = () => void ev.target.complete();
    if (!this.canLoadMore()) {
      complete();
      return;
    }
    if (this.mode() === 'emprendimientos') {
      this.loadEmprendimientos(false, complete);
    } else {
      this.loadProductos(false, complete);
    }
  }

  private loadEmprendimientos(reset: boolean, done?: () => void): void {
    const nextPage = reset ? 1 : this.empPage() + 1;
    if (reset) {
      this.empLoading.set(true);
      this.empError.set(false);
    }
    const coords = this.geo.coords();
    this.emprendimientosService
      .listar({
        page: nextPage,
        limit: 12,
        q: this.searchQuery() || undefined,
        categoriaId: this.empCategoriaId() ?? undefined,
        provinciaId: this.empProvinciaId() ?? undefined,
        cantonId: this.empCantonId() ?? undefined,
        orden: this.empOrden(),
        lat: coords?.lat,
        lng: coords?.lng,
      })
      .subscribe({
        next: (res) => {
          this.emprendimientos.set(reset ? res.items : [...this.emprendimientos(), ...res.items]);
          this.empPage.set(res.meta.page);
          this.empTotalPages.set(res.meta.totalPages || 1);
          this.empLoading.set(false);
          done?.();
        },
        error: () => {
          if (reset) this.empError.set(true);
          this.empLoading.set(false);
          done?.();
        },
      });
  }

  private loadProductos(reset: boolean, done?: () => void): void {
    const nextPage = reset ? 1 : this.prodPage() + 1;
    if (reset) {
      this.prodLoading.set(true);
      this.prodError.set(false);
    }
    this.productosService
      .listar({
        page: nextPage,
        limit: 12,
        q: this.searchQuery() || undefined,
        categoriaId: this.prodCategoriaId() ?? undefined,
        precioMin: this.prodPrecioMin() ?? undefined,
        precioMax: this.prodPrecioMax() ?? undefined,
      })
      .subscribe({
        next: (res) => {
          this.productos.set(reset ? res.items : [...this.productos(), ...res.items]);
          this.prodPage.set(res.meta.page);
          this.prodTotalPages.set(res.meta.totalPages || 1);
          this.prodLoading.set(false);
          done?.();
        },
        error: () => {
          if (reset) this.prodError.set(true);
          this.prodLoading.set(false);
          done?.();
        },
      });
  }

  openEmprendimiento(emp: EmprendimientoResumenDto): void {
    void this.router.navigate(['/emprendimiento', emp.slug || emp.id]);
  }

  async openProducto(prod: ProductoResponseDto): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: ProductoDetalleSheetComponent,
      componentProps: {
        productoId: prod.id,
        initialProducto: prod,
        showStoreLink: true,
      },
      breakpoints: [0, 0.78, 0.96],
      initialBreakpoint: 0.85,
      cssClass: 'app-sheet',
    });
    await modal.present();
  }

  formatDist(km: number | null | undefined): string | null {
    return formatDistanceKm(km);
  }

  priceInfo(prod: ProductoResponseDto): { label: string; isQuote: boolean } {
    return getProductoPriceDisplay(prod);
  }

  markImageFailed(key: string): void {
    this.failedImages.update((prev) => ({ ...prev, [key]: true }));
  }
}
