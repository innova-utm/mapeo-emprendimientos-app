import { Component, inject, signal, type OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  compassOutline,
  heart,
  heartDislikeOutline,
  imageOutline,
  storefrontOutline,
} from 'ionicons/icons';

import type {
  EmprendimientoFavoritoResponseDto,
  ProductoFavoritoResponseDto,
} from '../../core/models/bloque3.models';
import { FavoritosService } from '../../core/services/favoritos.service';
import { MediaUrlPipe } from '../../core/utils/media-url';
import { ProductoDetalleSheetComponent } from '../../shared/producto-detalle-sheet/producto-detalle-sheet.component';

type SegmentoFavoritos = 'emprendimientos' | 'productos';

@Component({
  selector: 'app-favoritos',
  templateUrl: './favoritos.page.html',
  styleUrls: ['./favoritos.page.scss'],
  imports: [
    RouterLink,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonLabel,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonSkeletonText,
    IonTitle,
    IonToolbar,
    MediaUrlPipe,
  ],
})
export class FavoritosPage implements OnInit {
  protected readonly favoritos = inject(FavoritosService);
  private readonly router = inject(Router);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly segmento = signal<SegmentoFavoritos>('emprendimientos');
  protected readonly error = signal(false);
  protected readonly failedImages = signal<Record<string, boolean>>({});
  protected readonly skeletons = [1, 2, 3, 4];

  constructor() {
    addIcons({
      compassOutline,
      heart,
      heartDislikeOutline,
      imageOutline,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    this.cargarTodo();
  }

  protected cambiarSegmento(event: CustomEvent): void {
    const val = event.detail?.value;
    if (val === 'emprendimientos' || val === 'productos') {
      this.segmento.set(val);
    }
  }

  protected cargarTodo(refresher?: HTMLIonRefresherElement): void {
    this.error.set(false);
    let pendientes = 2;
    const done = () => {
      pendientes -= 1;
      if (pendientes <= 0) void refresher?.complete();
    };

    this.favoritos.loadEmprendimientos().subscribe({
      next: () => done(),
      error: () => {
        if (!refresher) this.error.set(true);
        done();
      },
    });
    this.favoritos.loadProductos().subscribe({
      next: () => done(),
      error: () => {
        if (!refresher) this.error.set(true);
        done();
      },
    });
  }

  protected refrescar(event: Event): void {
    this.cargarTodo(event.target as HTMLIonRefresherElement);
  }

  protected abrirEmprendimiento(fav: EmprendimientoFavoritoResponseDto): void {
    if (fav.estado !== 'activo') {
      void this.showToast('Este emprendimiento no está disponible en este momento.');
      return;
    }
    void this.router.navigate(['/emprendimiento', fav.slug || fav.emprendimientoId]);
  }

  protected async abrirProducto(fav: ProductoFavoritoResponseDto): Promise<void> {
    if (fav.estado !== 'activo' || fav.emprendimientoEstado !== 'activo') {
      await this.showToast('Este producto ya no está disponible.');
      return;
    }
    const modal = await this.modalCtrl.create({
      component: ProductoDetalleSheetComponent,
      componentProps: {
        productoId: fav.productoId,
        emprendimientoFallback: {
          id: fav.emprendimientoId,
          nombre: fav.emprendimientoNombre,
        },
        showStoreLink: true,
      },
      breakpoints: [0, 0.78, 0.96],
      initialBreakpoint: 0.85,
      cssClass: 'app-sheet',
    });
    await modal.present();
  }

  protected quitarEmprendimiento(event: Event, fav: EmprendimientoFavoritoResponseDto): void {
    event.stopPropagation();
    this.favoritos.quitarEmprendimiento(fav.emprendimientoId).subscribe({
      next: () => void this.showToast(`${fav.nombre} se quitó de favoritos.`),
      error: () => void this.showToast('No pudimos quitarlo. Inténtalo de nuevo.'),
    });
  }

  protected quitarProducto(event: Event, fav: ProductoFavoritoResponseDto): void {
    event.stopPropagation();
    this.favoritos.quitarProducto(fav.productoId).subscribe({
      next: () => void this.showToast(`${fav.nombre} se quitó de favoritos.`),
      error: () => void this.showToast('No pudimos quitarlo. Inténtalo de nuevo.'),
    });
  }

  protected estadoBadgeProducto(fav: ProductoFavoritoResponseDto): string | null {
    if (fav.emprendimientoEstado === 'suspendido') return 'Tienda suspendida';
    if (fav.emprendimientoEstado === 'inactivo') return 'Tienda inactiva';
    if (fav.estado === 'inactivo') return 'Producto inactivo';
    return null;
  }

  protected markImageFailed(id: string): void {
    this.failedImages.update((prev) => ({ ...prev, [id]: true }));
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2100,
      position: 'bottom',
      color: 'dark',
    });
    await toast.present();
  }
}
