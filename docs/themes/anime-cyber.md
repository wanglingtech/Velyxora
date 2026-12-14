# Anime Cyber — `anime-cyber`

| Campo | Valor |
|---|---|
| ID | `anime-cyber` |
| Nombre | Anime Cyber |
| Categoría | `futuristic` — Futuristas |
| Modo | Oscuro |
| Radio base | `1rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Anime futurista de alto impacto: magenta neón, cian eléctrico y amarillo de
acento. Bordes más redondeados y energía visual alta. Pensado para portafolios
creativos, gaming o experiencias de marca.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0D0C1D` |
| `bgSecondary` → `--bg-secondary` | `#15132B` |
| `surface` → `--surface` | `#201D3D` |
| `surfaceElevated` → `--surface-elevated` | `#2B2752` |
| `surfaceHover` → `--surface-hover` | `#383269` |
| `primary` → `--primary` | `#FF2A85` |
| `primaryHover` → `--primary-hover` | `#E61570` |
| `primaryGlow` → `--primary-glow` | `rgba(255, 42, 133, 0.45)` |
| `violetBright` → `--violet-bright` | `#00F0FF` |
| `accentGlow` → `--accent-glow` | `#FFE600` |
| `textPrimary` → `--text-primary` | `#FFF0F7` |
| `textSecondary` → `--text-secondary` | `#DBC9E8` |
| `textMuted` → `--text-muted` | `#9782B3` |
| `borderSubtle` → `--border-subtle` | `#483A6E` |
| `borderFocus` → `--border-focus` | `#FF2A85` |

## Muestras

`#0D0C1D` · `#201D3D` · `#FF2A85` · `#00F0FF`

## Efecto ambiental recomendado

`particles` con acento magenta. Alternativas: `warp`, `bubbles` y `aurora`.

## Accesibilidad

- Texto principal y secundario: AA sobre fondos oscuros.
- **Riesgo:** blanco sobre `--primary` `#FF2A85` ronda 3.5:1; usar texto oscuro
  o tamaño grande en CTAs.
- El amarillo `--accent-glow` solo debe usarse sobre fondos oscuros.

## Reutilización

```css
[data-theme='anime-cyber'] {
  --bg-main: #0d0c1d;
  --bg-secondary: #15132b;
  --surface: #201d3d;
  --surface-elevated: #2b2752;
  --surface-hover: #383269;
  --primary: #ff2a85;
  --primary-hover: #e61570;
  --primary-glow: rgba(255, 42, 133, 0.45);
  --violet-bright: #00f0ff;
  --accent-glow: #ffe600;
  --text-primary: #fff0f7;
  --text-secondary: #dbc9e8;
  --text-muted: #9782b3;
  --border-subtle: #483a6e;
  --border-focus: #ff2a85;
  --theme-radius: 1rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/anime-cyber.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
