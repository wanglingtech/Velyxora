# Tokyo Night — `tokyo-night`

| Campo | Valor |
|---|---|
| ID | `tokyo-night` |
| Nombre | Tokyo Night |
| Categoría | `artistic` — Artísticos |
| Modo | Oscuro |
| Radio base | `0.875rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Metrópolis nocturna: azul índigo profundo, lavanda suave y rosa neón. Es una
paleta de editor muy reconocible, elegante y descansada. Ideal para perfiles
que quieren un look nocturno sin perder legibilidad.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#1A1B26` |
| `bgSecondary` → `--bg-secondary` | `#16161E` |
| `surface` → `--surface` | `#24283B` |
| `surfaceElevated` → `--surface-elevated` | `#2F3549` |
| `surfaceHover` → `--surface-hover` | `#383E58` |
| `primary` → `--primary` | `#7AA2F7` |
| `primaryHover` → `--primary-hover` | `#5E8BEA` |
| `primaryGlow` → `--primary-glow` | `rgba(122, 162, 247, 0.35)` |
| `violetBright` → `--violet-bright` | `#F7768E` |
| `accentGlow` → `--accent-glow` | `#BB9AF7` |
| `textPrimary` → `--text-primary` | `#C0CAF5` |
| `textSecondary` → `--text-secondary` | `#9AA5CE` |
| `textMuted` → `--text-muted` | `#68729A` |
| `borderSubtle` → `--border-subtle` | `#292E42` |
| `borderFocus` → `--border-focus` | `#7AA2F7` |

## Muestras

`#1A1B26` · `#24283B` · `#7AA2F7` · `#F7768E`

## Efecto ambiental recomendado

`rain` o `fireflies`. Alternativas: `aurora` (sobria) y `none`.

## Accesibilidad

- Texto `#C0CAF5` sobre `#1A1B26`: AA en tamaños normales; para párrafos largos
  preferir `--text-secondary`.
- **Riesgo:** blanco sobre `--primary` `#7AA2F7` ronda 2.5:1; usar texto oscuro
  en CTAs.
- El rosa `--violet-bright` destaca bien: reservarlo para metadatos y hover.

## Reutilización

```css
[data-theme='tokyo-night'] {
  --bg-main: #1a1b26;
  --bg-secondary: #16161e;
  --surface: #24283b;
  --surface-elevated: #2f3549;
  --surface-hover: #383e58;
  --primary: #7aa2f7;
  --primary-hover: #5e8bea;
  --primary-glow: rgba(122, 162, 247, 0.35);
  --violet-bright: #f7768e;
  --accent-glow: #bb9af7;
  --text-primary: #c0caf5;
  --text-secondary: #9aa5ce;
  --text-muted: #68729a;
  --border-subtle: #292e42;
  --border-focus: #7aa2f7;
  --theme-radius: 0.875rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/tokyo-night.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
