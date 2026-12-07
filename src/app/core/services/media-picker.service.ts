import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (contrato OpenAPI)
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export interface PickedImage {
  file: File;
  sizeBytes: number;
  mimeType: AllowedImageMimeType;
}

export type MediaPickResult =
  | { status: 'picked'; image: PickedImage }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

const EXTENSION_BY_MIME: Record<AllowedImageMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function normalizeMimeType(rawType: string | undefined, format?: string): string {
  const cleaned = (rawType ?? '').trim().toLowerCase();
  if (cleaned === 'image/jpg') return 'image/jpeg';
  if (cleaned) return cleaned;
  const fmt = (format ?? '').trim().toLowerCase();
  if (fmt === 'jpg' || fmt === 'jpeg') return 'image/jpeg';
  if (fmt === 'png') return 'image/png';
  if (fmt === 'webp') return 'image/webp';
  return '';
}

function isAllowedMime(mime: string): mime is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
}

/**
 * Selector de imágenes compatible con políticas de Google Play:
 * - En móvil (Android/iOS): utiliza el Photo Picker / Cámara del sistema vía `@capacitor/camera`
 *   sin solicitar permisos invasivos de acceso completo a la galería (`READ_MEDIA_IMAGES`).
 * - En navegador web: fallback limpio a `<input type="file" accept="image/jpeg,image/png,image/webp">`.
 * Valida formato y peso máximo (5 MB) antes de construir el `FormData`.
 */
@Injectable({ providedIn: 'root' })
export class MediaPickerService {
  async pickImage(): Promise<MediaPickResult> {
    if (Capacitor.isNativePlatform()) {
      return this.pickFromNativeCamera();
    }
    return this.pickFromWebInput();
  }

  private async pickFromNativeCamera(): Promise<MediaPickResult> {
    try {
      const photo = await Camera.getPhoto({
        source: CameraSource.Prompt,
        resultType: CameraResultType.Uri,
        quality: 85,
        width: 1600,
        correctOrientation: true,
        promptLabelHeader: 'Agregar foto',
        promptLabelPhoto: 'Elegir de galería',
        promptLabelPicture: 'Tomar foto',
        promptLabelCancel: 'Cancelar',
      });

      if (!photo.webPath) {
        return { status: 'cancelled' };
      }

      const response = await fetch(photo.webPath);
      const blob = await response.blob();
      const mime = normalizeMimeType(blob.type, photo.format);

      if (!isAllowedMime(mime)) {
        return {
          status: 'error',
          message: 'Formato no permitido. Usa una foto JPG, PNG o WebP.',
        };
      }

      if (blob.size > MAX_IMAGE_SIZE_BYTES) {
        return {
          status: 'error',
          message: 'La imagen pesa más de 5 MB. Elige una foto más liviana.',
        };
      }

      const ext = EXTENSION_BY_MIME[mime];
      const file = new File([blob], `foto-${Date.now()}.${ext}`, { type: mime });
      return {
        status: 'picked',
        image: { file, sizeBytes: file.size, mimeType: mime },
      };
    } catch (err: unknown) {
      const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
      if (msg.includes('cancel') || msg.includes('user cancelled')) {
        return { status: 'cancelled' };
      }
      if (msg.includes('permission') || msg.includes('denied')) {
        return {
          status: 'error',
          message: 'No tenemos permiso para usar la cámara o galería. Puedes activarlo en Ajustes.',
        };
      }
      return {
        status: 'error',
        message: 'No pudimos cargar la foto seleccionada. Inténtalo de nuevo.',
      };
    }
  }

  private pickFromWebInput(): Promise<MediaPickResult> {
    if (typeof document === 'undefined') {
      return Promise.resolve({
        status: 'error',
        message: 'Este dispositivo no soporta la selección de archivos.',
      });
    }

    return new Promise<MediaPickResult>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = ALLOWED_IMAGE_MIME_TYPES.join(',');
      input.style.position = 'fixed';
      input.style.left = '-9999px';
      input.style.opacity = '0';

      let settled = false;
      const finish = (result: MediaPickResult) => {
        if (settled) return;
        settled = true;
        input.remove();
        resolve(result);
      };

      input.addEventListener('change', () => {
        const file = input.files?.[0];
        if (!file) {
          finish({ status: 'cancelled' });
          return;
        }

        const mime = normalizeMimeType(file.type, file.name.split('.').pop());
        if (!isAllowedMime(mime)) {
          finish({
            status: 'error',
            message: 'Formato no permitido. Sube una imagen JPG, PNG o WebP.',
          });
          return;
        }

        if (file.size > MAX_IMAGE_SIZE_BYTES) {
          finish({
            status: 'error',
            message: 'La imagen supera los 5 MB permitidos. Prueba con una más liviana.',
          });
          return;
        }

        const normalizedFile =
          file.type === mime ? file : new File([file], file.name, { type: mime });
        finish({
          status: 'picked',
          image: {
            file: normalizedFile,
            sizeBytes: normalizedFile.size,
            mimeType: mime,
          },
        });
      });

      input.addEventListener('cancel', () => finish({ status: 'cancelled' }));

      document.body.appendChild(input);
      input.click();
    });
  }
}
