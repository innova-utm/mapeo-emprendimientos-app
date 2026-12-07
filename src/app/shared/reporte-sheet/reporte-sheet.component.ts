import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, computed, inject, signal, type OnInit } from '@angular/core';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircle, closeOutline, flagOutline } from 'ionicons/icons';

import type { MotivoReporte } from '../../core/models/bloque3.models';
import { ReportesService } from '../../core/services/reportes.service';

export interface MotivoOption {
  value: MotivoReporte;
  label: string;
  hint: string;
}

export const MOTIVOS_REPORTE: MotivoOption[] = [
  {
    value: 'incumplimiento_pedido',
    label: 'Incumplimiento de pedido',
    hint: 'No entregaron lo acordado o dejaron de responder',
  },
  {
    value: 'posible_estafa',
    label: 'Posible estafa',
    hint: 'Comportamiento sospechoso o cobro fraudulento',
  },
  {
    value: 'producto_enganoso',
    label: 'Producto engañoso',
    hint: 'Lo ofrecido no coincide con las fotos o descripción',
  },
  {
    value: 'ubicacion_falsa',
    label: 'Ubicación falsa',
    hint: 'La dirección o el pin en el mapa no corresponde',
  },
  {
    value: 'contenido_inapropiado',
    label: 'Contenido inapropiado',
    hint: 'Imágenes o textos ofensivos o no permitidos',
  },
  {
    value: 'otro',
    label: 'Otro motivo',
    hint: 'Cuéntanos qué ocurrió para revisarlo',
  },
];

export function labelMotivoReporte(motivo: MotivoReporte): string {
  return MOTIVOS_REPORTE.find((m) => m.value === motivo)?.label ?? motivo;
}

@Component({
  selector: 'app-reporte-sheet',
  imports: [IonContent, IonIcon, IonSpinner],
  template: `
    <ion-content class="sheet-content">
      <div class="sheet-wrap">
        <div class="sheet-head">
          <div class="sheet-handle" aria-hidden="true"></div>
          <button
            type="button"
            class="sheet-close app-pressable"
            (click)="cerrar()"
            aria-label="Cerrar reporte"
          >
            <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <div class="sheet-body">
          <div class="sheet-title-row">
            <ion-icon name="flag-outline" aria-hidden="true"></ion-icon>
            <h2 class="sheet-title">Reportar un problema</h2>
          </div>
          <p class="app-muted sheet-sub">
            Tu reporte sobre <strong>{{ emprendimientoNombre }}</strong>
            @if (codigoPedido) {
              (pedido <span class="app-tabular">{{ codigoPedido }}</span>)
            }
            ayuda a mantener segura a la comunidad.
          </p>

          <fieldset class="motivo-group">
            <legend class="app-field__label">¿Cuál es el motivo?</legend>
            <div class="motivo-list" role="radiogroup" aria-label="Motivo del reporte">
              @for (opt of motivos; track opt.value) {
                @let selected = motivo() === opt.value;
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="selected"
                  class="motivo-option app-pressable"
                  [class.motivo-option--active]="selected"
                  (click)="seleccionarMotivo(opt.value)"
                >
                  <div class="motivo-option__text">
                    <span class="motivo-option__label">{{ opt.label }}</span>
                    <span class="motivo-option__hint">{{ opt.hint }}</span>
                  </div>
                  @if (selected) {
                    <ion-icon name="checkmark-circle" class="motivo-option__check" aria-hidden="true"></ion-icon>
                  }
                </button>
              }
            </div>
          </fieldset>

          <label class="app-field" style="margin-top: 16px">
            <span class="app-field__label">Cuéntanos qué pasó</span>
            <textarea
              id="f-reporte-desc"
              class="app-field__control reporte-textarea"
              rows="4"
              maxlength="2000"
              placeholder="Describe lo sucedido con el mayor detalle posible (mínimo 10 caracteres)…"
              [value]="descripcion()"
              [attr.aria-invalid]="!!errorDescripcion()"
              (input)="onDescripcionInput($event)"
              (blur)="descripcionTouched.set(true)"
            ></textarea>
            @if (errorDescripcion(); as errDesc) {
              <p class="app-field__error" role="alert">{{ errDesc }}</p>
            } @else {
              <span class="app-field__hint app-tabular">{{ descripcion().trim().length }}/2000</span>
            }
          </label>

          @if (errorServidor(); as err) {
            <p class="app-field__error" role="alert" style="margin-bottom: 12px">{{ err }}</p>
          }

          <button
            type="button"
            class="app-btn app-btn--danger"
            [disabled]="enviando()"
            (click)="enviar()"
          >
            @if (enviando()) {
              <ion-spinner name="crescent" aria-hidden="true"></ion-spinner>
              <span>Enviando reporte…</span>
            } @else {
              <span>Enviar reporte</span>
            }
          </button>
        </div>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .sheet-content {
        --background: var(--app-bg);
      }

      .sheet-wrap {
        padding-bottom: calc(24px + env(safe-area-inset-bottom));
      }

      .sheet-head {
        position: sticky;
        top: 0;
        z-index: 5;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px 16px 6px;
        background: var(--app-bg);
      }

      .sheet-handle {
        width: 38px;
        height: 4px;
        border-radius: 999px;
        background: #d6d3cb;
      }

      .sheet-close {
        position: absolute;
        right: 12px;
        top: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border: 1px solid var(--app-border);
        border-radius: 999px;
        background: var(--app-surface);
        color: var(--app-ink);
        font-size: 20px;
      }

      .sheet-body {
        padding: 10px 18px 16px;
      }

      .sheet-title-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sheet-title-row ion-icon {
        font-size: 20px;
        color: var(--app-danger);
      }

      .sheet-title {
        font-size: 20px;
      }

      .sheet-sub {
        margin: 6px 0 0;
        font-size: 14px;
        line-height: 1.45;
      }

      .motivo-group {
        border: 0;
        margin: 16px 0 0;
        padding: 0;
      }

      .motivo-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .motivo-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1.5px solid var(--app-border);
        background: var(--app-surface);
        color: var(--app-ink);
        text-align: left;
      }

      .motivo-option--active {
        border-color: var(--ion-color-primary);
        background: rgba(232, 93, 63, 0.05);
      }

      .motivo-option__text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .motivo-option__label {
        font-size: 14px;
        font-weight: 600;
      }

      .motivo-option__hint {
        font-size: 12px;
        color: var(--app-muted);
      }

      .motivo-option__check {
        font-size: 20px;
        color: var(--ion-color-primary);
        flex: none;
      }

      .reporte-textarea {
        padding: 12px 14px;
        min-height: 104px;
        resize: vertical;
        font-size: 15px;
        line-height: 1.45;
      }
    `,
  ],
})
export class ReporteSheetComponent implements OnInit {
  private readonly reportesService = inject(ReportesService);
  private readonly modalCtrl = inject(ModalController);

