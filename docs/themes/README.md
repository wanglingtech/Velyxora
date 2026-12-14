# 🎨 Sistema de Temas (Theme Engine)

Guía completa del motor de apariencia del portafolio: **17 temas**, 16 tokens de color,
14 efectos ambientales, acento personalizado, splash de arranque temático y escena
navideña inmersiva.

> Estado: ✅ vigente · Última revisión: 2026-12-13

---

## 1. Qué resuelve

- Cambiar la identidad visual de **toda** la aplicación sin tocar componentes.
- Mantener una única fuente de verdad de colores (`ThemeDefinition`) mapeada a variables CSS.
- Permitir que el administrador publique un tema global (Supabase + `localStorage`).
- Añadir acentos y efectos sin duplicar estilos.
- Adaptar la **pantalla de carga** al tema activo antes de que React hidrate.
- Ofrecer una experiencia ligera y accesible (sin jank) incluso con animaciones.

---

## 2. Arquitectura

```
frontend/src/themes/
├── theme.types.ts          # Contratos: ThemeId, ThemeColors, ThemeDefinition, ThemeSettings…
├── theme.registry.ts       # Registro de los 17 temas + helpers
├── theme.provider.tsx      # ThemeProvider: aplica tokens, data-theme y paleta de splash
├── theme.storage.ts        # Ajustes por defecto y almacenamiento legacy
├── appearance.registry.tsx # Catálogo de efectos, acentos y etiquetas de categoría
├── index.ts                # Barrel público (importa desde '../../themes')
└── themes/
    ├── cyberpunk-purple.ts
    ├── hacker-terminal.ts
    ├── … (17 en total)
    └── christmas.ts
```

### Flujo de datos

```
portfolioStorage (kv_portfolio_database_v1)  ──►  ThemeProvider
        ▲                                              │
        │ updateAppearance()                           │ CSS vars + data-theme
        │ (panel admin)                                ▼
Supabase (site_appearance)                    Componentes con Tailwind
                                                       │
                                                       ├─ AmbientEffects (canvas)
                                                       └─ ChristmasScene (solo tema christmas)
```

1. `appearanceToSettings()` convierte `SiteAppearance` en `ThemeSettings`.
2. `getThemeById()` resuelve el `ThemeDefinition` (con fallback al tema base).
3. El `useEffect` del provider escribe los tokens en `document.documentElement`
   y fija `data-theme="<id>"`.
4. Los componentes usan clases como `bg-(--surface)`, `text-(--text-primary)`,
   `border-(--border-subtle)`, por lo que **heredan el tema sin cambios**.
5. El acento personalizado (`customAccentColor`) sobreescribe `--primary`,
   `--violet-bright`, `--accent-glow` y `--primary-glow`.

### Persistencia

| Clave | Contenido | Dónde se escribe |
|---|---|---|
| `kv_portfolio_database_v1` | `appearance` dentro de la base completa | `portfolioStorage.updateAppearance()` |
| `kv_boot_palette_v1` | Paleta mínima para el splash (`index.html`) | `ThemeProvider` |
| `kv_boot_splash_seen_v1` | Splash ya mostrado en la sesión | `main.tsx` |
| `kv_portfolio_theme_settings_v1` | Ajustes legacy (no usado por el provider actual) | `theme.storage.ts` |

La apariencia se sincroniza con Supabase y la ven todos los visitantes.

---

## 3. Tokens

| Token CSS | Uso típico |
|---|---|
| `--bg-main` | Fondo global de la app |
| `--bg-secondary` | Cabeceras, drawers, fondo de modales |
| `--surface` | Tarjetas y paneles |
| `--surface-elevated` | Controles, chips, estados elevados |
| `--surface-hover` | Estados hover de superficies |
| `--primary` | CTA, filtros activos, foco |
| `--primary-hover` | Hover del CTA |
| `--primary-glow` | Sombras y halos |
| `--violet-bright` | Etiquetas mono, iconos de acento |
| `--accent-glow` | Texto de acento y enlaces |
| `--text-primary` | Texto principal |
| `--text-secondary` | Texto de apoyo |
| `--text-muted` | Texto terciario / placeholders |
| `--border-subtle` | Bordes de tarjetas e inputs |
| `--border-focus` | Anillo de foco |
| `--theme-radius` | Radio base del tema |
| `--font-heading` | Títulos (`h1`–`h4`, `.font-display`) |
| `--font-body` | Cuerpo |
| `--font-mono` | Código, metadatos |

