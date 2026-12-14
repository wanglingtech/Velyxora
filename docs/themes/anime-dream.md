# Anime Dream — `anime-dream`

| Campo | Valor |
|---|---|
| ID | `anime-dream` |
| Nombre | Anime Dream |
| Categoría | `artistic` — Artísticos |
| Modo | Oscuro |
| Radio base | `1.25rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Atmósfera onírica: lilas pastel, rosa soñador y esquinas muy redondeadas. La
interfaz se siente suave y envolvente. Encaja en perfiles creativos, ilustración,
diseño o proyectos con narrativa emocional.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#120E1D` |
| `bgSecondary` → `--bg-secondary` | `#1C152E` |
| `surface` → `--surface` | `#271F3F` |
| `surfaceElevated` → `--surface-elevated` | `#342953` |
| `surfaceHover` → `--surface-hover` | `#423569` |
| `primary` → `--primary` | `#C084FC` |
| `primaryHover` → `--primary-hover` | `#A855F7` |
| `primaryGlow` → `--primary-glow` | `rgba(192, 132, 252, 0.35)` |
| `violetBright` → `--violet-bright` | `#F472B6` |
| `accentGlow` → `--accent-glow` | `#A5B4FC` |
| `textPrimary` → `--text-primary` | `#FAF5FF` |
| `textSecondary` → `--text-secondary` | `#E9D5FF` |
| `textMuted` → `--text-muted` | `#B493DB` |
| `borderSubtle` → `--border-subtle` | `#4E376E` |
| `borderFocus` → `--border-focus` | `#C084FC` |

## Muestras

`#120E1D` · `#271F3F` · `#C084FC` · `#F472B6`

## Efecto ambiental recomendado

`bubbles`, `aurora` o `fireflies`. Evitar `matrix` y `rain`, que rompen el tono.

## Accesibilidad

- Texto claro sobre lilas oscuros: AA/AAA.
- **Riesgo:** blanco sobre `--primary` `#C084FC` ronda 2.7:1; usar texto oscuro
  o tamaño grande en CTAs.
- `textMuted` es claro y legible; aun así reservarlo para texto terciario.

## Reutilización

```css
[data-theme='anime-dream'] {
  --bg-main: #120e1d;
  --bg-secondary: #1c152e;
  --surface: #271f3f;
  --surface-elevated: #342953;
  --surface-hover: #423569;
  --primary: #c084fc;
  --primary-hover: #a855f7;
  --primary-glow: rgba(192, 132, 252, 0.35);
  --violet-bright: #f472b6;
  --accent-glow: #a5b4fc;
  --text-primary: #faf5ff;
  --text-secondary: #e9d5ff;
  --text-muted: #b493db;
  --border-subtle: #4e376e;
  --border-focus: #c084fc;
  --theme-radius: 1.25rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/anime-dream.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
