import type { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
  ToastController,
  type RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  closeCircleOutline,
  createOutline,
  cubeOutline,
  pauseCircleOutline,
  playCircleOutline,
  searchOutline,
  trashOutline,
} from 'ionicons/icons';

import {
  MisProductosService,
  type EstadoProducto,
  type ProductoResponseDto,
} from '../../core/services/mis-productos.service';
import { MediaUrlPipe, getProductoPriceDisplay } from '../../core/utils/media-url';

type FiltroEstado = 'todos' | EstadoProducto;

@Component({
  selector: 'app-mis-productos',
  templateUrl: './mis-productos.page.html',
  styleUrls: ['./mis-productos.page.scss'],
  imports: [
    RouterLink,
    MediaUrlPipe,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    IonTitle,
    IonToolbar,
  ],
})
export class MisProductosPage implements OnInit {
  private readonly productosService = inject(MisProductosService);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly productos = this.productosService.productos;
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly filtro = signal<FiltroEstado>('todos');
  protected readonly busqueda = signal('');
  protected readonly accionEnCursoId = signal<string | null>(null);
  protected readonly skeletons = [1, 2, 3, 4];

  protected readonly totalActivos = computed(
    () => this.productos().filter((p) => p.estado === 'activo').length,
  );
  protected readonly totalInactivos = computed(
    () => this.productos().filter((p) => p.estado === 'inactivo').length,
  );

  protected readonly productosFiltrados = computed(() => {
    const estado = this.filtro();
    const term = this.busqueda().trim().toLowerCase();
    return this.productos().filter((p) => {
      if (estado !== 'todos' && p.estado !== estado) return false;
      if (!term) return true;
      const nombre = p.nombre.toLowerCase();
      const categoria = (p.categoria?.nombre ?? '').toLowerCase();
      return nombre.includes(term) || categoria.includes(term);
    });
  });

  protected readonly tieneFiltrosActivos = computed(
    () => this.filtro() !== 'todos' || this.busqueda().trim().length > 0,
  );

  constructor() {
    addIcons({
      addOutline,
      closeCircleOutline,
      createOutline,
      cubeOutline,
      pauseCircleOutline,
      playCircleOutline,
      searchOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  ionViewWillEnter(): void {
    if (!this.loading()) {
      this.cargar(true);
    }
  }

  protected cargar(silencioso = false, refresher?: HTMLIonRefresherElement): void {
    if (!silencioso && !refresher) {
      this.loading.set(true);
    }
    this.error.set(false);

    this.productosService.listarProductos().subscribe({
      next: () => {
        this.loading.set(false);
        void refresher?.complete();
      },
      error: () => {
        if (!silencioso && !refresher) {
          this.error.set(true);
        }
        this.loading.set(false);
        void refresher?.complete();
      },
    });
  }

  protected refrescar(event: Event): void {
    const ev = event as RefresherCustomEvent;
    this.cargar(true, ev.target);
  }

  protected onBusquedaInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value ?? '';
    this.busqueda.set(value);
  }

  protected limpiarFiltros(): void {
    this.filtro.set('todos');
    this.busqueda.set('');
  }

  protected precioProducto(producto: ProductoResponseDto): { label: string; isQuote: boolean } {
    return getProductoPriceDisplay(producto);
  }

  protected fotoPrincipal(producto: ProductoResponseDto): string | null {
    return (
      producto.imagenPrincipal ??
      producto.imagenes?.find((i) => i.esPrincipal)?.url ??
      producto.imagenes?.[0]?.url ??
      null
    );
  }

  protected alternarEstado(producto: ProductoResponseDto): void {
    if (this.accionEnCursoId()) return;
    const nuevoEstado: EstadoProducto = producto.estado === 'activo' ? 'inactivo' : 'activo';
    this.accionEnCursoId.set(producto.id);

    this.productosService.cambiarEstadoProducto(producto.id, nuevoEstado).subscribe({
      next: async () => {
        this.accionEnCursoId.set(null);
        await this.showToast(
          nuevoEstado === 'activo'
            ? `"${producto.nombre}" ya está visible en tu tienda.`
            : `"${producto.nombre}" quedó pausado.`,
        );
      },
      error: async (err: HttpErrorResponse) => {
        this.accionEnCursoId.set(null);
        await this.showToast(this.extraerError(err, 'No pudimos actualizar el estado del producto.'));
      },
    });
  }

  protected async confirmarEliminar(producto: ProductoResponseDto): Promise<void> {
    if (this.accionEnCursoId()) return;

    const alert = await this.alertCtrl.create({
      header: 'Desactivar producto',
      message: `¿Seguro que quieres desactivar "${producto.nombre}"? Dejará de mostrarse a los compradores, pero podrás activarlo de nuevo cuando quieras.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Desactivar',
          role: 'destructive',
          handler: () => {
            this.ejecutarDesactivar(producto);
          },
        },
      ],
    });
    await alert.present();
  }

  private ejecutarDesactivar(producto: ProductoResponseDto): void {
    this.accionEnCursoId.set(producto.id);
    this.productosService.desactivarProducto(producto.id).subscribe({
      next: async () => {
        this.accionEnCursoId.set(null);
        await this.showToast(`"${producto.nombre}" fue desactivado.`);
      },
      error: async (err: HttpErrorResponse) => {
        this.accionEnCursoId.set(null);
        await this.showToast(this.extraerError(err, 'No pudimos desactivar el producto.'));
      },
    });
  }

  private extraerError(err: HttpErrorResponse, fallback: string): string {
    const raw = err.error?.message;
    if (typeof raw === 'string' && raw.trim()) return raw;
    if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
    return fallback;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2400,
      position: 'bottom',
      color: 'dark',
    });
    await toast.present();
  }
}
