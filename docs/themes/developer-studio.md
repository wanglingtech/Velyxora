# Developer Studio — `developer-studio`

| Campo | Valor |
|---|---|
| ID | `developer-studio` |
| Nombre | Developer Studio |
| Categoría | `tech` — Tecnológicos |
| Modo | Oscuro |
| Radio base | `0.625rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow: false` |

## Descripción

Inspirado en IDEs modernos (GitHub Dark + azul cobalto). Superficies neutras,
bordes definidos y jerarquía sobria. Ideal para portfolios de ingeniería donde
la legibilidad pesa más que el espectáculo.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0D1117` |
| `bgSecondary` → `--bg-secondary` | `#161B22` |
| `surface` → `--surface` | `#21262D` |
| `surfaceElevated` → `--surface-elevated` | `#30363D` |
| `surfaceHover` → `--surface-hover` | `#383E47` |
| `primary` → `--primary` | `#0284C7` |
| `primaryHover` → `--primary-hover` | `#0369A1` |
| `primaryGlow` → `--primary-glow` | `rgba(56, 189, 248, 0.35)` |
| `violetBright` → `--violet-bright` | `#38BDF8` |
| `accentGlow` → `--accent-glow` | `#7DD3FC` |
| `textPrimary` → `--text-primary` | `#F0F6FC` |
| `textSecondary` → `--text-secondary` | `#C9D1D9` |
| `textMuted` → `--text-muted` | `#8B949E` |
| `borderSubtle` → `--border-subtle` | `#30363D` |
| `borderFocus` → `--border-focus` | `#38BDF8` |

## Muestras

`#0D1117` · `#21262D` · `#0284C7` · `#38BDF8`

## Efecto ambiental recomendado

`none` o `particles` muy tenue. Alternativas: `digital_waves` y `grid_pulse`
para dashboards; evitar efectos que compitan con el código.

## Accesibilidad

- Texto sobre fondos oscuros: AA/AAA.
- **Riesgo:** blanco sobre `--primary` `#0284C7` queda en torno a 4.1:1.
  Usar texto oscuro o agrandar el texto del CTA.
- Bordes y estados usan `--border-subtle`; no dependen solo del color de glow.

## Reutilización

```css
[data-theme='developer-studio'] {
  --bg-main: #0d1117;
  --bg-secondary: #161b22;
  --surface: #21262d;
  --surface-elevated: #30363d;
  --surface-hover: #383e47;
  --primary: #0284c7;
  --primary-hover: #0369a1;
  --primary-glow: rgba(56, 189, 248, 0.35);
  --violet-bright: #38bdf8;
  --accent-glow: #7dd3fc;
  --text-primary: #f0f6fc;
  --text-secondary: #c9d1d9;
  --text-muted: #8b949e;
  --border-subtle: #30363d;
  --border-focus: #38bdf8;
  --theme-radius: 0.625rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/developer-studio.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
