import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  checkmarkCircle,
  checkmarkDoneOutline,
  flagOutline,
  logoWhatsapp,
  star,
  starOutline,
  storefrontOutline,
} from 'ionicons/icons';

import type {
  DetallePedidoResponseDto,
  EstadoPedido,
  PedidoResponseDto,
} from '../../core/models/bloque3.models';
import type { ResenaResponseDto } from '../../core/models/explorar.models';
import { EmprendimientosService } from '../../core/services/emprendimientos.service';
import { PedidosService } from '../../core/services/pedidos.service';
import { ResenasService } from '../../core/services/resenas.service';
import { formatFechaHoraEc, toNumericValue } from '../../core/utils/date-ec';
import { formatCurrency } from '../../core/utils/media-url';
import { ReporteSheetComponent } from '../../shared/reporte-sheet/reporte-sheet.component';
import { ResenaSheetComponent } from '../../shared/resena-sheet/resena-sheet.component';

const LABELS_ESTADO: Record<EstadoPedido, string> = {
  nuevo: 'Nuevo',
  confirmado: 'Confirmado',
  preparando: 'Preparando',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

@Component({
  selector: 'app-pedido-detalle',
  templateUrl: './pedido-detalle.page.html',
  styleUrls: ['./pedido-detalle.page.scss'],
  imports: [
    RouterLink,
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
export class PedidoDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly pedidosService = inject(PedidosService);
  private readonly emprendimientosService = inject(EmprendimientosService);
  private readonly resenasService = inject(ResenasService);
  private readonly modalCtrl = inject(ModalController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly pedido = signal<PedidoResponseDto | null>(null);
  protected readonly confirmando = signal(false);
  protected readonly resena = signal<ResenaResponseDto | null>(null);
  protected readonly telefonoTienda = signal<string | null>(null);
  protected readonly starsArray = [1, 2, 3, 4, 5];

  private pedidoId = '';

  protected readonly whatsappUrl = computed(() => {
    const ped = this.pedido();
    if (!ped || ped.estado === 'cancelado') return null;
    const cached = this.pedidosService.getCachedWhatsappUrl(ped.id);
    if (cached) return cached;

    const tel = this.telefonoTienda();
    if (!tel) return null;
    const digits = tel.replace(/[^\d]/g, '');
    if (!digits) return null;
    const texto = `Hola ${ped.nombreEmprendimiento}, te escribo por mi pedido ${ped.codigoPedido}.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(texto)}`;
  });

  protected readonly puedeConfirmarRecepcion = computed(() => {
    const ped = this.pedido();
    if (!ped) return false;
    return !ped.compradorConfirmoRecepcion && ped.estado !== 'cancelado';
  });

  protected readonly puedeCalificar = computed(() => {
    const ped = this.pedido();
    if (!ped) return false;
    return (
      ped.estado === 'entregado' ||
      ped.estado === 'confirmado' ||
      ped.compradorConfirmoRecepcion
    );
  });

  constructor() {
    addIcons({
      bagHandleOutline,
      checkmarkCircle,
      checkmarkDoneOutline,
      flagOutline,
      logoWhatsapp,
      star,
      starOutline,
      storefrontOutline,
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
        this.cargarDatosAuxiliares(ped);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  private cargarDatosAuxiliares(ped: PedidoResponseDto): void {
    // 1. Revisar si ya hay reseña en caché o en el listado del emprendimiento
    const cachedResena = this.resenasService.getCachedByPedido(ped.id);
    if (cachedResena) {
      this.resena.set(cachedResena);
    } else {
      this.resenasService.listarPorEmprendimiento(ped.emprendimientoId, 1, 50).subscribe({
        next: (res) => {
          const mine = res.items.find((r) => r.pedidoId === ped.id) ?? null;
          if (mine) {
            this.resenasService.cacheResena(mine);
            this.resena.set(mine);
          }
        },
        error: () => undefined,
      });
    }

    // 2. Obtener teléfono de WhatsApp del emprendimiento si no está en caché
    if (!this.pedidosService.getCachedWhatsappUrl(ped.id) && ped.estado !== 'cancelado') {
      this.emprendimientosService.obtenerDetalle(ped.emprendimientoId).subscribe({
        next: (emp) => this.telefonoTienda.set(emp.telefonoWhatsapp),
        error: () => undefined,
      });
    }
  }

  protected confirmarRecepcion(): void {
    const ped = this.pedido();
    if (!ped || this.confirmando()) return;
    this.confirmando.set(true);

    this.pedidosService.confirmarRecepcion(ped.id).subscribe({
      next: async (actualizado) => {
        this.pedido.set(actualizado);
        this.confirmando.set(false);
        await this.showToast('¡Gracias! Confirmamos la recepción de tu pedido.');
      },
      error: async (err: HttpErrorResponse) => {
        this.confirmando.set(false);
        const msg =
          typeof err.error?.message === 'string'
            ? err.error.message
            : 'No pudimos confirmar la recepción. Inténtalo de nuevo.';
        await this.showToast(msg);
      },
    });
  }

  protected async abrirResena(): Promise<void> {
    const ped = this.pedido();
    if (!ped) return;
    const modal = await this.modalCtrl.create({
      component: ResenaSheetComponent,
      componentProps: {
        pedidoId: ped.id,
        nombreEmprendimiento: ped.nombreEmprendimiento,
        codigoPedido: ped.codigoPedido,
        resenaExistente: this.resena(),
      },
      breakpoints: [0, 0.78, 0.94],
      initialBreakpoint: 0.78,
      cssClass: 'app-sheet',
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<ResenaResponseDto | null>();
    if (role === 'guardada' && data) {
      const eraEdicion = !!this.resena();
      this.resena.set(data);
      await this.showToast(eraEdicion ? 'Reseña actualizada.' : '¡Gracias por compartir tu reseña!');
    }
  }

  protected async abrirReporte(): Promise<void> {
    const ped = this.pedido();
    if (!ped) return;
    const modal = await this.modalCtrl.create({
      component: ReporteSheetComponent,
      componentProps: {
        emprendimientoId: ped.emprendimientoId,
        emprendimientoNombre: ped.nombreEmprendimiento,
        pedidoId: ped.id,
        codigoPedido: ped.codigoPedido,
      },
      breakpoints: [0, 0.85, 0.96],
      initialBreakpoint: 0.88,
      cssClass: 'app-sheet',
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'enviado') {
      await this.showToast('Reporte enviado. Nuestro equipo lo revisará pronto.');
    }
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
