import { Component, inject } from '@angular/core';
import { IonBadge, IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cartOutline, compassOutline, mapOutline, personOutline } from 'ionicons/icons';

import { CartState } from '../core/cart/cart.state';

@Component({
  selector: 'app-tabs',
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom" aria-label="Navegación principal">
        <ion-tab-button tab="explorar" href="/tabs/explorar">
          <ion-icon aria-hidden="true" name="compass-outline"></ion-icon>
          <ion-label>Explorar</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="mapa" href="/tabs/mapa">
          <ion-icon aria-hidden="true" name="map-outline"></ion-icon>
          <ion-label>Mapa</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="carrito" href="/tabs/carrito">
          <ion-icon aria-hidden="true" name="cart-outline"></ion-icon>
          <ion-label>Carrito</ion-label>
          @if (cart.count() > 0) {
            <ion-badge color="primary" class="app-tabular" [attr.aria-label]="cart.count() + ' productos en el carrito'">{{
              cart.count()
            }}</ion-badge>
          }
        </ion-tab-button>
        <ion-tab-button tab="perfil" href="/tabs/perfil">
          <ion-icon aria-hidden="true" name="person-outline"></ion-icon>
          <ion-label>Perfil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonBadge],
})
export class TabsPage {
  protected readonly cart = inject(CartState);

  constructor() {
    addIcons({ compassOutline, mapOutline, cartOutline, personOutline });
  }
}

