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
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  flagOutline,
  megaphoneOutline,
  storefrontOutline,
} from 'ionicons/icons';

import type { EstadoReporte, MotivoReporte, ReporteResponseDto } from '../../core/models/bloque3.models';
import { ReportesService } from '../../core/services/reportes.service';
import { formatFechaHoraEc } from '../../core/utils/date-ec';
import { labelMotivoReporte } from '../../shared/reporte-sheet/reporte-sheet.component';

const LABELS_ESTADO_REPORTE: Record<EstadoReporte, string> = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  resuelto: 'Resuelto',
  descartado: 'Descartado',
};

@Component({
  selector: 'app-reportes',
  templateUrl: './reportes.page.html',
  styleUrls: ['./reportes.page.scss'],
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
export class ReportesPage implements OnInit {
  private readonly reportesService = inject(ReportesService);

  protected readonly reportes = signal<ReporteResponseDto[]>([]);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal(false);
  protected readonly skeletons = [1, 2, 3];

  constructor() {
    addIcons({
      checkmarkCircleOutline,
      flagOutline,
      megaphoneOutline,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    this.cargar(1);
  }

  protected cargar(targetPage: number, refresher?: HTMLIonRefresherElement): void {
    const isFirst = targetPage === 1;
    if (isFirst && !refresher) {
      this.loading.set(true);
    } else if (!isFirst) {
      this.loadingMore.set(true);
    }
    this.error.set(false);

    this.reportesService.misReportes(targetPage, 12).subscribe({
      next: (res) => {
        this.reportes.set(isFirst ? res.items : [...this.reportes(), ...res.items]);
        this.page.set(res.page);
        this.totalPages.set(res.totalPages || 1);
        this.loading.set(false);
        this.loadingMore.set(false);
        void refresher?.complete();
      },
      error: () => {
        if (isFirst && !refresher) this.error.set(true);
        this.loading.set(false);
        this.loadingMore.set(false);
        void refresher?.complete();
      },
    });
  }

  protected refrescar(event: Event): void {
    this.cargar(1, event.target as HTMLIonRefresherElement);
  }

  protected cargarMas(): void {
    if (this.loadingMore() || this.page() >= this.totalPages()) return;
    this.cargar(this.page() + 1);
  }

  protected labelEstado(estado: EstadoReporte): string {
    return LABELS_ESTADO_REPORTE[estado] ?? estado;
  }

  protected labelMotivo(motivo: MotivoReporte): string {
    return labelMotivoReporte(motivo);
  }

  protected fechaEc(iso: string | null | undefined): string {
    return formatFechaHoraEc(iso);
  }
}
