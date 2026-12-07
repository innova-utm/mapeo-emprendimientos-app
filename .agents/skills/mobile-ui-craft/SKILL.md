---
name: mobile-ui-craft
description: Reglas de diseño móvil, identidad visual, micro-interacciones y UX para la app de emprendimientos locales en Ionic + Angular + Capacitor. Aplicar en todas las pantallas y componentes UI.
---

# Mobile UI Craft — Identidad y UX

## 1. Paleta de Color (Cero tonos institucionales, cero degradados IA)

- **Fondo base (`--app-bg`):** `#FAF9F7` (blanco cálido; nunca blanco clínico `#FFFFFF` en toda la pantalla).
- **Superficie / Tarjetas (`--app-surface`):** `#FFFFFF` con borde sutil `1px solid #ECEAE4` y sombra mínima (`0 2px 8px rgba(24, 24, 27, 0.04)`).
- **Primario (`--ion-color-primary`):** `#E85D3F` (Terracota Coral) para acentos de marca, tabs activos, badges clave y CTAs destacados.
- **Tinta / Contraste (`--app-ink`):** `#18181B` para títulos, textos principales y botones primarios de alto contraste.
- **Texto secundario (`--app-muted`):** `#6B6860` para subtítulos, distancias y metadatos.
- **Semánticos estrictos:**
  - Éxito / WhatsApp / Abierto: `#16A34A` (usar solo en botones `wa.me` y estados positivos).
  - Reseñas / Destacados: `#D97706` (estrellas y etiquetas de calificación).
  - Alerta / Suspensión / Error: `#DC2626`.
- **Prohibido:** degradados morados/azules genéricos, fondos oscuros neón, sombras difusas gigantes y abuso de emojis en títulos o botones.

## 2. Tipografía y Jerarquía

- **Fuente principal:** `Plus Jakarta Sans` (títulos con `font-weight: 700` y `letter-spacing: -0.02em`) y `Inter` o fuente del sistema para cuerpo legible (`15px–16px`).
- **Números tabulares:** aplicar `font-variant-numeric: tabular-nums` en precios (`$8.50`), distancias (`1.2 km`), contadores del carrito y códigos de pedido (`PED-000001`).
- **Copywriting natural:** usar español cercano y directo de Ecuador (_"Cerca de ti"_, _"A cotizar por WhatsApp"_, _"¿Todo bien con tu pedido?"_). Evitar frases robóticas o excesivamente formales.

## 3. Fotografía y Tarjetas

- La fotografía del local o producto es la protagonista: usar proporciones consistentes (`aspect-ratio: 4 / 3` en locales, `1 / 1` en productos) con `object-fit: cover` y `border-radius: 14px`.
- Mostrar máximo 3 datos clave por tarjeta en listados (foto, nombre + categoría, calificación/distancia o precio) para evitar ruido visual.
- Usar _skeleton screens_ (`ion-skeleton-text`) estilizados al cargar; evitar spinners bloqueantes en pantalla completa.

## 4. Animaciones y Micro-interacciones

- **Tactilidad:** al presionar tarjetas o botones principales, aplicar un ligero feedback de escala (`transform: scale(0.98)` en `:active` con `transition: transform 120ms cubic-bezier(0.2, 0, 0, 1)`).
- **Entrada suave:** listas y tarjetas nuevas entran con transición ligera de opacidad + desplazamiento corto (`8px`, `220ms ease-out`).
- **Sheet y Modales:** usar `ion-modal` con `breakpoints` (_bottom sheets_ nativos) para filtros, detalles de pines en el mapa y selección de presentaciones.
- **Accesibilidad de movimiento:** envolver animaciones personalizadas en `@media (prefers-reduced-motion: no-preference)`.

## 5. Ergonomía Móvil y Google Play Readiness

- **Zonas táctiles:** mínimo `44x44px` en todo elemento interactivo.
- **Safe Areas:** respetar siempre `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` en headers, tabs y botones flotantes.
- **Estados vacíos:** diseñar estados vacíos útiles con icono limpio, mensaje claro y un botón de acción directa (ej. _"Limpiar filtros"_ o _"Explorar mapa"_).
- **Transparencia:** mantener accesibles en Perfil los enlaces a Términos, Política de Privacidad y eliminación de cuenta (políticas de Google Play).
