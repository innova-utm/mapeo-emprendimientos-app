import { Injectable, computed, signal } from '@angular/core';

import type { CrearPedidoDto, NotaEmprendimientoDto } from '../models/bloque3.models';

export interface CartItem {
  emprendimientoId: string;
  emprendimientoNombre: string;
  productoId: string;
  productoNombre: string;
  presentacionId: string;
  presentacionNombre: string;
  precioUnitario: number | null;
  requiereCotizacion: boolean;
  imagenUrl: string | null;
  cantidad: number;
}

export interface CartGrupoTienda {
  emprendimientoId: string;
  emprendimientoNombre: string;
  items: CartItem[];
  subtotalReferencial: number;
  tienePrecios: boolean;
  tieneItemsPorCotizar: boolean;
  notaComprador: string;
}

interface PersistedCartState {
  items: CartItem[];
  notas: Record<string, string>;
}

const STORAGE_KEY = 'mapeo_cart_v1';
const MAX_CANTIDAD = 999;

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly _items = signal<CartItem[]>([]);
  private readonly _notas = signal<Record<string, string>>({});

  readonly items = this._items.asReadonly();
  readonly notas = this._notas.asReadonly();

  readonly totalItems = computed(() =>
    this._items().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly gruposPorTienda = computed<CartGrupoTienda[]>(() => {
    const notasMap = this._notas();
    const map = new Map<string, CartGrupoTienda>();

    for (const item of this._items()) {
      let grupo = map.get(item.emprendimientoId);
      if (!grupo) {
        grupo = {
          emprendimientoId: item.emprendimientoId,
          emprendimientoNombre: item.emprendimientoNombre,
          items: [],
          subtotalReferencial: 0,
          tienePrecios: false,
          tieneItemsPorCotizar: false,
          notaComprador: notasMap[item.emprendimientoId] ?? '',
        };
        map.set(item.emprendimientoId, grupo);
      }

      grupo.items.push(item);

      if (item.requiereCotizacion || item.precioUnitario === null) {
        grupo.tieneItemsPorCotizar = true;
      } else {
        grupo.tienePrecios = true;
        grupo.subtotalReferencial += item.precioUnitario * item.cantidad;
      }
    }

    return Array.from(map.values());
  });

  readonly totalReferencialGlobal = computed(() =>
    this.gruposPorTienda().reduce((acc, g) => acc + g.subtotalReferencial, 0),
  );

  readonly tieneItemsPorCotizarGlobal = computed(() =>
    this.gruposPorTienda().some((g) => g.tieneItemsPorCotizar),
  );

  readonly tienePreciosGlobal = computed(() =>
    this.gruposPorTienda().some((g) => g.tienePrecios),
  );

  constructor() {
    this.hydrate();
  }

  addItem(nuevo: CartItem): void {
    const qtyToAdd = Math.max(1, Math.min(MAX_CANTIDAD, Math.floor(nuevo.cantidad || 1)));
    this._items.update((list) => {
      const idx = list.findIndex((i) => i.presentacionId === nuevo.presentacionId);
      if (idx >= 0) {
        const current = list[idx];
        const nextQty = Math.min(MAX_CANTIDAD, current.cantidad + qtyToAdd);
        const updated: CartItem = {
          ...current,
          ...nuevo,
          cantidad: nextQty,
        };
        const copy = [...list];
        copy[idx] = updated;
        return copy;
      }
      return [...list, { ...nuevo, cantidad: qtyToAdd }];
    });
    this.persist();
  }

  updateQuantity(presentacionId: string, cantidad: number): void {
    const nextQty = Math.floor(cantidad);
    if (nextQty <= 0) {
      this.removeItem(presentacionId);
      return;
    }
    const clamped = Math.min(MAX_CANTIDAD, nextQty);
    this._items.update((list) =>
      list.map((i) => (i.presentacionId === presentacionId ? { ...i, cantidad: clamped } : i)),
    );
    this.persist();
  }

  increment(presentacionId: string): void {
    const item = this._items().find((i) => i.presentacionId === presentacionId);
    if (!item) return;
    this.updateQuantity(presentacionId, item.cantidad + 1);
  }

  decrement(presentacionId: string): void {
    const item = this._items().find((i) => i.presentacionId === presentacionId);
    if (!item) return;
    this.updateQuantity(presentacionId, item.cantidad - 1);
  }

  removeItem(presentacionId: string): void {
    let removedStoreId: string | null = null;
    this._items.update((list) => {
      const target = list.find((i) => i.presentacionId === presentacionId);
      if (target) removedStoreId = target.emprendimientoId;
      return list.filter((i) => i.presentacionId !== presentacionId);
    });

    if (removedStoreId) {
      const storeStillHasItems = this._items().some((i) => i.emprendimientoId === removedStoreId);
      if (!storeStillHasItems) {
        this._notas.update((prev) => {
          const copy = { ...prev };
          delete copy[removedStoreId!];
          return copy;
        });
      }
    }
    this.persist();
  }

  setNota(emprendimientoId: string, nota: string): void {
    this._notas.update((prev) => ({
      ...prev,
      [emprendimientoId]: nota.slice(0, 500),
    }));
    this.persist();
  }

  clear(): void {
    this._items.set([]);
    this._notas.set({});
    this.persist();
  }

  buildCrearPedidoDto(): CrearPedidoDto {
    const items = this._items().map((item) => ({
      presentacionId: item.presentacionId,
      cantidad: item.cantidad,
    }));

    const notasPorEmprendimiento: NotaEmprendimientoDto[] = this.gruposPorTienda()
      .map((g) => ({
        emprendimientoId: g.emprendimientoId,
        nota: g.notaComprador.trim(),
      }))
      .filter((n) => n.nota.length > 0);

    return {
      items,
      ...(notasPorEmprendimiento.length > 0 ? { notasPorEmprendimiento } : {}),
    };
  }

  private hydrate(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedCartState>;
      if (Array.isArray(parsed.items)) {
        const valid = parsed.items.filter(
          (i): i is CartItem =>
            !!i &&
            typeof i.emprendimientoId === 'string' &&
            typeof i.productoId === 'string' &&
            typeof i.presentacionId === 'string' &&
            typeof i.cantidad === 'number' &&
            i.cantidad > 0,
        );
        this._items.set(valid);
      }
      if (parsed.notas && typeof parsed.notas === 'object') {
        this._notas.set(parsed.notas);
      }
    } catch {
      // Ignora estado corrupto en localStorage
    }
  }

  private persist(): void {
    try {
      const payload: PersistedCartState = {
        items: this._items(),
        notas: this._notas(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Sin almacenamiento disponible
    }
  }
}
