# Christmas Magic — `christmas`

| Campo | Valor |
|---|---|
| ID | `christmas` |
| Nombre | Christmas Magic |
| Categoría | `seasonal` — Navideños |
| Modo | Oscuro |
| Radio base | `1rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Nochebuena en el pinar: verdes profundos, rojo terciopelo y oro cálido. Es el
único tema **inmersivo**: además de recolorear la interfaz, activa una escena
con nieve, guirnalda, árbol lateral, Papá Noel en trineo y villancico.

Este tema requiere más trabajo que un simple cambio de tokens; por eso tiene
componentes, audio y reglas de rendimiento propias.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#04120C` |
| `bgSecondary` → `--bg-secondary` | `#061A10` |
| `surface` → `--surface` | `#0B2518` |
| `surfaceElevated` → `--surface-elevated` | `#113021` |
| `surfaceHover` → `--surface-hover` | `#174230` |
| `primary` → `--primary` | `#B4232B` |
| `primaryHover` → `--primary-hover` | `#8E1A21` |
| `primaryGlow` → `--primary-glow` | `rgba(220, 38, 38, 0.4)` |
| `violetBright` → `--violet-bright` | `#E6C879` |
| `accentGlow` → `--accent-glow` | `#F7DFA5` |
| `textPrimary` → `--text-primary` | `#FFF7E8` |
| `textSecondary` → `--text-secondary` | `#CBC3AE` |
| `textMuted` → `--text-muted` | `#9A937E` |
| `borderSubtle` → `--border-subtle` | `#254734` |
| `borderFocus` → `--border-focus` | `#E6C879` |

## Muestras

`#04120C` · `#0B2518` · `#B4232B` · `#E6C879`

## Escena inmersiva

| Componente | Qué hace |
|---|---|
| `ChristmasScene.tsx` | Orquestador; retorna `null` fuera del tema |
| `ChristmasSnowfall.tsx` | Nieve en canvas con capas de profundidad |
| `ChristmasGarland.tsx` | `/svg/themes/christmas/lights.svg`, guirnalda LED secuencial |
| `ChristmasTree.tsx` | `/svg/themes/christmas/tree.svg`, abajo a la izquierda en Inicio |
| `ChristmasScene.tsx` | `/svg/themes/christmas/fireplace.svg`, abajo a la derecha en Inicio |
| `SantaSleighFlyby.tsx` | `/svg/themes/christmas/santa.svg` con trineo, renos y estelas |
| `ChristmasCarolControl.tsx` | Botón flotante para reproducir/silenciar |
| `useChristmasCarol.ts` | Villancico sintetizado con Web Audio |

- Aura de fondo con dos gradientes radiales (oro y rojo).
- La guirnalda conserva el SVG del usuario: cable, casquillos, cristal, brillo
  LED y secuencia de 12 s con 12 fases independientes.
- El trineo cruza cada 34 s (3 s de espera) con balanceo suave.
- El villancico es "Jingle Bells" (dominio público, 1857) interpretado con
  campanillas sintetizadas: sin MP3, sin red y sin derechos.
- Preferencia de audio en `velyxora_theme_v1` (campo `music`).
- Arranca tras el primer gesto del usuario (política de autoplay) y se puede
  silenciar.

## Rendimiento

| Medida | Valor |
|---|---|
| Nieve · fps | Móvil 24/30, tablet 28/36, escritorio 36/45 según potencia |
| Nieve · copos | Móvil 28/40, tablet 36/52, escritorio 55/80 |
| Nieve · píxeles | `devicePixelRatio` máx. 1 en equipos limitados; 1,25 en el resto |
| Pausa | Pestaña oculta o capa fuera de vista: se detiene el canvas y se pausa CSS según visibilidad |
| Guirnalda | Un `<img>` SVG escalado con `transform`; 0 nodos de bombilla en el DOM |
| Árbol, chimenea y trineo | SVG transparentes; ocultos con movimiento reducido o impresión |
| Brillo | SVG estáticos, sin SMIL; se anima solo la opacidad de la luz y la transformación de las capas |
| Filtros SVG | Sin `feGaussianBlur`/`feDropShadow` en árbol, chimenea ni trineo |
| Aislamiento | `contain: layout paint style` en guirnalda y nieve |
| Trineo | `transform` + `will-change`; sin filtros por frame |
| Nieve duplicada | Una sola capa; no se monta arte ambiental adicional en Navidad |

## Responsive

- **360×640 / 390×844**: trineo hasta 310 px, árbol y chimenea de 27vw, control de villancico
  compacto con safe-area inferior, guirnalda a escala `0.4` (50 px de alto).
- **768×1024**: árbol y chimenea de 140 px, guirnalda a escala `0.52`.
- **844×390 (landscape)**: decoraciones inferiores de 25vh; trineo bajo la barra.
- **1920×1080**: árbol y chimenea de 300 px, trineo hasta 510 px, guirnalda a escala `0.62`.
- La guirnalda nunca genera scroll horizontal: el contenedor recorta y la imagen
  se escala desde la esquina superior izquierda.

## Accesibilidad

- Toda la decoración es `aria-hidden` y `pointer-events-none`.
- El botón del villancico tiene `aria-label`, `aria-pressed` y `title`.
- `prefers-reduced-motion: reduce`: sin nieve, sin trineo y luces encendidas sin
  secuencia ni balanceo (regla dentro de `lights.svg`).
- El ajuste interno de movimiento reducido (`data-reduce-motion`) oculta la
  guirnalda junto con árbol, trineo y nieve.
- Blanco sobre `--primary` `#B4232B` ronda 6.5:1 (AA).
- La música no se reproduce hasta que el usuario interactúa y puede silenciarse
  en cualquier momento.

## Primer pintado

`frontend/index.html` declara un `theme-color` estático (`#08090D`). El tema se
aplica cuando `ThemeProvider` hidrata, así que no existe un splash temático
persistido ni un script de arranque: la CSP principal de `frontend/vercel.json`
solo permite `script-src 'self'` y bloquearía cualquier script inline.

## Reutilización

```css
[data-theme='christmas'] {
  --bg-main: #04120c;
  --bg-secondary: #061a10;
  --surface: #0b2518;
  --surface-elevated: #113021;
  --surface-hover: #174230;
  --primary: #b4232b;
  --primary-hover: #8e1a21;
  --primary-glow: rgba(220, 38, 38, 0.4);
  --violet-bright: #e6c879;
  --accent-glow: #f7dfa5;
  --text-primary: #fff7e8;
  --text-secondary: #cbc3ae;
  --text-muted: #9a937e;
  --border-subtle: #254734;
  --border-focus: #e6c879;
  --theme-radius: 1rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

Para reutilizar la escena en otro proyecto, copia
`frontend/src/components/theme/`, `frontend/public/svg/themes/christmas/` y el
bloque CSS `.xm-*` de `frontend/src/index.css`.

## Archivos

- Definición: `frontend/src/services/themeCatalog.ts` (objeto `christmas`)
- Escena: `frontend/src/components/theme/`
- Audio: `frontend/src/services/christmasMusicService.ts` y
  `frontend/src/components/theme/useChristmasCarol.ts`
- Estilos y animaciones: `frontend/src/index.css` (sección "Christmas Magic")
- Arte: `frontend/public/svg/themes/christmas/{tree,fireplace,santa,lights}.svg`
- Registro: `frontend/src/services/themeService.ts`
