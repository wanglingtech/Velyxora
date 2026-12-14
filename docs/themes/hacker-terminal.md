# Hacker Terminal — `hacker-terminal`

| Campo | Valor |
|---|---|
| ID | `hacker-terminal` |
| Nombre | Hacker Terminal |
| Categoría | `tech` — Tecnológicos |
| Modo | Oscuro |
| Radio base | `0.35rem` |
| Fuentes | JetBrains Mono en títulos, cuerpo y mono |
| Efectos declarados | `hasScanlines`, `terminalVibe`, `hasGlow` |

## Descripción

Consola Matrix: verde fósforo brillante, tipografía monoespaciada en todo el
interfaz, aristas casi rectas y micro-scanlines. Pensado para demos de hacking
ético, ciberseguridad o terminales de monitoreo.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#050905` |
| `bgSecondary` → `--bg-secondary` | `#091309` |
| `surface` → `--surface` | `#0F1E0F` |
| `surfaceElevated` → `--surface-elevated` | `#162C16` |
| `surfaceHover` → `--surface-hover` | `#1D381D` |
| `primary` → `--primary` | `#00FF66` |
| `primaryHover` → `--primary-hover` | `#00DD55` |
| `primaryGlow` → `--primary-glow` | `rgba(0, 255, 102, 0.35)` |
| `violetBright` → `--violet-bright` | `#10B981` |
| `accentGlow` → `--accent-glow` | `#34D399` |
| `textPrimary` → `--text-primary` | `#E6FFE6` |
| `textSecondary` → `--text-secondary` | `#8AC98A` |
| `textMuted` → `--text-muted` | `#4F7C4F` |
| `borderSubtle` → `--border-subtle` | `#1C421C` |
| `borderFocus` → `--border-focus` | `#00FF66` |

## Muestras

`#050905` · `#0F1E0F` · `#00FF66` · `#34D399`

## Efecto ambiental recomendado

`matrix` es el acompañamiento natural. Alternativas: `rain`, `digital_waves`
y `none` para una terminal sobria.

## Accesibilidad

- Texto claro sobre fondos casi negros: AAA.
- **Riesgo:** `--primary` es un verde neón muy claro; el texto blanco encima
  **no** cumple AA. En CTAs hay que usar texto oscuro (`--bg-main`) o aumentar
  tamaño/peso.
- Las scanlines deben ser sutiles y no reducir la legibilidad del texto.

## Reutilización

```css
[data-theme='hacker-terminal'] {
  --bg-main: #050905;
  --bg-secondary: #091309;
  --surface: #0f1e0f;
  --surface-elevated: #162c16;
  --surface-hover: #1d381d;
  --primary: #00ff66;
  --primary-hover: #00dd55;
  --primary-glow: rgba(0, 255, 102, 0.35);
  --violet-bright: #10b981;
  --accent-glow: #34d399;
  --text-primary: #e6ffe6;
  --text-secondary: #8ac98a;
  --text-muted: #4f7c4f;
  --border-subtle: #1c421c;
  --border-focus: #00ff66;
  --theme-radius: 0.35rem;
  --font-heading: 'JetBrains Mono', monospace;
  --font-body: 'JetBrains Mono', monospace;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/hacker-terminal.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
