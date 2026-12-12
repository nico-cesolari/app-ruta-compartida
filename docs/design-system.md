<!-- Archivo: docs/design-system.md -->
# Design System — Ruta Compartida

**Estado:** fundamentos visuales integrados en web y móvil. Las pantallas existentes se migran progresivamente; no se considera terminada la unificación hasta eliminar los estilos duplicados de cada pantalla.

## Principios

1. **Claro, confiable y orientado al viaje.** Fondos claros, superficies limpias, azul marino para estructura y naranja para marca/acciones.
2. **Jerarquía antes que decoración.** Una acción primaria por bloque; los estados se distinguen por color, texto e iconografía, no solo por color.
3. **Consistencia entre plataformas.** Los nombres semánticos y las escalas se mantienen; cada plataforma adapta únicamente los detalles nativos.
4. **Accesibilidad por defecto.** Objetivos táctiles de al menos 44 pt/px, foco visible en web, contraste suficiente y respeto por movimiento reducido.
5. **Sin estilos locales arbitrarios.** Los componentes nuevos consumen tokens; una pantalla no inventa un naranja, radio o sombra propio.

## Paleta semántica

| Token | Claro | Uso |
|---|---|---|
| `brand` | `#C0520A` | Marca y acentos de identidad |
| `brand-accent` | `#F28C28` | Acentos, ilustraciones y superficies destacadas; no usar texto blanco pequeño encima |
| `action` | `#B45309` | Acción principal con texto blanco |
| `ink` | `#0F1B3D` | Títulos, navegación y contenido de alta jerarquía |
| `text` | `#243047` | Texto principal |
| `text-muted` | `#667085` | Ayuda, metadatos y texto secundario |
| `background` | `#F5F7FB` | Fondo general |
| `surface` | `#FFFFFF` | Tarjetas, paneles y campos |
| `border` | `#E2E8F0` | Divisores y contornos |
| `success` | `#157347` | Operación correcta / confirmada |
| `warning` | `#854D0E` | Atención / pendiente |
| `danger` | `#B42318` | Error / acción destructiva |
| `info` | `#315B9A` | Información neutral |

La aplicación móvil utiliza el tema claro como apariencia predeterminada. La variante oscura queda definida y sincronizada para futuras activaciones; conserva el significado de cada token y cambia superficies, texto y estados. Nunca se debe reutilizar un color de estado para decorar una sección.

## Escalas

### Espaciado

Escala base de 4: **4, 8, 12, 16, 20, 24, 28 y 32**. Se usan múltiplos de esta escala para padding, separación de campos y composición.

### Radios

- `sm`: 8 — controles pequeños y etiquetas.
- `md`: 14 — campos y botones.
- `lg`: 22 — tarjetas y superficies principales.
- `pill`: 999 — chips y estados.

### Tipografía

| Nivel | Tamaño / interlineado | Uso |
|---|---:|---|
| Display | 34 / 40 | Título principal de pantalla |
| Title | 22 / 28 | Título de sección |
| Heading | 18 / 24 | Tarjeta o bloque |
| Body | 15 / 22 | Lectura general |
| Label | 14 / 19 | Campos y controles |
| Caption | 12 / 17 | Metadatos y ayudas |

Web prioriza Manrope con fallback nativo. Móvil utiliza la familia del sistema operativo para respetar las convenciones de cada plataforma.

### Controles y movimiento

- Alto táctil mínimo: 44.
- Botón móvil: 54 estándar / 46 compacto.
- Animaciones breves y funcionales; evitar movimiento ornamental.
- En web, los estados `:focus-visible` tienen un anillo perceptible.
- Con `prefers-reduced-motion` o preferencia nativa activa se desactiva el movimiento no esencial.

## Componentes

### Móvil

- **`BotonAccion`** es el botón base único. Variantes: `principal`, `secundario`, `peligro`, `texto` y `contorno`. Maneja carga, deshabilitado, iconos, accesibilidad y objetivo táctil.
- **`BotonPrincipal` / `PrimaryButton`** son adaptadores de compatibilidad; no deben incorporar estilos propios.
- **`CampoTexto`** concentra el patrón de entrada. Los campos nuevos deben reutilizarlo en vez de recrear bordes y estados. Admite `value` para campos controlados y `defaultValue` para campos no controlados; no se deben enviar ambos a React Native. Los errores se anuncian y los valores válidos usan el color semántico de éxito.
- **`CampoSelector`** comparte alturas, radios y espaciado con los campos de texto.
- **`ChipEstado`** y **`Etiqueta`** son los patrones semánticos para estados y categorías; los componentes nuevos no deben definir chips propios.
- **`PanelSuperficie` / `Tarjeta`** resuelven borde, radio, densidad y elevación de tarjetas.
- **`TemaProvider`** y `useTema()` son la fuente de tema claro/oscuro. No leer `Appearance` desde cada pantalla.
- **`ScreenContainer`** aplica áreas seguras y anchos responsivos; **`LoadingView`** ofrece un progreso anunciado con su contexto completo para lectores de pantalla.
- **`src/core/theme/design-system.ts`** es la entrada recomendada a tokens y escalas; los valores originales continúan definidos en `theme.ts` y `paletas.ts`.

### Web

`web/src/design-system.css` se importa al final de las hojas globales. Provee tokens y clases base:

- `.rc-button`, `.rc-button--primary`, `.rc-button--secondary`, `.rc-button--ghost`, `.rc-button--danger`
- `.rc-card`
- `.rc-badge` con modificadores semánticos
- `.rc-field`, `.rc-field__hint`, `.rc-field__error`
- `.rc-icon-button`
- `.rc-divider`, `.rc-stack` y `.rc-inline`

Las clases existentes de la web consumen aliases de los mismos tokens para que el cambio sea gradual y no requiera reescribir las pantallas de una sola vez.

## Reglas de implementación

- Importar tokens desde la entrada del sistema, no copiar hexadecimales en componentes.
- No usar `brand-accent` para texto pequeño sobre blanco ni texto blanco pequeño sobre naranja brillante.
- Acciones irreversibles usan variante destructiva y confirmación explícita.
- Estados deben incluir una etiqueta textual; no depender únicamente de verde/rojo.
- Las tarjetas no deben anidarse sin una razón funcional.
- Evitar sombras fuertes; usar borde y separación antes que elevación.
- Cada migración de pantalla debe preservar contratos, navegación y comportamiento funcional.

## Plan de adopción

1. **Fundamentos** (este cambio): tokens, escalas, reglas y componentes base disponibles en ambos clientes.
2. **Componentes compartidos:** migrar botones, campos, tarjetas, chips y diálogos para eliminar variantes duplicadas.
3. **Pantallas prioritarias:** inicio/búsqueda, publicar viaje, reservas, centro de operaciones y perfil.
4. **Auditoría visual y accesible:** contraste, tamaños táctiles, estados vacíos, errores, carga, tema oscuro y responsive.
5. **Retirada de estilos heredados:** eliminar reglas duplicadas solo después de migrar y verificar cada pantalla.
