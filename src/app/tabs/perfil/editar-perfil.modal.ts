import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { IonSpinner, ModalController } from '@ionic/angular';

import { AuthService } from '../../core/auth/auth.service';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-editar-perfil',
  imports: [IonSpinner],
  template: `
    <div class="app-screen" style="padding-top: 20px">
      <div class="visually-hidden" role="status" aria-live="polite">{{ anuncio() }}</div>
      <h2 style="font-size: 20px; margin-bottom: 16px">Editar perfil</h2>
      <form novalidate (submit)="$event.preventDefault(); guardar()">
        <div class="app-field">
          <label class="app-field__label" for="ep-nombres">Nombres</label>
          <input id="ep-nombres" class="app-field__control" type="text" autocomplete="given-name" maxlength="100"
            [value]="nombres()" [attr.aria-invalid]="err('nombres') ? 'true' : 'false'"
            [attr.aria-describedby]="err('nombres') ? 'ep-e-nombres' : null"
            (input)="nombres.set($any($event.target).value)" (blur)="tocar('nombres')" />
          @if (err('nombres'); as m) { <p id="ep-e-nombres" class="app-field__error">{{ m }}</p> }
        </div>
        <div class="app-field">
          <label class="app-field__label" for="ep-apellidos">Apellidos</label>
          <input id="ep-apellidos" class="app-field__control" type="text" autocomplete="family-name" maxlength="100"
            [value]="apellidos()" [attr.aria-invalid]="err('apellidos') ? 'true' : 'false'"
            [attr.aria-describedby]="err('apellidos') ? 'ep-e-apellidos' : null"
            (input)="apellidos.set($any($event.target).value)" (blur)="tocar('apellidos')" />
          @if (err('apellidos'); as m) { <p id="ep-e-apellidos" class="app-field__error">{{ m }}</p> }
        </div>
        <div class="app-field">
          <label class="app-field__label" for="ep-correo">Correo <span class="app-muted">(opcional)</span></label>
          <input id="ep-correo" class="app-field__control" type="email" inputmode="email" autocomplete="email"
            [value]="correo()" [attr.aria-invalid]="err('correo') ? 'true' : 'false'"
            [attr.aria-describedby]="err('correo') ? 'ep-e-correo' : 'ep-h-correo'"
            (input)="correo.set($any($event.target).value)" (blur)="tocar('correo')" />
          @if (err('correo'); as m) {
            <p id="ep-e-correo" class="app-field__error">{{ m }}</p>
          } @else {
            <p id="ep-h-correo" class="app-field__hint">Déjalo vacío para quitarlo. Tu teléfono no se puede cambiar aquí.</p>
          }
        </div>
        @if (errorServidor(); as m) { <p class="app-field__error" style="margin-bottom: 12px">{{ m }}</p> }
        <button class="app-btn app-btn--primary" type="submit" [disabled]="guardando()">
          @if (guardando()) { <ion-spinner name="crescent" aria-label="Guardando"></ion-spinner> }
          Guardar cambios
        </button>
        <button class="app-btn app-btn--ghost" type="button" style="margin-top: 8px" (click)="cerrar()">Cancelar</button>
      </form>
    </div>
  `,
})
export class EditarPerfilModal {
  private readonly auth = inject(AuthService);
  private readonly modal = inject(ModalController);
  private readonly inicial = this.auth.currentUser();

  protected readonly nombres = signal(this.inicial?.nombres ?? '');
  protected readonly apellidos = signal(this.inicial?.apellidos ?? '');
  protected readonly correo = signal(this.inicial?.correo ?? '');
  protected readonly tocados = signal<ReadonlySet<string>>(new Set());
  protected readonly enviado = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly anuncio = signal('');

  private readonly errores = computed<Record<string, string | undefined>>(() => ({
    nombres: this.nombres().trim() ? undefined : 'Tu nombre no puede quedar vacío.',
    apellidos: this.apellidos().trim() ? undefined : 'Tu apellido no puede quedar vacío.',
    correo: this.correo().trim() && !CORREO.test(this.correo().trim()) ? 'Ese correo no parece válido.' : undefined,
  }));

  protected err(campo: string): string | null {
    if (!this.tocados().has(campo) && !this.enviado()) return null;
    return this.errores()[campo] ?? null;
  }

  protected tocar(campo: string): void {
    this.tocados.update((s) => new Set(s).add(campo));
    const m = this.err(campo);
    if (m) this.anuncio.set(m);
  }

  protected cerrar(): void {
    void this.modal.dismiss();
  }

  protected guardar(): void {
    this.enviado.set(true);
    const primero = ['nombres', 'apellidos', 'correo'].find((c) => this.errores()[c]);
    if (primero) {
      this.anuncio.set(this.errores()[primero] ?? '');
      setTimeout(() => document.getElementById(`ep-${primero}`)?.focus());
      return;
    }
    this.guardando.set(true);
    this.errorServidor.set(null);
    this.auth
      .actualizarPerfil({
        nombres: this.nombres().trim(),
        apellidos: this.apellidos().trim(),
        correo: this.correo().trim() || null,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          void this.modal.dismiss(true, 'guardado');
        },
        error: (e: HttpErrorResponse) => {
          this.guardando.set(false);
          const msg =
            e.status === 409 ? 'Ese correo ya pertenece a otra cuenta.' : 'No pudimos guardar los cambios. Inténtalo de nuevo.';
          this.errorServidor.set(msg);
          this.anuncio.set(msg);
        },
      });
  }
}

