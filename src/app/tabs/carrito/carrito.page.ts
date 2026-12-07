import { Component } from '@angular/core';
import { IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cartOutline } from 'ionicons/icons';

@Component({
  selector: 'app-carrito',
  template: `
    <ion-header [translucent]="false">
      <ion-toolbar><ion-title>Carrito</ion-title></ion-toolbar>
    </ion-header>
    <ion-content>
      <main class="app-screen app-enter">
        <section class="app-card" style="text-align: center; padding: 40px 24px">
          <ion-icon name="cart-outline" aria-hidden="true" style="font-size: 40px; color: var(--ion-color-primary)"></ion-icon>
          <h1 style="font-size: 20px; margin-top: 12px">Carrito</h1>
          <p class="app-muted" style="margin: 8px 0 0; font-size: 15px">Tu carrito está vacío. Cuando agregues productos los verás aquí.</p>
        </section>
      </main>
    </ion-content>
  `,
  imports: [IonContent, IonHeader, IonIcon, IonTitle, IonToolbar],
})
export class CarritoPage {
  constructor() {
    addIcons({ cartOutline });
  }
}

