# Synthwave 80s — `synthwave-80s`

| Campo | Valor |
|---|---|
| ID | `synthwave-80s` |
| Nombre | Synthwave 80s |
| Categoría | `retro` — Retro |
| Modo | Oscuro |
| Radio base | `0.75rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Retrofuturismo Outrun: atardecer magenta, naranja cromo y violeta de horizonte.
Con el efecto de retícula el conjunto evoca los 80 sin caer en el cliché
pixelado. Ideal para gaming, música y cultura pop.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#13091B` |
| `bgSecondary` → `--bg-secondary` | `#1E0E2B` |
| `surface` → `--surface` | `#2B133D` |
| `surfaceElevated` → `--surface-elevated` | `#3B1A54` |
| `surfaceHover` → `--surface-hover` | `#4B226B` |
| `primary` → `--primary` | `#FF007F` |
| `primaryHover` → `--primary-hover` | `#E0006F` |
| `primaryGlow` → `--primary-glow` | `rgba(255, 0, 127, 0.45)` |
| `violetBright` → `--violet-bright` | `#FF8A00` |
| `accentGlow` → `--accent-glow` | `#A855F7` |
| `textPrimary` → `--text-primary` | `#FFF1F8` |
| `textSecondary` → `--text-secondary` | `#F3C5E7` |
| `textMuted` → `--text-muted` | `#AC779B` |
| `borderSubtle` → `--border-subtle` | `#611F73` |
| `borderFocus` → `--border-focus` | `#FF007F` |

## Muestras

`#13091B` · `#2B133D` · `#FF007F` · `#FF8A00`

## Efecto ambiental recomendado

`grid_pulse` es el complemento perfecto. Alternativas: `warp`,
`digital_waves` y `rain`.

## Accesibilidad

- Texto principal y secundario: AA sobre púrpuras oscuros.
- **Riesgo:** blanco sobre `--primary` `#FF007F` ronda 3.6:1; para texto normal
  usar texto oscuro o tamaño grande.
- El naranja `--violet-bright` sobre superficies oscuras es suficiente para
  etiquetas, no para párrafos largos.

## Reutilización

```css
[data-theme='synthwave-80s'] {
  --bg-main: #13091b;
  --bg-secondary: #1e0e2b;
  --surface: #2b133d;
  --surface-elevated: #3b1a54;
  --surface-hover: #4b226b;
  --primary: #ff007f;
  --primary-hover: #e0006f;
  --primary-glow: rgba(255, 0, 127, 0.45);
  --violet-bright: #ff8a00;
  --accent-glow: #a855f7;
  --text-primary: #fff1f8;
  --text-secondary: #f3c5e7;
  --text-muted: #ac779b;
  --border-subtle: #611f73;
  --border-focus: #ff007f;
  --theme-radius: 0.75rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/synthwave-80s.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
