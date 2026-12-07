import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  chatbubbleEllipsesOutline,
  flagOutline,
  globeOutline,
  heartOutline,
  imageOutline,
  locationOutline,
  logoFacebook,
  logoInstagram,
  logoTiktok,
  logoWhatsapp,
  navigateOutline,
  shareSocialOutline,
  star,
  storefrontOutline,
  timeOutline,
} from 'ionicons/icons';

import type {
  EmprendimientoDetalleDto,
  ProductoResponseDto,
  ResenaResponseDto,
} from '../core/models/explorar.models';
import { EmprendimientosService } from '../core/services/emprendimientos.service';
import { ProductosService } from '../core/services/productos.service';
import {
  buildGoogleMapsUrl,
  getProductoPriceDisplay,
  MediaUrlPipe,
} from '../core/utils/media-url';
import { ProductoDetalleSheetComponent } from '../shared/producto-detalle-sheet/producto-detalle-sheet.component';

@Component({
  selector: 'app-emprendimiento-detalle',
  templateUrl: './emprendimiento-detalle.page.html',
  styleUrls: ['./emprendimiento-detalle.page.scss'],
  imports: [
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSkeletonText,
    IonToolbar,
    MediaUrlPipe,
  ],
})
export class EmprendimientoDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly emprendimientosService = inject(EmprendimientosService);
  private readonly productosService = inject(ProductosService);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly emprendimiento = signal<EmprendimientoDetalleDto | null>(null);

  readonly productos = signal<ProductoResponseDto[]>([]);
  readonly productosLoading = signal(false);

  readonly resenas = signal<ResenaResponseDto[]>([]);
  readonly resenasPage = signal(1);
  readonly resenasTotalPages = signal(1);
  readonly resenasLoading = signal(false);

  readonly failedImages = signal<Record<string, boolean>>({});
  readonly skeletonProd = [1, 2, 3, 4];
  readonly starsArray = [1, 2, 3, 4, 5];

  readonly galeria = computed(() => {
    const emp = this.emprendimiento();
    if (!emp) return [];
    const urls: string[] = [];
    if (emp.imagenes && emp.imagenes.length > 0) {
      const sorted = [...emp.imagenes].sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal));
      for (const img of sorted) {
        if (img.url && !urls.includes(img.url)) urls.push(img.url);
      }
    }
    if (emp.imagenPrincipal && !urls.includes(emp.imagenPrincipal)) {
      urls.unshift(emp.imagenPrincipal);
    }
    return urls;
  });

  readonly ubicacionesActivas = computed(() => {
    const emp = this.emprendimiento();
    if (!emp) return [];
    return (emp.ubicaciones ?? []).filter((u) => u.estado === 'activo');
  });

  readonly whatsappUrl = computed(() => {
    const phone = this.emprendimiento()?.telefonoWhatsapp;
    if (!phone) return null;
    const digits = phone.replace(/[^\d]/g, '');
    if (!digits) return null;
    return `https://wa.me/${digits}`;
  });

  private slugOrId = '';

  constructor() {
    addIcons({
      chatbubbleEllipsesOutline,
      flagOutline,
      globeOutline,
      heartOutline,
      imageOutline,
      locationOutline,
      logoFacebook,
      logoInstagram,
      logoTiktok,
      logoWhatsapp,
      navigateOutline,
      shareSocialOutline,
      star,
      storefrontOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.slugOrId = this.route.snapshot.paramMap.get('slugOrId') ?? '';
    if (this.slugOrId) {
      this.loadEmprendimiento();
    } else {
      this.loading.set(false);
      this.error.set(true);
    }
  }

  loadEmprendimiento(): void {
    this.loading.set(true);
    this.error.set(false);
    this.emprendimientosService.obtenerDetalle(this.slugOrId).subscribe({
      next: (emp) => {
        this.emprendimiento.set(emp);
        this.loading.set(false);
        this.loadProductos(emp.id);
        this.loadResenas(emp.id, 1);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  private loadProductos(emprendimientoId: string): void {
    this.productosLoading.set(true);
    this.productosService.listar({ emprendimientoId, page: 1, limit: 24 }).subscribe({
      next: (res) => {
        this.productos.set(res.items);
        this.productosLoading.set(false);
      },
      error: () => {
        this.productosLoading.set(false);
      },
    });
  }

  loadResenas(emprendimientoId: string, page: number): void {
    this.resenasLoading.set(true);
    this.emprendimientosService.listarResenas(emprendimientoId, page, 5).subscribe({
      next: (res) => {
        this.resenas.set(page === 1 ? res.items : [...this.resenas(), ...res.items]);
        this.resenasPage.set(res.page);
        this.resenasTotalPages.set(res.totalPages || 1);
        this.resenasLoading.set(false);
      },
      error: () => {
        this.resenasLoading.set(false);
      },
    });
  }

  loadMoreResenas(): void {
    const emp = this.emprendimiento();
    if (!emp || this.resenasLoading() || this.resenasPage() >= this.resenasTotalPages()) return;
    this.loadResenas(emp.id, this.resenasPage() + 1);
  }

  async openProducto(prod: ProductoResponseDto): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: ProductoDetalleSheetComponent,
      componentProps: {
        productoId: prod.id,
        initialProducto: prod,
        showStoreLink: false,
      },
      breakpoints: [0, 0.78, 0.96],
      initialBreakpoint: 0.85,
      cssClass: 'app-sheet',
    });
    await modal.present();
  }

  async compartir(): Promise<void> {
    const emp = this.emprendimiento();
    if (!emp) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const text = `Mira ${emp.nombre} en Mapeo de Emprendimientos`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: emp.nombre, text, url: shareUrl });
        return;
      } catch {
        // Usuario canceló o navegador no soportó share
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        await this.showToast('Enlace copiado al portapapeles.');
        return;
      } catch {
        // fallback silencioso
      }
    }
    await this.showToast('Comparte este emprendimiento con tus amigos.');
  }

  async toggleFavorito(): Promise<void> {
    await this.showToast('Disponible en el siguiente módulo');
  }

  async reportar(): Promise<void> {
    await this.showToast('Disponible en el siguiente módulo');
  }

  comoLlegarUrl(lat: number, lng: number): string {
    return buildGoogleMapsUrl(lat, lng);
  }

  priceInfo(prod: ProductoResponseDto): { label: string; isQuote: boolean } {
    return getProductoPriceDisplay(prod);
  }

  socialIcon(plataforma: string): string {
    const p = plataforma.toLowerCase();
    if (p.includes('instagram')) return 'logo-instagram';
    if (p.includes('facebook')) return 'logo-facebook';
    if (p.includes('tiktok')) return 'logo-tiktok';
    if (p.includes('whatsapp')) return 'logo-whatsapp';
    return 'globe-outline';
  }

  formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat('es-EC', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  }

  markImageFailed(key: string): void {
    this.failedImages.update((prev) => ({ ...prev, [key]: true }));
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2200,
      position: 'bottom',
      color: 'dark',
    });
    await toast.present();
  }
}