Además, cada tema puede declarar `effects` (`hasScanlines`, `hasGlow`,
`glassmorphism`, `terminalVibe`, `crtVibe`).

---

## 4. Catálogo

| Tema | ID | Categoría | Documento |
|---|---|---|---|
| Cyberpunk Purple | `cyberpunk-purple` | Futuristas | [cyberpunk-purple.md](./cyberpunk-purple.md) |
| Hacker Terminal | `hacker-terminal` | Tecnológicos | [hacker-terminal.md](./hacker-terminal.md) |
| Developer Studio | `developer-studio` | Tecnológicos | [developer-studio.md](./developer-studio.md) |
| Industrial Tech | `industrial-tech` | Tecnológicos | [industrial-tech.md](./industrial-tech.md) |
| Neural AI | `neural-ai` | Futuristas | [neural-ai.md](./neural-ai.md) |
| Anime Cyber | `anime-cyber` | Futuristas | [anime-cyber.md](./anime-cyber.md) |
| Cosmic Universe | `cosmic-universe` | Futuristas | [cosmic-universe.md](./cosmic-universe.md) |
| Tokyo Night | `tokyo-night` | Artísticos | [tokyo-night.md](./tokyo-night.md) |
| Dracula Night | `dracula-night` | Artísticos | [dracula-night.md](./dracula-night.md) |
| Anime Dream | `anime-dream` | Artísticos | [anime-dream.md](./anime-dream.md) |
| Synthwave 80s | `synthwave-80s` | Retro | [synthwave-80s.md](./synthwave-80s.md) |
| Retro Computer | `retro-computer` | Retro | [retro-computer.md](./retro-computer.md) |
| Rock / Metal | `rock-metal` | Premium | [rock-metal.md](./rock-metal.md) |
| Gothic Eclipse | `gothic-eclipse` | Premium | [gothic-eclipse.md](./gothic-eclipse.md) |
| Luxury Gold | `luxury-gold` | Premium | [luxury-gold.md](./luxury-gold.md) |
| Glassmorphism | `glassmorphism` | Premium | [glassmorphism.md](./glassmorphism.md) |
| Christmas Magic | `christmas` | Navideños | [christmas.md](./christmas.md) |

Plantilla para crear uno nuevo: [\_PLANTILLA.md](./_PLANTILLA.md).

---

## 5. Crear un tema nuevo

1. **Define el tema** en `frontend/src/themes/themes/mi-tema.ts`:

```ts
import { ThemeDefinition } from '../theme.types';

export const miTemaTheme: ThemeDefinition = {
  id: 'mi-tema',
  name: 'Mi Tema',
  category: 'tech', // tech | futuristic | artistic | retro | premium | seasonal
  description: 'Una línea que venda el tema.',
  colors: {
    bgMain: '#000000',
    bgSecondary: '#0A0A0A',
    surface: '#141414',
    surfaceElevated: '#1E1E1E',
    surfaceHover: '#282828',
    primary: '#22D3EE',
    primaryHover: '#06B6D4',
    primaryGlow: 'rgba(34, 211, 238, 0.4)',
    violetBright: '#A5F3FC',
    accentGlow: '#E0F2FE',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    borderSubtle: '#334155',
    borderFocus: '#22D3EE'
  },
  swatches: ['#000000', '#141414', '#22D3EE', '#A5F3FC'],
  fontHeading: "'Outfit', sans-serif",
  fontBody: "'Inter', sans-serif",
  fontMono: "'JetBrains Mono', monospace",
  borderRadius: '0.875rem',
  effects: { hasGlow: true }
};
```

2. Añade el ID a `ThemeId` en `theme.types.ts`.
3. Impórtalo y regístralo en `THEME_REGISTRY` y `ALL_THEMES` (`theme.registry.ts`).
4. Crea su documento en `docs/markdown/themes/` con `_PLANTILLA.md`.
5. Verifica contraste, responsive (360×640, 390×844, 844×390, 768×1024, 1920×1080)
   y `prefers-reduced-motion`.
6. `npm run typecheck` y `npm run build`.

> No hace falta tocar componentes: los tokens se aplican solos.
> El contador del selector se calcula con `allThemes.length`.

---

## 6. Efectos ambientales (14)

`none`, `particles`, `rain`, `snow`, `matrix`, `stardust`, `fireflies`, `aurora`,
`warp`, `bubbles`, `digital_waves`, `constellations`, `plasma`, `grid_pulse`.

