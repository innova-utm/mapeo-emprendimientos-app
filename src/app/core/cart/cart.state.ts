import { Injectable, signal } from '@angular/core';

export interface TempCartAddition {
  productoId: string;
  productoNombre: string;
  presentacionId: string;
  presentacionNombre: string;
  cantidad: number;
  precioUnitario: number | null;
  requiereCotizacion: boolean;
}

/** Estado mínimo del carrito con hook temporal listo para conectar con la API en el Bloque 3. */
@Injectable({ providedIn: 'root' })
export class CartState {
  readonly count = signal(0);
  readonly lastAdded = signal<TempCartAddition | null>(null);

  /** Hook temporal limpio para Bloque 2; Bloque 3 lo reemplazará por el flujo real de CartService. */
  addItemPreview(item: TempCartAddition): void {
    this.count.update((c) => c + item.cantidad);
    this.lastAdded.set(item);
  }
}
