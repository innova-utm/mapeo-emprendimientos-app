import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  cartOutline,
  chatboxEllipsesOutline,
  chevronDownOutline,
  chevronUpOutline,
  compassOutline,
  imageOutline,
  informationCircleOutline,
  removeOutline,
  storefrontOutline,
  trashOutline,
} from 'ionicons/icons';

import { AuthService } from '../../core/auth/auth.service';
import { CartService, type CartGrupoTienda, type CartItem } from '../../core/cart/cart.service';
import { PedidosService } from '../../core/services/pedidos.service';
import { formatCurrency, MediaUrlPipe } from '../../core/utils/media-url';
import { PedidoConfirmacionModalComponent } from './pedido-confirmacion-modal.component';

@Component({
  selector: 'app-carrito',
  templateUrl: './carrito.page.html',
  styleUrls: ['./carrito.page.scss'],
  imports: [
    RouterLink,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToolbar,
    MediaUrlPipe,
  ],
})
export class CarritoPage {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  private readonly pedidosService = inject(PedidosService);
  private readonly router = inject(Router);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly enviando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly notasAbiertas = signal<Record<string, boolean>>({});
  protected readonly failedImages = signal<Record<string, boolean>>({});

  constructor() {
    addIcons({
      addOutline,
      cartOutline,
      chatboxEllipsesOutline,
      chevronDownOutline,
      chevronUpOutline,
      compassOutline,
      imageOutline,
      informationCircleOutline,
      removeOutline,
      storefrontOutline,
      trashOutline,
    });
  }

  protected toggleNota(emprendimientoId: string): void {
    this.notasAbiertas.update((prev) => ({
      ...prev,
      [emprendimientoId]: !prev[emprendimientoId],
    }));
  }

  protected isNotaAbierta(grupo: CartGrupoTienda): boolean {
    return !!this.notasAbiertas()[grupo.emprendimientoId] || grupo.notaComprador.trim().length > 0;
  }

  protected onNotaInput(emprendimientoId: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.cart.setNota(emprendimientoId, value);
  }

  protected formatItemPrice(item: CartItem): string {
    if (item.requiereCotizacion || item.precioUnitario === null) {
      return 'A cotizar por WhatsApp';
    }
    return formatCurrency(item.precioUnitario * item.cantidad);
  }

  protected formatUnitPrice(item: CartItem): string {
    if (item.requiereCotizacion || item.precioUnitario === null) {
      return 'Precio a coordinar';
    }
    return `${formatCurrency(item.precioUnitario)} c/u`;
  }

  protected formatSubtotal(grupo: CartGrupoTienda): string {
    if (!grupo.tienePrecios) {
      return 'A cotizar por WhatsApp';
    }
    return grupo.tieneItemsPorCotizar
      ? `${formatCurrency(grupo.subtotalReferencial)} + a cotizar`
      : formatCurrency(grupo.subtotalReferencial);
  }

  protected formatTotalGlobal(): string {
    if (!this.cart.tienePreciosGlobal()) {
      return 'A cotizar por WhatsApp';
    }
    const base = formatCurrency(this.cart.totalReferencialGlobal());
    return this.cart.tieneItemsPorCotizarGlobal() ? `${base} + a cotizar` : base;
  }

  protected markImageFailed(id: string): void {
    this.failedImages.update((prev) => ({ ...prev, [id]: true }));
  }

  protected async generarPedidos(): Promise<void> {
    if (this.cart.totalItems() === 0 || this.enviando()) return;
    this.errorServidor.set(null);

    if (!this.auth.isAuthenticated()) {
      const toast = await this.toastCtrl.create({
        message: 'Inicia sesión para generar tu pedido. Tu carrito queda guardado.',
        duration: 2400,
        position: 'top',
        color: 'dark',
      });
      await toast.present();
      await this.router.navigate(['/auth'], {
        queryParams: { returnUrl: '/tabs/carrito' },
      });
      return;
    }

    const dto = this.cart.buildCrearPedidoDto();
    this.enviando.set(true);

    this.pedidosService.crearPedidos(dto).subscribe({
      next: async (creados) => {
        this.enviando.set(false);
        this.cart.clear();
        const modal = await this.modalCtrl.create({
          component: PedidoConfirmacionModalComponent,
          componentProps: { pedidos: creados },
        });
        await modal.present();
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.errorServidor.set(this.extractErrorMessage(err));
      },
    });
  }

  private extractErrorMessage(err: HttpErrorResponse): string {
    const apiMsg = err.error?.message;
    if (typeof apiMsg === 'string' && apiMsg.trim()) return apiMsg;
    if (Array.isArray(apiMsg) && apiMsg.length > 0) return String(apiMsg[0]);
    if (err.status === 401) return 'Tu sesión venció. Inicia sesión nuevamente para confirmar tu pedido.';
    if (err.status === 400 || err.status === 404) {
      return 'Algún producto o presentación ya no está disponible. Revisa tu carrito e inténtalo de nuevo.';
    }
    return 'No pudimos generar tu pedido. Revisa tu conexión e inténtalo otra vez.';
  }
}