- Se renderizan en un `<canvas>` fijo (`AmbientEffects.tsx`).
- Reaccionan al acento del tema.
- Se pausan con `prefers-reduced-motion`.
- **Tema navideño**: si el efecto elegido es `snow`, se suprime el canvas genérico
  para no duplicar nieve (la escena navideña ya la aporta).

---

## 7. Splash / pantalla de carga temática

`index.html` incluye un script inline que lee `kv_boot_palette_v1` **antes del primer
pintado** y escribe los tokens `--boot-*`, `data-boot-theme` y `theme-color`.

- El `ThemeProvider` guarda esa paleta cada vez que cambia el tema o el acento.
- Resultado: la pantalla de carga usa fondo, marca, barra y textos del tema activo.
- Es responsive (safe areas, `clamp()`, landscape corto) y respeta `prefers-reduced-motion`.
- Limitación: en la **primera visita** de un dispositivo aún no hay paleta guardada;
  se muestra la paleta base hasta que el tema se aplique y quede cacheado.

---

## 8. Rendimiento

| Regla | Implementación |
|---|---|
| No cargar la escena si no toca | `ChristmasScene` retorna `null` fuera de `christmas` |
| Canvas con presupuesto | 30 fps en móvil / 45 fps en escritorio |
| Densidad adaptativa | 30–70 copos móvil, 55–120 escritorio |
| Píxeles | `devicePixelRatio` limitado a 1.5 |
| Pausa real | `visibilitychange` cancela el `requestAnimationFrame` |
| Sin filtros por frame | Glow con círculos SVG estáticos, no `drop-shadow` |
| Capas compuestas | Trineo y balanceo con `transform` + `will-change` |
| Densidad móvil | Se ocultan la mitad de bombillas de la guirnalda y el árbol lateral |
| Imágenes | `loading="lazy"` + `decoding="async"` |
| Movimiento reducido | Se apagan animaciones y se oculta el trineo |

---

## 9. Accesibilidad

- Foco visible: `focus-visible:ring-2 ring-(--violet-bright)`.
- Controles solo-icono con `aria-label` + `title` (ej. villancico).
- Decoraciones con `aria-hidden="true"` y `pointer-events-none`.
- El villancico arranca solo tras un gesto del usuario y se puede silenciar;
  la preferencia queda guardada.
- **Riesgo conocido**: varios temas usan `--primary` claro y los CTA llevan texto
  blanco. Si el contraste es < 4.5:1, usar texto oscuro (`--bg-main`) o agrandar
  el texto. Cada documento de tema lo señala.

---

## 10. Reutilizar en otro proyecto

1. Copia `frontend/src/themes/` y el bloque de tokens de `frontend/src/index.css`.
2. Envuelve tu app con `<ThemeProvider>` y usa `useTheme()`.
3. Sustituye colores fijos por `var(--token)` (o clases Tailwind `bg-(--surface)`).
4. Copia el script de `index.html` si quieres splash temático.
5. Mantén el contrato: **un tema = 16 tokens + radio + fuentes + effects**.

Snippet mínimo para cualquier app (sin React):

```css
[data-theme='mi-tema'] {
  --bg-main: #000;
  --bg-secondary: #0a0a0a;
  --surface: #141414;
  --surface-elevated: #1e1e1e;
  --surface-hover: #282828;
  --primary: #22d3ee;
  --primary-hover: #06b6d4;
  --primary-glow: rgba(34, 211, 238, 0.4);
  --violet-bright: #a5f3fc;
  --accent-glow: #e0f2fe;
  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --border-subtle: #334155;
  --border-focus: #22d3ee;
  --theme-radius: 0.875rem;
}
```

```html
<html data-theme="mi-tema">…</html>
```

---

## 11. Checklist antes de publicar un tema

- [ ] Tokens completos (16) y legibles.
- [ ] Contraste de texto principal y secundario ≥ 4.5:1.
- [ ] Aviso si `--primary` es claro (texto de botón oscuro).
- [ ] Radio y fuentes coherentes con la personalidad.
- [ ] Probado con efecto ambiental activo y sin él.
- [ ] Probado en móvil, tablet, landscape y escritorio.
- [ ] Sin scroll horizontal ni solapamientos con controles flotantes.
- [ ] `prefers-reduced-motion` verificado.
- [ ] Splash temático correcto.
- [ ] Documento del tema creado y enlazado en este índice.
