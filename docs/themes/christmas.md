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
| `ChristmasGarland.tsx` | 16 bombillas de colores bajo la barra superior |
| `ChristmasTree.tsx` | `/svg/arbolnavidad.svg`, abajo a la izquierda en Inicio |
| `ChristmasScene.tsx` | `/svg/chimenea.svg`, abajo a la derecha en Inicio |
| `SantaSleighFlyby.tsx` | SVG de Papá Noel con trineo, renos y estelas |
| `ChristmasCarolControl.tsx` | Botón flotante para reproducir/silenciar |
| `useChristmasCarol.ts` | Villancico sintetizado con Web Audio |

- Aura de fondo con dos gradientes radiales (oro y rojo).
- El trineo cruza cada 34 s (3 s de espera) con balanceo suave.
- El villancico es “Jingle Bells” (dominio público, 1857) interpretado con
  campanillas sintetizadas: sin MP3, sin red y sin derechos.
- Preferencia de audio en `kv_christmas_carol_enabled_v1`.
- Arranca tras el primer gesto del usuario (política de autoplay) y se puede
  silenciar.

## Rendimiento

| Medida | Valor |
|---|---|
| Nieve · fps | 30 móvil / 45 escritorio |
| Nieve · copos | 30–70 móvil / 55–120 escritorio |
| Nieve · píxeles | `devicePixelRatio` máx. 1.5 |
| Pausa | Al ocultar la pestaña se cancela el `requestAnimationFrame` |
| Guirnalda | 8 bombillas visibles en móvil (CSS), 16 en pantallas grandes |
| Árbol y chimenea | SVG transparentes; ocultos con movimiento reducido o impresión |
| Glow | Círculos SVG estáticos en lugar de `drop-shadow` |
| Trineo | `transform` + `will-change`; sin filtros por frame |
| Nieve duplicada | Si el efecto ambiental es `snow`, se suprime el canvas genérico |
| Imágenes | `loading="lazy"` y `decoding="async"` |

## Responsive

- **360×640 / 390×844**: trineo hasta 310 px, árbol y chimenea de 27vw, control de villancico
  compacto con safe-area inferior, guirnalda reducida.
- **768×1024**: árbol y chimenea de 140 px, guirnalda completa.
- **844×390 (landscape)**: decoraciones inferiores de 25vh; trineo bajo la barra.
- **1920×1080**: árbol y chimenea de 300 px, trineo hasta 510 px.

## Accesibilidad

- Toda la decoración es `aria-hidden` y `pointer-events-none`.
- El botón del villancico tiene `aria-label`, `aria-pressed` y `title`.
- `prefers-reduced-motion: reduce`: sin nieve, sin trineo y luces estáticas.
- Blanco sobre `--primary` `#B4232B` ronda 6.5:1 (AA).
- La música no se reproduce hasta que el usuario interactúa y puede silenciarse
  en cualquier momento.

## Splash

Con este tema activo, el splash de arranque toma `#04120C` como fondo, oro en la
marca y rojo en la barra, porque `ThemeProvider` guarda la paleta en
`kv_boot_palette_v1`.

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
`frontend/src/components/effects/christmas/`, `frontend/src/hooks/useChristmasCarol.ts`
y el bloque CSS `.xm-*` de `frontend/src/index.css`.

## Archivos

- Definición: `frontend/src/themes/themes/christmas.ts`
- Escena: `frontend/src/components/effects/christmas/`
- Audio: `frontend/src/hooks/useChristmasCarol.ts`
- Estilos y animaciones: `frontend/src/index.css` (sección “Christmas Magic”)
- Registro: `frontend/src/themes/theme.registry.ts`
