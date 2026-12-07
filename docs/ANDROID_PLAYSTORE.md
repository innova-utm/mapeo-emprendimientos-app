# Guía Android y Google Play Store — Emprendimientos EC

Esta guía resume la configuración mínima de permisos y los comandos exactos para compilar, sincronizar y empaquetar la aplicación Android lista para Google Play Console.

## 1. Configuración de Capacitor (`capacitor.config.ts`)

- `appId`: `ec.emprendimientos.app`
- `appName`: `Emprendimientos EC`
- `webDir`: `www`
- Seguridad en producción:
  - `server.androidScheme: 'https'`
  - `server.cleartext: false` (sin tráfico HTTP en claro en producción)
  - `android.allowMixedContent: false`

> Asegúrate de que `src/environments/environment.prod.ts` apunte a tu backend productivo sobre **HTTPS**.

---

## 2. Permisos mínimos en `android/app/src/main/AndroidManifest.xml`

Tras generar el proyecto Android, verifica que `AndroidManifest.xml` incluya **únicamente** los permisos estrictamente necesarios:

```xml
<!-- Conexión con la API y mapas -->
<uses-permission android:name="android.permission.INTERNET" />

<!-- Ubicación en primer plano (solo cuando el usuario abre el mapa o fija su sucursal) -->
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

### Permisos que NO debes agregar (políticas de Google Play)

- **NO agregar `android.permission.ACCESS_BACKGROUND_LOCATION`**: la app solo solicita ubicación en primer plano cuando el usuario interactúa con el mapa o registra una sucursal.
- **NO agregar permisos invasivos de galería** (`READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`): la subida de fotos usa `MediaPickerService` con `@capacitor/camera`, que delega en el **Photo Picker nativo de Android** y la cámara del sistema sin solicitar acceso completo al almacenamiento.

---

## 3. Sincronización con Android

1. **Crear la plataforma Android** (solo la primera vez, si aún no existe la carpeta `android/`):
   ```bash
   npx cap add android
   ```
   *(Si el paquete `@capacitor/android` aún no está instalado, instálalo primero con `npm install @capacitor/android`.)*

2. **Compilar la app web en producción y sincronizar con Android**:
   ```bash
   npm run build && npx cap sync android
   ```
   *(En Windows PowerShell 5.1: `npm run build; npx cap sync android`)*

3. **Abrir el proyecto en Android Studio**:
   ```bash
   npx cap open android
   ```

---

## 4. Generar APK de pruebas y AAB firmado para Google Play

### A. APK de pruebas (para instalar en dispositivos físicos / QA)

- **Desde Android Studio:** `Build` → `Build Bundle(s) / APK(s)` → `Build APK(s)`.
- **Desde terminal (dentro de `android/`):**
  ```bash
  ./gradlew assembleDebug
  ```
  Salida: `android/app/build/outputs/apk/debug/app-debug.apk`

### B. Android App Bundle (`.aab`) firmado para Google Play Console

1. Crea (una sola vez) tu keystore de publicación y resguárdalo fuera del repositorio Git:
   ```bash
   keytool -genkey -v -keystore emprendimientos-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
2. **Desde Android Studio (recomendado):**
   - `Build` → `Generate Signed Bundle / APK...` → **Android App Bundle**.
   - Selecciona tu archivo `.jks`, alias y contraseñas, y elige la variante **release**.
3. **Desde terminal (una vez configurado `signingConfigs.release` en `android/app/build.gradle`):**
   ```bash
   ./gradlew bundleRelease
   ```
   Salida: `android/app/build/outputs/bundle/release/app-release.aab`

4. Sube el archivo `app-release.aab` en **Google Play Console** (Pruebas internas / Cerradas / Producción) junto con las URLs públicas de Política de Privacidad y Eliminación de Cuenta (ya enlazadas desde el Tab Perfil).
