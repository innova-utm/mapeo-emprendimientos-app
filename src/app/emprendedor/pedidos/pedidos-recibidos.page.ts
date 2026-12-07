import { Component, inject, signal, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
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
  type RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  chevronForward,
  personOutline,
  receiptOutline,
} from 'ionicons/icons';

import {
  PedidosVendedorService,
  type EstadoPedido,
  type PedidoResponseDto,
} from '../../core/services/pedidos-vendedor.service';
import { formatFechaHoraEc, toNumericValue } from '../../core/utils/date-ec';
import { formatCurrency } from '../../core/utils/media-url';

interface EstadoFiltro {
  value: EstadoPedido | 'todos';
  label: string;
}

const FILTROS_ESTADO: EstadoFiltro[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'nuevo', label: 'Nuevo' },
  { value: 'confirmado', label: 'Confirmado' },
  { value: 'preparando', label: 'Preparando' },
  { value: 'entregado', label: 'Entregado' },
  { value: 'cancelado', label: 'Cancelado' },
];

const LABELS_ESTADO: Record<EstadoPedido, string> = {
  nuevo: 'Nuevo',
  confirmado: 'Confirmado',
  preparando: 'Preparando',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

@Component({
  selector: 'app-pedidos-recibidos',
  templateUrl: './pedidos-recibidos.page.html',
  styleUrls: ['./pedidos-recibidos.page.scss'],
  imports: [
    RouterLink,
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
export class PedidosRecibidosPage implements OnInit {
  private readonly pedidosService = inject(PedidosVendedorService);

  protected readonly filtros = FILTROS_ESTADO;
  protected readonly filtroActivo = signal<EstadoPedido | 'todos'>('todos');
  protected readonly pedidos = signal<PedidoResponseDto[]>([]);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal(false);
  protected readonly skeletons = [1, 2, 3, 4];

  constructor() {
    addIcons({
      checkmarkCircleOutline,
      chevronForward,
      personOutline,
      receiptOutline,
    });
  }

  ngOnInit(): void {
    this.cargar(1);
  }

  ionViewWillEnter(): void {
    if (!this.loading()) {
      this.cargar(1, undefined, true);
    }
  }

  protected seleccionarFiltro(estado: EstadoPedido | 'todos'): void {
    if (this.filtroActivo() === estado) return;
    this.filtroActivo.set(estado);
    this.cargar(1);
  }

  protected cargar(
    targetPage: number,
    refresher?: HTMLIonRefresherElement,
    silencioso = false,
  ): void {
    const isFirst = targetPage === 1;
    if (isFirst && !refresher && !silencioso) {
      this.loading.set(true);
    } else if (!isFirst) {
      this.loadingMore.set(true);
    }
    this.error.set(false);

    const estado = this.filtroActivo();
    this.pedidosService
      .listarRecibidos({
        page: targetPage,
        limit: 12,
        ...(estado !== 'todos' ? { estado } : {}),
      })
      .subscribe({
        next: (res) => {
          this.pedidos.set(isFirst ? res.items : [...this.pedidos(), ...res.items]);
          this.page.set(res.meta.page);
          this.totalPages.set(res.meta.totalPages || 1);
          this.loading.set(false);
          this.loadingMore.set(false);
          void refresher?.complete();
        },
        error: () => {
          if (isFirst && !refresher && !silencioso) {
            this.error.set(true);
          }
          this.loading.set(false);
          this.loadingMore.set(false);
          void refresher?.complete();
        },
      });
  }

  protected refrescar(event: Event): void {
    const ev = event as RefresherCustomEvent;
    this.cargar(1, ev.target);
  }

  protected cargarMas(): void {
    if (this.loadingMore() || this.page() >= this.totalPages()) return;
    this.cargar(this.page() + 1);
  }

  protected labelEstado(estado: EstadoPedido): string {
    return LABELS_ESTADO[estado] ?? estado;
  }

  protected fechaEc(iso: string): string {
    return formatFechaHoraEc(iso);
  }

  protected formatTotal(ped: PedidoResponseDto): string {
    const val = toNumericValue(ped.totalReferencial);
    if (val === null) return 'A cotizar por WhatsApp';
    return ped.tieneItemsPorCotizar ? `${formatCurrency(val)} + a cotizar` : formatCurrency(val);
  }

  protected totalUnidades(ped: PedidoResponseDto): number {
    return ped.detalles.reduce((acc, d) => acc + d.cantidad, 0);
  }
}
