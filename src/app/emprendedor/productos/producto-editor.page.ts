import type { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  ToastController,
  type ToggleCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  cameraOutline,
  createOutline,
  imagesOutline,
  pricetagOutline,
  star,
  starOutline,
  trashOutline,
} from 'ionicons/icons';

import { CatalogosGeografiaService } from '../../core/services/catalogos-geografia.service';
import { MediaPickerService } from '../../core/services/media-picker.service';
import {
  MisProductosService,
  type CreatePresentacionDto,
  type EstadoProducto,
  type ImagenProductoResponseDto,
  type PresentacionResponseDto,
  type ProductoResponseDto,
  type UpdatePresentacionDto,
} from '../../core/services/mis-productos.service';
import { MediaUrlPipe, getPresentacionPriceLabel } from '../../core/utils/media-url';

type CampoProducto = 'nombre' | 'categoriaId';
type CampoPresentacion = 'nombre' | 'precio';

@Component({
  selector: 'app-producto-editor',
  templateUrl: './producto-editor.page.html',
  styleUrls: ['./producto-editor.page.scss'],
  imports: [
    MediaUrlPipe,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class ProductoEditorPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly productosService = inject(MisProductosService);
  private readonly catalogos = inject(CatalogosGeografiaService);
  private readonly mediaPicker = inject(MediaPickerService);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);

  protected readonly categorias = this.catalogos.categoriasProducto;

  protected readonly productoId = signal<string | null>(null);
  protected readonly esNuevo = computed(() => !this.productoId());
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);

  // Datos básicos
  protected readonly nombre = signal('');
  protected readonly categoriaId = signal('');
  protected readonly descripcion = signal('');
  protected readonly estado = signal<EstadoProducto>('activo');
  protected readonly tocados = signal<Partial<Record<CampoProducto, boolean>>>({});
  protected readonly intentoGuardar = signal(false);
  protected readonly guardandoProducto = signal(false);
  protected readonly errorProducto = signal<string | null>(null);

  // Presentaciones e imágenes (del producto actual en servicio)
  protected readonly productoActual = computed<ProductoResponseDto | null>(() => {
    const id = this.productoId();
    if (!id) return null;
    return this.productosService.productos().find((p) => p.id === id) ?? null;
  });

  protected readonly presentacionesActivas = computed<PresentacionResponseDto[]>(() => {
    const prod = this.productoActual();
    return (prod?.presentaciones ?? []).filter((p) => p.estado === 'activo');
  });

  protected readonly imagenes = computed<ImagenProductoResponseDto[]>(() => {
    return this.productoActual()?.imagenes ?? [];
  });

  // Modal de presentación
  protected readonly modalPresOpen = signal(false);
  protected readonly editandoPresId = signal<string | null>(null);
  protected readonly presNombre = signal('');
  protected readonly presDescripcion = signal('');
  protected readonly presRequiereCotizacion = signal(false);
  protected readonly presPrecio = signal('');
  protected readonly presTocados = signal<Partial<Record<CampoPresentacion, boolean>>>({});
  protected readonly presIntentoGuardar = signal(false);
  protected readonly guardandoPres = signal(false);
  protected readonly errorPres = signal<string | null>(null);

  // Galería
  protected readonly subiendoFoto = signal(false);
  protected readonly fotoEnCursoId = signal<string | null>(null);

  // Errores diferidos del producto
  protected readonly nombreError = computed(() => {
    if (!this.tocados().nombre && !this.intentoGuardar()) return null;
    const val = this.nombre().trim();
    if (!val) return 'Escribe el nombre del producto.';
    if (val.length > 150) return 'Máximo 150 caracteres.';
    return null;
  });

  protected readonly categoriaError = computed(() => {
    if (!this.tocados().categoriaId && !this.intentoGuardar()) return null;
    if (!this.categoriaId()) return 'Elige una categoría para el producto.';
    return null;
  });

  // Errores diferidos de la presentación
  protected readonly presNombreError = computed(() => {
    if (!this.presTocados().nombre && !this.presIntentoGuardar()) return null;
    const val = this.presNombre().trim();
    if (!val) return 'Escribe el nombre de la presentación (ej. Bolsa 250 g).';
    if (val.length > 100) return 'Máximo 100 caracteres.';
    return null;
  });

  protected readonly presPrecioError = computed(() => {
    if (this.presRequiereCotizacion()) return null;
    if (!this.presTocados().precio && !this.presIntentoGuardar()) return null;
    const raw = this.presPrecio().trim().replace(',', '.');
    if (!raw) return 'Ingresa un precio mayor a $0.00.';
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return 'El precio debe ser un número mayor a 0.';
    return null;
  });

  constructor() {
    addIcons({
      addOutline,
      cameraOutline,
      createOutline,
      imagesOutline,
      pricetagOutline,
      star,
      starOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    this.catalogos.loadCategoriasProducto();
    const paramId = this.route.snapshot.paramMap.get('productoId');
    if (!paramId || paramId === 'nuevo') {
      this.productoId.set(null);
      this.loading.set(false);
      return;
    }

    this.productoId.set(paramId);
    const cached = this.productosService.obtenerEnCache(paramId);
    if (cached) {
      this.hidratarFormulario(cached);
      this.loading.set(false);
    } else {
      this.productosService.listarProductos().subscribe({
        next: (lista) => {
          const found = lista.find((p) => p.id === paramId) ?? null;
          if (found) {
            this.hidratarFormulario(found);
          } else {
            this.notFound.set(true);
          }
          this.loading.set(false);
        },
        error: () => {
          this.notFound.set(true);
          this.loading.set(false);
        },
      });
    }
  }

  private hidratarFormulario(prod: ProductoResponseDto): void {
    this.nombre.set(prod.nombre ?? '');
    this.categoriaId.set(prod.categoria?.id ?? '');
    this.descripcion.set(prod.descripcion ?? '');
    this.estado.set(prod.estado ?? 'activo');
  }

  protected marcarTocado(campo: CampoProducto): void {
    this.tocados.update((prev) => ({ ...prev, [campo]: true }));
  }

  protected onInputValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value ?? '';
  }

  protected onEstadoToggle(event: Event): void {
    const checked = (event as ToggleCustomEvent).detail.checked;
    this.estado.set(checked ? 'activo' : 'inactivo');
  }

  protected guardarProducto(): void {
    this.intentoGuardar.set(true);
    this.errorProducto.set(null);
    if (this.nombreError() || this.categoriaError() || this.guardandoProducto()) return;

    this.guardandoProducto.set(true);
    const nombreTrim = this.nombre().trim();
    const descTrim = this.descripcion().trim();
    const idActual = this.productoId();

    if (!idActual) {
      this.productosService
        .crearProducto({
          nombre: nombreTrim,
          categoriaId: this.categoriaId(),
          ...(descTrim ? { descripcion: descTrim } : {}),
        })
        .subscribe({
          next: async (creado) => {
            this.guardandoProducto.set(false);
            this.productoId.set(creado.id);
            this.hidratarFormulario(creado);
            void this.router.navigate(['/emprendedor/productos', creado.id], { replaceUrl: true });
            await this.showToast('Producto creado. Ahora agrega presentaciones y fotos.');
          },
          error: (err: HttpErrorResponse) => {
            this.guardandoProducto.set(false);
            this.errorProducto.set(
              this.extraerError(err, 'No pudimos crear el producto. Revisa los datos e intenta de nuevo.'),
            );
          },
        });
      return;
    }

    this.productosService
      .actualizarProducto(idActual, {
        nombre: nombreTrim,
        categoriaId: this.categoriaId(),
        descripcion: descTrim,
        estado: this.estado(),
      })
      .subscribe({
        next: async (actualizado) => {
          this.guardandoProducto.set(false);
          this.hidratarFormulario(actualizado);
          await this.showToast('Cambios guardados.');
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoProducto.set(false);
          this.errorProducto.set(
            this.extraerError(err, 'No pudimos guardar los cambios. Inténtalo de nuevo.'),
          );
        },
      });
  }

  // ==================== Presentaciones ====================

  protected precioPresentacion(pres: PresentacionResponseDto): string {
    return getPresentacionPriceLabel(pres);
  }

  protected abrirNuevaPresentacion(): void {
    this.editandoPresId.set(null);
    this.presNombre.set('');
    this.presDescripcion.set('');
    this.presRequiereCotizacion.set(false);
    this.presPrecio.set('');
    this.presTocados.set({});
    this.presIntentoGuardar.set(false);
    this.errorPres.set(null);
    this.modalPresOpen.set(true);
  }

  protected abrirEditarPresentacion(pres: PresentacionResponseDto): void {
    this.editandoPresId.set(pres.id);
    this.presNombre.set(pres.nombre);
    this.presDescripcion.set(pres.descripcion ?? '');
    this.presRequiereCotizacion.set(pres.requiereCotizacion);
    this.presPrecio.set(
      !pres.requiereCotizacion && pres.precio != null ? String(pres.precio) : '',
    );
    this.presTocados.set({});
    this.presIntentoGuardar.set(false);
    this.errorPres.set(null);
    this.modalPresOpen.set(true);
  }

  protected cerrarModalPresentacion(): void {
    this.modalPresOpen.set(false);
  }

  protected marcarPresTocado(campo: CampoPresentacion): void {
    this.presTocados.update((prev) => ({ ...prev, [campo]: true }));
  }

  protected onCotizacionToggle(event: Event): void {
    const checked = (event as ToggleCustomEvent).detail.checked;
    this.presRequiereCotizacion.set(checked);
    if (checked) {
      this.presPrecio.set('');
    }
  }

  protected guardarPresentacion(): void {
    const prodId = this.productoId();
    if (!prodId || this.guardandoPres()) return;

    this.presIntentoGuardar.set(true);
    this.errorPres.set(null);
    if (this.presNombreError() || this.presPrecioError()) return;

    const requiereCotizacion = this.presRequiereCotizacion();
    const precioNum = requiereCotizacion
      ? undefined
      : Number(this.presPrecio().trim().replace(',', '.'));
    const descTrim = this.presDescripcion().trim();

    this.guardandoPres.set(true);
    const presId = this.editandoPresId();

    if (!presId) {
      const dto: CreatePresentacionDto = {
        nombre: this.presNombre().trim(),
        requiereCotizacion,
        ...(descTrim ? { descripcion: descTrim } : {}),
        ...(!requiereCotizacion && precioNum !== undefined ? { precio: precioNum } : {}),
      };

      this.productosService.crearPresentacion(prodId, dto).subscribe({
        next: async () => {
          this.guardandoPres.set(false);
          this.modalPresOpen.set(false);
          await this.showToast('Presentación agregada.');
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoPres.set(false);
          this.errorPres.set(
            this.extraerError(err, 'No pudimos crear la presentación. Revisa el precio e intenta de nuevo.'),
          );
        },
      });
      return;
    }

    const dto: UpdatePresentacionDto = {
      nombre: this.presNombre().trim(),
      descripcion: descTrim,
      requiereCotizacion,
      ...(!requiereCotizacion && precioNum !== undefined ? { precio: precioNum } : {}),
    };

    this.productosService.actualizarPresentacion(prodId, presId, dto).subscribe({
      next: async () => {
        this.guardandoPres.set(false);
        this.modalPresOpen.set(false);
        await this.showToast('Presentación actualizada.');
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoPres.set(false);
        this.errorPres.set(
          this.extraerError(err, 'No pudimos actualizar la presentación.'),
        );
      },
    });
  }

  protected async confirmarEliminarPresentacion(pres: PresentacionResponseDto): Promise<void> {
    const prodId = this.productoId();
    if (!prodId) return;

    const alert = await this.alertCtrl.create({
      header: 'Eliminar presentación',
      message: `¿Seguro que quieres quitar "${pres.nombre}" de este producto?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.productosService.eliminarPresentacion(prodId, pres.id).subscribe({
              next: async () => {
                await this.showToast('Presentación eliminada.');
              },
              error: async (err: HttpErrorResponse) => {
                await this.showToast(
                  this.extraerError(err, 'No pudimos eliminar la presentación.'),
                );
              },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  // ==================== Galería de fotos ====================

  protected async agregarFoto(): Promise<void> {
    const prodId = this.productoId();
    if (!prodId || this.subiendoFoto()) return;

    const result = await this.mediaPicker.pickImage();
    if (result.status === 'cancelled') return;
    if (result.status === 'error') {
      await this.showToast(result.message);
      return;
    }

    const esPrimera = this.imagenes().length === 0;
    this.subiendoFoto.set(true);

    this.productosService.subirImagen(prodId, result.image.file, esPrimera).subscribe({
      next: async () => {
        this.subiendoFoto.set(false);
        await this.showToast(esPrimera ? 'Foto agregada como portada.' : 'Foto subida.');
      },
      error: async (err: HttpErrorResponse) => {
        this.subiendoFoto.set(false);
        await this.showToast(
          this.extraerError(err, 'No pudimos subir la foto. Inténtalo de nuevo.'),
        );
      },
    });
  }

  protected marcarPortada(img: ImagenProductoResponseDto): void {
    const prodId = this.productoId();
    if (!prodId || img.esPrincipal || this.fotoEnCursoId()) return;

    this.fotoEnCursoId.set(img.id);
    this.productosService.marcarImagenPrincipal(prodId, img.id).subscribe({
      next: async () => {
        this.fotoEnCursoId.set(null);
        await this.showToast('Portada del producto actualizada.');
      },
      error: async (err: HttpErrorResponse) => {
        this.fotoEnCursoId.set(null);
        await this.showToast(
          this.extraerError(err, 'No pudimos cambiar la foto de portada.'),
        );
      },
    });
  }

  protected async confirmarEliminarFoto(img: ImagenProductoResponseDto): Promise<void> {
    const prodId = this.productoId();
    if (!prodId || this.fotoEnCursoId()) return;

    const alert = await this.alertCtrl.create({
      header: 'Eliminar foto',
      message: '¿Quieres borrar esta imagen del producto? Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.fotoEnCursoId.set(img.id);
            this.productosService.eliminarImagen(prodId, img.id).subscribe({
              next: async () => {
                this.fotoEnCursoId.set(null);
                await this.showToast('Foto eliminada.');
              },
              error: async (err: HttpErrorResponse) => {
                this.fotoEnCursoId.set(null);
                await this.showToast(this.extraerError(err, 'No pudimos eliminar la foto.'));
              },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  private extraerError(err: HttpErrorResponse, fallback: string): string {
    const raw = err.error?.message;
    if (typeof raw === 'string' && raw.trim()) return raw;
    if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
    return fallback;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      position: 'bottom',
      color: 'dark',
    });
    await toast.present();
  }
}
