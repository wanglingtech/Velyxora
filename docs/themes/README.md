# 🎨 Sistema de Temas (Theme Engine)

Guía completa del motor de apariencia del portafolio: **18 temas**, 16 tokens de color,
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
frontend/src/
├── services/themeCatalog.ts     # Fuente única: THEME_IDS, ThemeColors y THEMES (18 temas)
├── services/themeService.ts     # Preferencias, migración, sanitización y apply() a CSS vars
├── theme/ThemeContext.tsx       # ThemeProvider + estado compartido
├── theme/themeContextValue.ts   # Contexto y hook useTheme()
├── components/theme/            # Escena de Navidad y arte ambiental por tema
└── index.css                    # Alias de tokens, capas ambientales y estilos .xm-*
```

### Flujo de datos

```
localStorage (velyxora_theme_v1)  ──►  ThemeProvider
        ▲                                   │
        │ updatePreferences()               │ CSS vars + data-theme + category
        │ (ThemeManager)                    ▼
Componentes con Tailwind            ThemeAmbient (SVG del tema)
                                             │
                                             └─ ChristmasScene (solo christmas)
```

1. `getThemeDefinition()` resuelve el `ThemeDefinition` con fallback a `velyxora`.
2. `themeService.apply()` escribe los tokens en `document.documentElement`,
   fija `data-theme`, `data-category`, el radio, las fuentes y `theme-color`.
3. Los componentes usan clases como `bg-(--surface)`, `text-(--text-primary)`,
   `border-(--border-subtle)`, por lo que **heredan el tema sin cambios**.
4. `ThemeAmbient` monta `/svg/themes/<id>/ambient.svg`; Navidad omite ese arte
   porque su escena ya aporta aura, nieve, árbol, chimenea y trineo.
5. `getThemeDefinition()` nunca devuelve `undefined`: un id desconocido cae en
   `THEMES[0]` y la migración convierte el antiguo `cyberpunk` en
   `cyberpunk-purple`.

### Persistencia

| Clave | Contenido | Dónde se escribe |
|---|---|---|
| `velyxora_theme_v1` | `ThemePreferences` completo (tema, logo, decoración, nieve, luces y música) | `themeService.updatePreferences()` |
| `velyxora:theme-change` | Evento `CustomEvent` para sincronizar pestañas y componentes | `themeService.updatePreferences()` |

La preferencia es local al dispositivo; no se envía al backend.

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
| Velyxora Night | `velyxora` | Original | — (identidad base) |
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

Los 18 temas están implementados en `THEMES`. Las siete categorías válidas son
`default`, `seasonal`, `artistic`, `futuristic`, `tech`, `retro` y `premium`.

### 4.1 Recursos SVG por tema

```
frontend/public/svg/themes/
├── <theme-id>/ambient.svg   # fondo ambiental estático (todos menos christmas)
├── christmas/tree.svg       # árbol
├── christmas/fireplace.svg  # chimenea
├── christmas/santa.svg      # Papá Noel, trineo y renos
└── christmas/lights.svg     # guirnalda LED secuencial
```

- No se permiten SVG sueltos en `frontend/public/`: todo asset vive en su tema.
- `ambient.svg` es estático, transparente en los bordes gracias a una viñeta con
  el `bgMain` del tema y sin `<script>` ni `<foreignObject>`.
- `ThemeAmbient.tsx` resuelve la ruta por `ThemeId`; no hay mapas duplicados.
- Navidad usa su escena propia y omite `ambient.svg` para no duplicar capas.

Plantilla para crear uno nuevo: [\_PLANTILLA.md](./_PLANTILLA.md).

---

## 5. Crear un tema nuevo

1. **Define el tema** en `frontend/src/services/themeCatalog.ts`: añade un objeto a
   `THEMES` y su id a `THEME_IDS` (la unión `ThemeId` se deriva sola).

```ts
{
  id: 'mi-tema',
  name: 'Mi Tema',
  category: 'tech', // default | seasonal | artistic | futuristic | tech | retro | premium
  description: 'Una línea que venda el tema.',
  tags: ['código', 'cian'],
  colors: {
    bgMain: '#000000',
    bgSecondary: '#0A0A0A',
    surface: '#141414',
    surfaceElevated: '#1E1E1E',
    surfaceHover: '#282828',
    primary: '#22D3EE',
    primaryHover: '#06B6D4',
    primaryStrong: '#06B6D4',
    primaryGlow: 'rgba(34, 211, 238, 0.4)',
    violetBright: '#A5F3FC',
    accentGlow: '#E0F2FE',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    borderSubtle: '#334155',
    borderFocus: '#22D3EE',
    // Conserva los tokens de estado del tema base:
    ...baseStatus,
    accentSoft: '#A5F3FC',
    accentStrong: '#06B6D4',
    violetSoft: '#A5F3FC',
    violetStrong: '#06B6D4',
  },
  swatches: ['#000000', '#141414', '#22D3EE', '#A5F3FC'],
  fontHeading: FONT_HEADING,
  fontBody: FONT_BODY,
  fontMono: FONT_MONO,
  borderRadius: '0.875rem',
  effects: { hasGlow: true },
}
```

2. Crea `docs/themes/<id>.md` a partir de [\_PLANTILLA.md](./_PLANTILLA.md) y
   enlázalo en la tabla de la sección 4.
3. Crea `frontend/public/svg/themes/<id>/ambient.svg` (sin `<script>` ni
   `<foreignObject>`, con una viñeta del color `bgMain`).
4. Añade el caso en `frontend/test/theme.test.ts`; la prueba compara los 15
   tokens documentados contra `THEMES` y verifica la carpeta y el SVG.
5. Verifica contraste, responsive (360×640, 390×844, 844×390, 768×1024, 1920×1080)
   y `prefers-reduced-motion`.
6. `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.

