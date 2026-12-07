import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, inject, signal, type OnInit } from '@angular/core';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, star, starOutline } from 'ionicons/icons';

import type { ResenaResponseDto } from '../../core/models/explorar.models';
import { ResenasService } from '../../core/services/resenas.service';

const LABELS_ESTRELLAS: Record<number, string> = {
  1: 'Mala experiencia',
  2: 'Puede mejorar',
  3: 'Estuvo bien',
  4: 'Muy buena',
  5: '¡Excelente!',
};

@Component({
  selector: 'app-resena-sheet',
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
            aria-label="Cerrar calificación"
          >
            <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <div class="sheet-body">
          <h2 class="sheet-title">
            {{ resenaExistente ? 'Editar mi reseña' : 'Calificar compra' }}
          </h2>
          <p class="app-muted sheet-sub">
            ¿Cómo te fue con <strong>{{ nombreEmprendimiento }}</strong>?
            @if (codigoPedido) {
              <span class="app-tabular">({{ codigoPedido }})</span>
            }
          </p>

          <div class="stars-picker" role="radiogroup" aria-label="Calificación de 1 a 5 estrellas">
            @for (n of estrellas; track n) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="valoracion() === n"
                [attr.aria-label]="n + (n === 1 ? ' estrella' : ' estrellas')"
                class="star-btn app-pressable"
                [class.star-btn--active]="n <= valoracion()"
                (click)="seleccionar(n)"
              >
                <ion-icon [name]="n <= valoracion() ? 'star' : 'star-outline'" aria-hidden="true"></ion-icon>
              </button>
            }
          </div>

          <p class="star-caption" aria-live="polite">
            {{ etiquetaValoracion() }}
          </p>

          <label class="app-field" style="margin-top: 14px">
            <span class="app-field__label">Cuéntanos tu experiencia (opcional)</span>
            <textarea
              class="app-field__control resena-textarea"
              rows="4"
              maxlength="1000"
              placeholder="Ej. Producto fresco, entrega puntual y buena atención…"
              [value]="comentario()"
              (input)="onComentarioInput($event)"
            ></textarea>
            <span class="app-field__hint app-tabular">{{ comentario().length }}/1000</span>
          </label>

          @if (errorServidor(); as err) {
            <p class="app-field__error" role="alert" style="margin-bottom: 12px">{{ err }}</p>
          }

          <button
            type="button"
            class="app-btn app-btn--primary"
            [disabled]="enviando() || valoracion() < 1"
            (click)="guardar()"
          >
            @if (enviando()) {
              <ion-spinner name="crescent" aria-hidden="true"></ion-spinner>
              <span>Guardando…</span>
            } @else {
              <span>{{ resenaExistente ? 'Guardar cambios' : 'Publicar reseña' }}</span>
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
        padding-bottom: calc(20px + env(safe-area-inset-bottom));
      }

      .sheet-head {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px 16px 6px;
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

      .sheet-title {
        font-size: 20px;
      }

      .sheet-sub {
        margin: 6px 0 0;
        font-size: 14px;
        line-height: 1.45;
      }

      .stars-picker {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: 18px;
      }

      .star-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        height: 48px;
        border: 1px solid var(--app-border);
        border-radius: 14px;
        background: var(--app-surface);
        color: #d6d3cb;
        font-size: 26px;
      }

      .star-btn--active {
        color: var(--app-star);
        border-color: rgba(217, 119, 6, 0.35);
        background: rgba(217, 119, 6, 0.08);
      }

      .star-caption {
        text-align: center;
        margin: 8px 0 0;
        font-size: 13px;
        font-weight: 600;
        color: var(--app-star);
        min-height: 20px;
      }

      .resena-textarea {
        padding: 12px 14px;
        min-height: 104px;
        resize: vertical;
        font-size: 15px;
        line-height: 1.45;
      }
    `,
  ],
})
export class ResenaSheetComponent implements OnInit {
  private readonly resenasService = inject(ResenasService);
  private readonly modalCtrl = inject(ModalController);

  @Input({ required: true }) pedidoId!: string;
  @Input({ required: true }) nombreEmprendimiento!: string;
  @Input() codigoPedido?: string;
  @Input() resenaExistente?: ResenaResponseDto | null;

  protected readonly estrellas = [1, 2, 3, 4, 5];
  protected readonly valoracion = signal(5);
  protected readonly comentario = signal('');
  protected readonly enviando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);

  constructor() {
    addIcons({ closeOutline, star, starOutline });
  }

  ngOnInit(): void {
    if (this.resenaExistente) {
      this.valoracion.set(this.resenaExistente.valoracion);
      this.comentario.set(this.resenaExistente.comentario ?? '');
    }
  }

  protected seleccionar(n: number): void {
    this.valoracion.set(n);
    this.errorServidor.set(null);
  }

  protected etiquetaValoracion(): string {
    return LABELS_ESTRELLAS[this.valoracion()] ?? '';
  }

  protected onComentarioInput(event: Event): void {
    this.comentario.set((event.target as HTMLTextAreaElement).value);
  }

  protected guardar(): void {
    if (this.enviando() || this.valoracion() < 1) return;
    this.enviando.set(true);
    this.errorServidor.set(null);

    const comentarioLimpio = this.comentario().trim();
    const req$ = this.resenaExistente
      ? this.resenasService.actualizar(this.resenaExistente.id, {
          valoracion: this.valoracion(),
          ...(comentarioLimpio ? { comentario: comentarioLimpio } : {}),
        })
      : this.resenasService.crear({
          pedidoId: this.pedidoId,
          valoracion: this.valoracion(),
          ...(comentarioLimpio ? { comentario: comentarioLimpio } : {}),
        });

    req$.subscribe({
      next: (resena) => {
        this.enviando.set(false);
        void this.modalCtrl.dismiss(resena, 'guardada');
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        const msg = err.error?.message;
        if (typeof msg === 'string' && msg.trim()) {
          this.errorServidor.set(msg);
        } else if (err.status === 409) {
          this.errorServidor.set('Ya publicaste una reseña para este pedido.');
        } else {
          this.errorServidor.set('No pudimos guardar tu reseña. Inténtalo nuevamente.');
        }
      },
    });
  }

  protected cerrar(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
  }
}
