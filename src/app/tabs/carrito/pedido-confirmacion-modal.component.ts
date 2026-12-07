import { Component, Input, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  checkmarkCircle,
  closeOutline,
  logoWhatsapp,
  shieldCheckmarkOutline,
  storefrontOutline,
} from 'ionicons/icons';

import type { PedidoCreadoResponseDto } from '../../core/models/bloque3.models';
import { toNumericValue } from '../../core/utils/date-ec';
import { formatCurrency } from '../../core/utils/media-url';

@Component({
  selector: 'app-pedido-confirmacion-modal',
  imports: [IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar],
  template: `
    <ion-header [translucent]="false" class="conf-header">
      <ion-toolbar>
        <ion-title>Pedido generado</ion-title>
        <ion-buttons slot="end">
          <button
            type="button"
            class="conf-close app-pressable"
            (click)="cerrar()"
            aria-label="Cerrar confirmación"
          >
            <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
          </button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <main class="app-screen app-enter">
        <section class="conf-hero">
          <div class="conf-hero__icon" aria-hidden="true">
            <ion-icon name="checkmark-circle"></ion-icon>
          </div>
          <h1 class="conf-hero__title">
            @if (pedidos.length === 1) {
              ¡Listo! Tu pedido fue creado
            } @else {
              ¡Listo! Se crearon {{ pedidos.length }} pedidos
            }
          </h1>
          <p class="app-muted conf-hero__sub">
            Ahora envíalo por WhatsApp para coordinar el pago y la entrega directo con cada emprendimiento.
          </p>
        </section>

        @if (avisoSeguridad(); as aviso) {
          <section class="safety-card" role="note" aria-label="Aviso de seguridad">
            <ion-icon name="shield-checkmark-outline" aria-hidden="true"></ion-icon>
            <div>
              <h2 class="safety-card__title">Compra con tranquilidad</h2>
              <p class="safety-card__text">{{ aviso }}</p>
            </div>
          </section>
        }

        <div class="orders-list">
          @for (ped of pedidos; track ped.id) {
            <article class="app-card order-card">
              <div class="order-card__head">
                <div class="order-card__store">
                  <ion-icon name="storefront-outline" aria-hidden="true"></ion-icon>
                  <h2 class="order-card__name">{{ ped.nombreEmprendimiento }}</h2>
                </div>
                <span class="order-card__code app-tabular">{{ ped.codigoPedido }}</span>
              </div>

              <ul class="order-card__items">
                @for (det of ped.detalles; track det.id) {
                  <li>
                    <span class="order-card__qty app-tabular">{{ det.cantidad }}×</span>
                    <span class="order-card__prod">{{ det.nombreProducto }} ({{ det.nombrePresentacion }})</span>
                  </li>
                }
              </ul>

              <div class="order-card__total-row">
                <span class="app-muted">Total referencial</span>
                <span class="order-card__total app-tabular">{{ formatTotal(ped) }}</span>
              </div>

              @if (ped.tieneItemsPorCotizar) {
                <p class="order-card__quote-hint">
                  Incluye productos a cotizar por WhatsApp con el vendedor.
                </p>
              }

              <a
                class="app-btn app-btn--whatsapp order-card__wa"
                [href]="ped.whatsappUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="logo-whatsapp" aria-hidden="true"></ion-icon>
                Enviar pedido por WhatsApp
              </a>
            </article>
          }
        </div>

        <div class="conf-actions">
          <button type="button" class="app-btn" (click)="verMisPedidos()">
            <ion-icon name="bag-handle-outline" aria-hidden="true"></ion-icon>
            Ver mis pedidos
          </button>
          <button type="button" class="app-btn app-btn--ghost" (click)="cerrar()">
            Seguir explorando
          </button>
        </div>
      </main>
    </ion-content>
  `,
  styles: [
    `
      .conf-header {
        border-bottom: 1px solid var(--app-border);
      }

      .conf-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border: 0;
        background: transparent;
        color: var(--app-ink);
        font-size: 22px;
      }

      .conf-hero {
        text-align: center;
        padding: 8px 8px 18px;
      }

      .conf-hero__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 56px;
        height: 56px;
        border-radius: 999px;
        background: rgba(22, 163, 74, 0.12);
        color: var(--app-success);
        font-size: 34px;
        margin-bottom: 10px;
      }

      .conf-hero__title {
        font-size: 22px;
        line-height: 1.25;
      }

      .conf-hero__sub {
        margin: 8px auto 0;
        font-size: 14px;
        line-height: 1.45;
        max-width: 340px;
      }

      .safety-card {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 14px 16px;
        margin-bottom: 16px;
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: var(--app-radius);
        color: #78350f;
      }

      .safety-card ion-icon {
        font-size: 22px;
        color: var(--app-star);
        flex: none;
        margin-top: 2px;
      }

      .safety-card__title {
        font-size: 14px;
        color: #78350f;
        margin-bottom: 4px;
      }

      .safety-card__text {
        margin: 0;
        font-size: 13px;
        line-height: 1.45;
      }

      .orders-list {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .order-card__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--app-border);
      }

      .order-card__store {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .order-card__store ion-icon {
        font-size: 18px;
        color: var(--ion-color-primary);
        flex: none;
      }

      .order-card__name {
        font-size: 16px;
        line-height: 1.25;
      }

      .order-card__code {
        flex: none;
        padding: 4px 10px;
        border-radius: 999px;
        background: #f3f1ec;
        color: var(--app-ink);
        font-size: 12px;
        font-weight: 700;
      }

      .order-card__items {
        list-style: none;
        margin: 10px 0;
        padding: 0;
        display: grid;
        gap: 6px;
        font-size: 14px;
      }

      .order-card__items li {
        display: flex;
        gap: 6px;
      }

      .order-card__qty {
        font-weight: 700;
        color: var(--app-ink);
        flex: none;
      }

      .order-card__prod {
        color: var(--app-muted);
      }

      .order-card__total-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 10px;
        border-top: 1px solid var(--app-border);
        font-size: 14px;
      }

      .order-card__total {
        font-size: 17px;
        font-weight: 700;
        color: var(--app-ink);
      }

      .order-card__quote-hint {
        margin: 6px 0 0;
        font-size: 12px;
        color: #b8432a;
        font-weight: 600;
      }

      .order-card__wa {
        margin-top: 14px;
      }

      .conf-actions {
        display: grid;
        gap: 10px;
        margin-top: 20px;
      }
    `,
  ],
})
export class PedidoConfirmacionModalComponent {
  private readonly modalCtrl = inject(ModalController);
  private readonly router = inject(Router);

  @Input({ required: true }) pedidos: PedidoCreadoResponseDto[] = [];

  protected readonly avisoSeguridad = computed(() => {
    const first = this.pedidos.find((p) => !!p.avisoSeguridad?.trim());
    return first?.avisoSeguridad ?? null;
  });

  constructor() {
    addIcons({
      bagHandleOutline,
      checkmarkCircle,
      closeOutline,
      logoWhatsapp,
      shieldCheckmarkOutline,
      storefrontOutline,
    });
  }

  protected formatTotal(ped: PedidoCreadoResponseDto): string {
    const total = toNumericValue(ped.totalReferencial);
    if (total === null) {
      return 'A cotizar por WhatsApp';
    }
    return ped.tieneItemsPorCotizar ? `${formatCurrency(total)} + a cotizar` : formatCurrency(total);
  }

  protected async verMisPedidos(): Promise<void> {
    await this.modalCtrl.dismiss({ action: 'pedidos' });
    await this.router.navigate(['/perfil/pedidos']);
  }

  protected cerrar(): void {
    void this.modalCtrl.dismiss({ action: 'close' });
  }
}