> No hace falta tocar componentes: los tokens se aplican solos.
> `ThemeManager` lista `THEMES` y busca por nombre, descripción y etiquetas.

---

## 6. Arte ambiental por tema

`ThemeAmbient.tsx` monta una única imagen fija con el arte del tema activo:

- Ruta: `/svg/themes/<id>/ambient.svg`, resuelta desde `ThemeId`.
- Es estática y decorativa (`aria-hidden`, `pointer-events: none`).
- `object-fit: cover` la adapta a cualquier viewport sin deformarla.
- En impresión y con movimiento reducido se comporta como fondo inerte.
- **Tema navideño**: no usa `ambient.svg`; `ChristmasScene` aporta aura, nieve,
  árbol, chimenea y trineo.

---

## 7. Preferencias y persistencia

`ThemeProvider` mantiene un único estado con:

| Preferencia | Uso |
|---|---|
| `theme` | `ThemeId` activo |
| `logoRotation` / `logoIntervalMs` | Alternancia de los dos logos |
| `decorations` | Escena navideña completa |
| `snow` / `lights` | Nieve y guirnalda de Navidad |
| `music` | Estado de los villancicos |

- Se guardan en `localStorage` bajo `velyxora_theme_v1`.
- Cada cambio emite `velyxora:theme-change` para sincronizar consumidores.
- Al salir de `christmas`, `christmasMusic.stop()` detiene el audio.
- El tema por defecto es `christmas` durante diciembre y `velyxora` el resto del año.

---

## 8. Rendimiento

| Regla | Implementación |
|---|---|
| No cargar la escena si no toca | `ChristmasScene` retorna `null` fuera de `christmas` |
| Un solo SVG ambiental | `ThemeAmbient` monta únicamente el arte del tema activo |
| Sin JavaScript por tema | Los `ambient.svg` no incluyen scripts ni animaciones |
| Canvas con presupuesto | 30 fps en móvil / 45 fps en escritorio |
| Densidad adaptativa | 50 copos móvil, 100 escritorio |
| Píxeles | `devicePixelRatio` limitado a 1.5 |
| Pausa real | `visibilitychange` cancela el `requestAnimationFrame` |
| Sin filtros por frame | Glow con círculos SVG estáticos, no `drop-shadow` |
| Capas compuestas | Trineo y balanceo con `transform` + `will-change` |
| Guirnalda | `lights.svg` escala con `transform`; sin bombillas DOM |
| Movimiento reducido | Se apagan animaciones y se ocultan trineo, nieve y guirnalda |

---

## 9. Accesibilidad

- Foco visible: `focus-visible:ring-2 ring-(--violet-bright)`.
- Controles solo-icono con `aria-label` + `title` (ej. villancico).
- Decoraciones con `aria-hidden="true"` y `pointer-events-none`.
- El villancico arranca solo tras un gesto del usuario y se puede silenciar;
  la preferencia queda guardada.
- `prefers-reduced-motion: reduce` mantiene las luces encendidas sin secuencia.
  El ajuste interno de movimiento reducido oculta la guirnalda y las capas
  animadas.
- **Riesgo conocido**: varios temas usan `--primary` claro y los CTA llevan texto
  blanco. Si el contraste es < 4.5:1, usar texto oscuro (`--bg-main`) o agrandar
  el texto. Cada documento de tema lo señala.

---

## 10. Reutilizar en otro proyecto

1. Copia `frontend/src/services/themeCatalog.ts`, `themeService.ts` y
   `frontend/src/theme/`.
2. Copia el bloque de tokens y alias de `frontend/src/index.css`.
3. Copia `frontend/public/svg/themes/` si quieres el arte ambiental y la escena.
4. Envuelve tu app con `<ThemeProvider>` y usa `useTheme()`.
5. Sustituye colores fijos por `var(--token)` (o clases Tailwind `bg-(--surface)`).
6. Mantén el contrato: **15 tokens documentados + tokens de estado + radio +
   fuentes + effects**.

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

- [ ] Tokens completos y legibles.
- [ ] Contraste de texto principal y secundario ≥ 4.5:1.
- [ ] Aviso si `--primary` es claro (texto de botón oscuro).
- [ ] Radio y fuentes coherentes con la personalidad.
- [ ] `ambient.svg` creado, sin scripts y con el color primario correcto.
- [ ] Probado en móvil, tablet, landscape y escritorio.
- [ ] Sin scroll horizontal ni solapamientos con controles flotantes.
- [ ] `prefers-reduced-motion` verificado.
- [ ] Documento del tema creado y enlazado en este índice.
