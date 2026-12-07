import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

import { environment } from '../../../environments/environment';
import { DocumentoLegalDto } from '../auth/auth.models';

@Injectable({ providedIn: 'root' })
export class LegalService {
  private readonly http = inject(HttpClient);

  private readonly _docs = signal<DocumentoLegalDto[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal(false);
  readonly documentos = this._docs.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  load(force = false): void {
    if (this._loading() || (!force && this._docs().length > 0)) return;
    this._loading.set(true);
    this._error.set(false);
    this.http.get<DocumentoLegalDto[]>(`${environment.apiUrl}/catalogos/documentos-legales`).subscribe({
      next: (docs) => {
        this._docs.set(docs.filter((d) => d.estado === 'activo'));
        this._loading.set(false);
      },
      error: () => {
        this._error.set(true);
        this._loading.set(false);
      },
    });
  }
}

