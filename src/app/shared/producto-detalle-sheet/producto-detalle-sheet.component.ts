import { Component, Input, computed, inject, signal, type OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSkeletonText,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  bagAddOutline,
  checkmarkCircle,
  closeOutline,
  imageOutline,
  removeOutline,
  storefrontOutline,
} from 'ionicons/icons';

import { CartState } from '../../core/cart/cart.state';
import type { PresentacionResponseDto, ProductoResponseDto } from '../../core/models/explorar.models';
import { ProductosService } from '../../core/services/productos.service';
import { getPresentacionPriceLabel, MediaUrlPipe } from '../../core/utils/media-url';

@Component({
  selector: 'app-producto-detalle-sheet',
  templateUrl: './producto-detalle-sheet.component.html',
  styleUrls: ['./producto-detalle-sheet.component.scss'],
  imports: [IonContent, IonIcon, IonSkeletonText, MediaUrlPipe],
})
export class ProductoDetalleSheetComponent implements OnInit {
  private readonly productosService = inject(ProductosService);
  private readonly cartState = inject(CartState);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);

  @Input() productoId?: string;
  @Input() initialProducto?: ProductoResponseDto;
  @Input() showStoreLink = true;

  readonly producto = signal<ProductoResponseDto | null>(null);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly selectedPresentacionId = signal<string | null>(null);
  readonly cantidad = signal(1);
  readonly failedImages = signal<Record<string, boolean>>({});

  readonly imagenes = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const urls: string[] = [];
    if (p.imagenes && p.imagenes.length > 0) {
      const sorted = [...p.imagenes].sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal));
      for (const img of sorted) {
        if (img.url && !urls.includes(img.url)) urls.push(img.url);
      }
    }
    if (p.imagenPrincipal && !urls.includes(p.imagenPrincipal)) {
      urls.unshift(p.imagenPrincipal);
    }
    return urls;
  });

  readonly presentacionesActivas = computed<PresentacionResponseDto[]>(() => {
    const p = this.producto();
    if (!p) return [];
    return (p.presentaciones ?? []).filter((pr) => pr.estado === 'activo');
  });

  readonly selectedPresentacion = computed<PresentacionResponseDto | null>(() => {
    const list = this.presentacionesActivas();
    if (list.length === 0) return null;
    const id = this.selectedPresentacionId();
    return list.find((pr) => pr.id === id) ?? list[0];
  });

  readonly totalLabel = computed(() => {
    const pres = this.selectedPresentacion();
    if (!pres) return 'A cotizar por WhatsApp';
    if (pres.requiereCotizacion || pres.precio == null) {
      return 'A cotizar por WhatsApp';
    }
    const subtotal = Number(pres.precio) * this.cantidad();
    return `$${subtotal.toFixed(2)}`;
  });

  constructor() {
    addIcons({
      addOutline,
      bagAddOutline,
      checkmarkCircle,
      closeOutline,
      imageOutline,
      removeOutline,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    if (this.initialProducto) {
      this.setProducto(this.initialProducto);
    }
    const id = this.productoId ?? this.initialProducto?.id;
    if (id) {
      this.fetchDetalle(id);
    }
  }

  private setProducto(p: ProductoResponseDto): void {
    this.producto.set(p);
    const activas = (p.presentaciones ?? []).filter((pr) => pr.estado === 'activo');
    if (activas.length > 0 && !activas.some((pr) => pr.id === this.selectedPresentacionId())) {
      this.selectedPresentacionId.set(activas[0].id);
    }
  }

  private fetchDetalle(id: string): void {
    if (!this.producto()) {
      this.loading.set(true);
    }
    this.error.set(false);
    this.productosService.obtenerDetalle(id).subscribe({
      next: (det) => {
        this.setProducto(det);
        this.loading.set(false);
      },
      error: () => {
        if (!this.producto()) {
          this.error.set(true);
        }
        this.loading.set(false);
      },
    });
  }

  selectPresentacion(id: string): void {
    this.selectedPresentacionId.set(id);
  }

  decCantidad(): void {
    this.cantidad.update((c) => Math.max(1, c - 1));
  }

  incCantidad(): void {
    this.cantidad.update((c) => Math.min(99, c + 1));
  }

  formatPresentacionPrice(pres: PresentacionResponseDto): string {
    return getPresentacionPriceLabel(pres);
  }

  markImageFailed(url: string): void {
    this.failedImages.update((prev) => ({ ...prev, [url]: true }));
  }

  async addToCart(): Promise<void> {
    const prod = this.producto();
    const pres = this.selectedPresentacion();
    if (!prod || !pres) return;

    this.cartState.addItemPreview({
      productoId: prod.id,
      productoNombre: prod.nombre,
      presentacionId: pres.id,
      presentacionNombre: pres.nombre,
      cantidad: this.cantidad(),
      precioUnitario: pres.requiereCotizacion || pres.precio == null ? null : Number(pres.precio),
      requiereCotizacion: pres.requiereCotizacion,
    });

    const toast = await this.toastCtrl.create({
      message: `${this.cantidad()} × ${prod.nombre} (${pres.nombre}) añadido. Carrito completo llega en el siguiente módulo.`,
      duration: 2400,
      position: 'bottom',
      color: 'dark',
    });
    await toast.present();
    await this.modalCtrl.dismiss({ added: true });
  }

  async irATienda(): Promise<void> {
    const slug = this.producto()?.emprendimiento?.slug ?? this.producto()?.emprendimiento?.id;
    await this.modalCtrl.dismiss();
    if (slug) {
      await this.router.navigate(['/emprendimiento', slug]);
    }
  }

  dismiss(): void {
    void this.modalCtrl.dismiss();
  }
}
