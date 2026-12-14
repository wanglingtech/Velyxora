# Rock / Metal — `rock-metal`

| Campo | Valor |
|---|---|
| ID | `rock-metal` |
| Nombre | Rock / Metal |
| Categoría | `premium` — Premium |
| Modo | Oscuro |
| Radio base | `0.25rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Negro carbón, rojo carmesí y aristas afiladas. Algo así como un amplificador
encendido: agresivo pero sobrio. Útil para proyectos de música, eventos o
marcas con actitud.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0B0B0E` |
| `bgSecondary` → `--bg-secondary` | `#121217` |
| `surface` → `--surface` | `#1A1A22` |
| `surfaceElevated` → `--surface-elevated` | `#242430` |
| `surfaceHover` → `--surface-hover` | `#2E2E3D` |
| `primary` → `--primary` | `#DC2626` |
| `primaryHover` → `--primary-hover` | `#B91C1C` |
| `primaryGlow` → `--primary-glow` | `rgba(220, 38, 38, 0.45)` |
| `violetBright` → `--violet-bright` | `#EF4444` |
| `accentGlow` → `--accent-glow` | `#94A3B8` |
| `textPrimary` → `--text-primary` | `#F8FAFC` |
| `textSecondary` → `--text-secondary` | `#CBD5E1` |
| `textMuted` → `--text-muted` | `#64748B` |
| `borderSubtle` → `--border-subtle` | `#383849` |
| `borderFocus` → `--border-focus` | `#DC2626` |

## Muestras

`#0B0B0E` · `#1A1A22` · `#DC2626` · `#94A3B8`

## Efecto ambiental recomendado

`rain` (lluvia intensa) o `plasma`. Alternativas: `none` para máxima sobriedad.

## Accesibilidad

- Texto principal y secundario: AA/AAA.
- Blanco sobre `--primary` `#DC2626` ronda 4.8:1: cumple AA en texto normal.
- `textMuted` `#64748B` es bajo para textos pequeños; usarlo solo en metadatos
  secundarios.

## Reutilización

```css
[data-theme='rock-metal'] {
  --bg-main: #0b0b0e;
  --bg-secondary: #121217;
  --surface: #1a1a22;
  --surface-elevated: #242430;
  --surface-hover: #2e2e3d;
  --primary: #dc2626;
  --primary-hover: #b91c1c;
  --primary-glow: rgba(220, 38, 38, 0.45);
  --violet-bright: #ef4444;
  --accent-glow: #94a3b8;
  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #64748b;
  --border-subtle: #383849;
  --border-focus: #dc2626;
  --theme-radius: 0.25rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/rock-metal.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
