# Dracula Night — `dracula-night`

| Campo | Valor |
|---|---|
| ID | `dracula-night` |
| Nombre | Dracula Night |
| Categoría | `artistic` — Artísticos |
| Modo | Oscuro |
| Radio base | `0.75rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

La paleta legendaria de desarrolladores: pizarra oscuro, púrpura vampiro, rosa
brillante y cian. Familiar, con personalidad y muy cómoda para leer. Buena
opción si buscas un tema de editor reconocible sin renunciar al estilo.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#282A36` |
| `bgSecondary` → `--bg-secondary` | `#21222C` |
| `surface` → `--surface` | `#343746` |
| `surfaceElevated` → `--surface-elevated` | `#44475A` |
| `surfaceHover` → `--surface-hover` | `#52556B` |
| `primary` → `--primary` | `#BD93F9` |
| `primaryHover` → `--primary-hover` | `#A876F5` |
| `primaryGlow` → `--primary-glow` | `rgba(189, 147, 249, 0.4)` |
| `violetBright` → `--violet-bright` | `#FF79C6` |
| `accentGlow` → `--accent-glow` | `#8BE9FD` |
| `textPrimary` → `--text-primary` | `#F8F8F2` |
| `textSecondary` → `--text-secondary` | `#D0D0CA` |
| `textMuted` → `--text-muted` | `#6272A4` |
| `borderSubtle` → `--border-subtle` | `#44475A` |
| `borderFocus` → `--border-focus` | `#BD93F9` |

## Muestras

`#282A36` · `#343746` · `#BD93F9` · `#FF79C6`

## Efecto ambiental recomendado

`aurora` o `fireflies`. Alternativas: `stardust` y `none`.

## Accesibilidad

- Texto principal `#F8F8F2` sobre `#282A36`: AAA.
- **Riesgo:** blanco sobre `--primary` `#BD93F9` ronda 2.4:1; usar texto oscuro
  en CTAs lilas.
- `textMuted` `#6272A4` es bajo para textos pequeños; preferir
  `--text-secondary` para información importante.

## Reutilización

```css
[data-theme='dracula-night'] {
  --bg-main: #282a36;
  --bg-secondary: #21222c;
  --surface: #343746;
  --surface-elevated: #44475a;
  --surface-hover: #52556b;
  --primary: #bd93f9;
  --primary-hover: #a876f5;
  --primary-glow: rgba(189, 147, 249, 0.4);
  --violet-bright: #ff79c6;
  --accent-glow: #8be9fd;
  --text-primary: #f8f8f2;
  --text-secondary: #d0d0ca;
  --text-muted: #6272a4;
  --border-subtle: #44475a;
  --border-focus: #bd93f9;
  --theme-radius: 0.75rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/dracula-night.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
