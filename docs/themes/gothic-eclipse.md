# Gothic Eclipse — `gothic-eclipse`

| Campo | Valor |
|---|---|
| ID | `gothic-eclipse` |
| Nombre | Gothic Eclipse |
| Categoría | `premium` — Premium |
| Modo | Oscuro |
| Radio base | `0.625rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Misterio abisal y elegancia sobria: violeta regio oscuro, plata metálica y
sombras de eclipse total. Un tema dramático pero silencioso, adecuado para
fotografía, arquitectura o marcas de lujo oscuro.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#09090C` |
| `bgSecondary` → `--bg-secondary` | `#111018` |
| `surface` → `--surface` | `#1A1824` |
| `surfaceElevated` → `--surface-elevated` | `#242133` |
| `surfaceHover` → `--surface-hover` | `#2E2B40` |
| `primary` → `--primary` | `#7E22CE` |
| `primaryHover` → `--primary-hover` | `#6B21A8` |
| `primaryGlow` → `--primary-glow` | `rgba(126, 34, 206, 0.4)` |
| `violetBright` → `--violet-bright` | `#9333EA` |
| `accentGlow` → `--accent-glow` | `#CBD5E1` |
| `textPrimary` → `--text-primary` | `#F1F5F9` |
| `textSecondary` → `--text-secondary` | `#A6B2C3` |
| `textMuted` → `--text-muted` | `#687282` |
| `borderSubtle` → `--border-subtle` | `#332D45` |
| `borderFocus` → `--border-focus` | `#7E22CE` |

## Muestras

`#09090C` · `#1A1824` · `#7E22CE` · `#CBD5E1`

## Efecto ambiental recomendado

`fireflies` o `plasma` tenue. Alternativas: `aurora` y `none`.

## Accesibilidad

- Texto principal y secundario: AA.
- Blanco sobre `--primary` `#7E22CE` ronda 7:1: cumple AA/AAA.
- La plata `--accent-glow` funciona para enlaces y detalles sobre fondos oscuros.

## Reutilización

```css
[data-theme='gothic-eclipse'] {
  --bg-main: #09090c;
  --bg-secondary: #111018;
  --surface: #1a1824;
  --surface-elevated: #242133;
  --surface-hover: #2e2b40;
  --primary: #7e22ce;
  --primary-hover: #6b21a8;
  --primary-glow: rgba(126, 34, 206, 0.4);
  --violet-bright: #9333ea;
  --accent-glow: #cbd5e1;
  --text-primary: #f1f5f9;
  --text-secondary: #a6b2c3;
  --text-muted: #687282;
  --border-subtle: #332d45;
  --border-focus: #7e22ce;
  --theme-radius: 0.625rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/gothic-eclipse.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
