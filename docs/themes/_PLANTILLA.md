# Nombre del Tema — `id-del-tema`

> Copia este archivo como `id-del-tema.md`, reemplaza los valores y enlázalo en
> [`README.md`](./README.md). Un tema nuevo también requiere cambios en
> `theme.types.ts` y `theme.registry.ts` (ver README, sección 5).

| Campo | Valor |
|---|---|
| ID | `id-del-tema` |
| Nombre | Nombre del Tema |
| Categoría | `tech` — Tecnológicos |
| Modo | Oscuro / Claro |
| Radio base | `0.875rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow`, `hasScanlines`, `glassmorphism`, `terminalVibe`, `crtVibe` o `—` |

## Descripción

Qué personalidad tiene el tema, en qué proyectos encaja y qué impresión debe
causar en los primeros 3 segundos.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#000000` |
| `bgSecondary` → `--bg-secondary` | `#0A0A0A` |
| `surface` → `--surface` | `#141414` |
| `surfaceElevated` → `--surface-elevated` | `#1E1E1E` |
| `surfaceHover` → `--surface-hover` | `#282828` |
| `primary` → `--primary` | `#22D3EE` |
| `primaryHover` → `--primary-hover` | `#06B6D4` |
| `primaryGlow` → `--primary-glow` | `rgba(34, 211, 238, 0.4)` |
| `violetBright` → `--violet-bright` | `#A5F3FC` |
| `accentGlow` → `--accent-glow` | `#E0F2FE` |
| `textPrimary` → `--text-primary` | `#F8FAFC` |
| `textSecondary` → `--text-secondary` | `#CBD5E1` |
| `textMuted` → `--text-muted` | `#94A3B8` |
| `borderSubtle` → `--border-subtle` | `#334155` |
| `borderFocus` → `--border-focus` | `#22D3EE` |

## Muestras

`#000000` · `#141414` · `#22D3EE` · `#A5F3FC`

## Efecto ambiental recomendado

`particles` — por qué encaja. Alternativas: `none`, `stardust`.

## Accesibilidad

- Texto principal sobre `--bg-main`: alto contraste (AA/AAA).
- Texto secundario: AA en tamaños normales.
- Texto terciario: revisar en tamaños < 14 px.
- CTA con `--primary`: indicar si el texto debe ser blanco u oscuro para cumplir AA.
- Decoraciones con `aria-hidden="true"`; ningún glow comunica información.

## Reutilización

```css
[data-theme='id-del-tema'] {
  --bg-main: #000000;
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
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/id-del-tema.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
- Tipos: `frontend/src/themes/theme.types.ts`