  @Input({ required: true }) emprendimientoId!: string;
  @Input({ required: true }) emprendimientoNombre!: string;
  @Input() pedidoId?: string;
  @Input() codigoPedido?: string;

  protected readonly motivos = MOTIVOS_REPORTE;
  protected readonly motivo = signal<MotivoReporte>('incumplimiento_pedido');
  protected readonly descripcion = signal('');
  protected readonly descripcionTouched = signal(false);
  protected readonly submitted = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);

  protected readonly errorDescripcion = computed(() => {
    if (!this.descripcionTouched() && !this.submitted()) return null;
    const len = this.descripcion().trim().length;
    if (len === 0) return 'Cuéntanos brevemente qué ocurrió.';
    if (len < 10) return 'Agrega un poco más de detalle (al menos 10 caracteres).';
    if (len > 2000) return 'La descripción no puede superar los 2000 caracteres.';
    return null;
  });

  constructor() {
    addIcons({ checkmarkCircle, closeOutline, flagOutline });
  }

  ngOnInit(): void {
    if (!this.pedidoId) {
      this.motivo.set('producto_enganoso');
    }
  }

  protected seleccionarMotivo(m: MotivoReporte): void {
    this.motivo.set(m);
    this.errorServidor.set(null);
  }

  protected onDescripcionInput(event: Event): void {
    this.descripcion.set((event.target as HTMLTextAreaElement).value);
  }

  protected enviar(): void {
    this.submitted.set(true);
    this.descripcionTouched.set(true);
    if (this.errorDescripcion()) {
      setTimeout(() => document.getElementById('f-reporte-desc')?.focus());
      return;
    }

    this.enviando.set(true);
    this.errorServidor.set(null);

    this.reportesService
      .crear({
        emprendimientoId: this.emprendimientoId,
        ...(this.pedidoId ? { pedidoId: this.pedidoId } : {}),
        motivo: this.motivo(),
        descripcion: this.descripcion().trim(),
      })
      .subscribe({
        next: (rep) => {
          this.enviando.set(false);
          void this.modalCtrl.dismiss(rep, 'enviado');
        },
        error: (err: HttpErrorResponse) => {
          this.enviando.set(false);
          const msg = err.error?.message;
          if (typeof msg === 'string' && msg.trim()) {
            this.errorServidor.set(msg);
          } else {
            this.errorServidor.set('No pudimos enviar tu reporte. Revisa tu conexión e inténtalo otra vez.');
          }
        },
      });
  }

  protected cerrar(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
  }
}
