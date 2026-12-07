import type { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  AlertController,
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
  callOutline,
  checkmarkCircle,
  checkmarkDoneOutline,
  closeCircleOutline,
  logoWhatsapp,
  personOutline,
  receiptOutline,
  timeOutline,
} from 'ionicons/icons';

import {
  PedidosVendedorService,
  buildWhatsappCompradorUrl,
  getTransicionesValidas,
  type DetallePedidoResponseDto,
  type EstadoPedido,
  type PedidoResponseDto,
} from '../../core/services/pedidos-vendedor.service';
import { formatFechaHoraEc, toNumericValue } from '../../core/utils/date-ec';
import { formatCurrency } from '../../core/utils/media-url';

const LABELS_ESTADO: Record<EstadoPedido, string> = {
  nuevo: 'Nuevo',
  confirmado: 'Confirmado',
  preparando: 'Preparando',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

interface AccionTransicion {
  destino: EstadoPedido;
  label: string;
  cssClass: string;
  icono: string;
  requiereConfirmacion: boolean;
}

const ACCIONES_DESTINO: Record<Exclude<EstadoPedido, 'nuevo'>, Omit<AccionTransicion, 'destino'>> = {
  confirmado: {
    label: 'Confirmar pedido',
    cssClass: 'app-btn app-btn--primary',
    icono: 'checkmark-done-outline',
    requiereConfirmacion: false,
  },
  preparando: {
    label: 'Marcar en preparación',
    cssClass: 'app-btn app-btn--primary',
    icono: 'time-outline',
    requiereConfirmacion: false,
  },
  entregado: {
    label: 'Marcar como entregado',
    cssClass: 'app-btn app-btn--whatsapp',
    icono: 'checkmark-circle',
    requiereConfirmacion: false,
  },
  cancelado: {
    label: 'Cancelar pedido',
    cssClass: 'app-btn app-btn--ghost btn-cancel',
    icono: 'close-circle-outline',
    requiereConfirmacion: true,
  },
};

@Component({
  selector: 'app-pedido-recibido-detalle',
  templateUrl: './pedido-recibido-detalle.page.html',
  styleUrls: ['./pedido-recibido-detalle.page.scss'],
  imports: [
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
export class PedidoRecibidoDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly pedidosService = inject(PedidosVendedorService);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly pedido = signal<PedidoResponseDto | null>(null);
  protected readonly actualizando = signal<EstadoPedido | null>(null);

  private pedidoId = '';

  protected readonly whatsappUrl = computed(() => {
    const ped = this.pedido();
    if (!ped) return null;
    return buildWhatsappCompradorUrl(ped);
  });

  protected readonly accionesValidas = computed<AccionTransicion[]>(() => {
    const ped = this.pedido();
    if (!ped) return [];
    const destinos = getTransicionesValidas(ped.estado);
    return destinos
      .filter((d): d is Exclude<EstadoPedido, 'nuevo'> => d !== 'nuevo')
      .map((destino) => ({
        destino,
        ...ACCIONES_DESTINO[destino],
      }));
  });

  constructor() {
    addIcons({
      callOutline,
      checkmarkCircle,
      checkmarkDoneOutline,
      closeCircleOutline,
      logoWhatsapp,
      personOutline,
      receiptOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.pedidoId = this.route.snapshot.paramMap.get('pedidoId') ?? '';
    if (this.pedidoId) {
      this.cargarPedido();
    } else {
      this.loading.set(false);
      this.error.set(true);
    }
  }

  protected cargarPedido(): void {
    this.loading.set(true);
    this.error.set(false);
    this.pedidosService.obtenerDetalle(this.pedidoId).subscribe({
      next: (ped) => {
        this.pedido.set(ped);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  protected async ejecutarAccion(accion: AccionTransicion): Promise<void> {
    if (this.actualizando()) return;

    if (accion.requiereConfirmacion) {
      const ped = this.pedido();
      const alert = await this.alertCtrl.create({
        header: 'Cancelar pedido',
        message: `¿Seguro que quieres cancelar el pedido ${ped?.codigoPedido ?? ''}? Esta acción no se puede deshacer.`,
        buttons: [
          { text: 'Volver', role: 'cancel' },
          {
            text: 'Sí, cancelar',
            role: 'destructive',
            handler: () => {
              this.aplicarCambioEstado(accion.destino);
            },
          },
        ],
      });
      await alert.present();
      return;
    }

    this.aplicarCambioEstado(accion.destino);
  }

  private aplicarCambioEstado(nuevoEstado: EstadoPedido): void {
    const ped = this.pedido();
    if (!ped || this.actualizando()) return;

    this.actualizando.set(nuevoEstado);
    this.pedidosService.actualizarEstado(ped.id, nuevoEstado).subscribe({
      next: async (actualizado) => {
        this.pedido.set(actualizado);
        this.actualizando.set(null);
        await this.showToast(`Pedido marcado como ${this.labelEstado(actualizado.estado).toLowerCase()}.`);
      },
      error: async (err: HttpErrorResponse) => {
        this.actualizando.set(null);
        const raw = err.error?.message;
        const msg =
          typeof raw === 'string' && raw.trim()
            ? raw
            : 'No pudimos actualizar el estado del pedido. Inténtalo de nuevo.';
        await this.showToast(msg);
      },
    });
  }

  protected labelEstado(estado: EstadoPedido): string {
    return LABELS_ESTADO[estado] ?? estado;
  }

  protected fechaEc(iso: string | null | undefined): string {
    return formatFechaHoraEc(iso);
  }

  protected formatDetallePrecio(det: DetallePedidoResponseDto): string {
    const unit = toNumericValue(det.precioUnitario);
    if (det.requiereCotizacion || unit === null) {
      return 'A cotizar por WhatsApp';
    }
    return formatCurrency(unit * det.cantidad);
  }

  protected formatDetalleUnitario(det: DetallePedidoResponseDto): string {
    const unit = toNumericValue(det.precioUnitario);
    if (det.requiereCotizacion || unit === null) {
      return 'Precio a coordinar';
    }
    return `${formatCurrency(unit)} c/u`;
  }

  protected formatTotal(ped: PedidoResponseDto): string {
    const total = toNumericValue(ped.totalReferencial);
    if (total === null) return 'A cotizar por WhatsApp';
    return ped.tieneItemsPorCotizar ? `${formatCurrency(total)} + a cotizar` : formatCurrency(total);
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
