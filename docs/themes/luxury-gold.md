# Luxury Gold — `luxury-gold`

| Campo | Valor |
|---|---|
| ID | `luxury-gold` |
| Nombre | Luxury Gold |
| Categoría | `premium` — Premium |
| Modo | Oscuro |
| Radio base | `0.75rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Negro obsidiana y dorado imperial. Minimalismo caro: pocos elementos, mucho aire
y acentos champagne. Perfecto para consultoría, finanzas, arquitectura o
cualquier marca que venda exclusividad.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0A0907` |
| `bgSecondary` → `--bg-secondary` | `#13110D` |
| `surface` → `--surface` | `#1D1A14` |
| `surfaceElevated` → `--surface-elevated` | `#28241C` |
| `surfaceHover` → `--surface-hover` | `#332E24` |
| `primary` → `--primary` | `#EAB308` |
| `primaryHover` → `--primary-hover` | `#CA8A04` |
| `primaryGlow` → `--primary-glow` | `rgba(234, 179, 8, 0.35)` |
| `violetBright` → `--violet-bright` | `#FACC15` |
| `accentGlow` → `--accent-glow` | `#FDE047` |
| `textPrimary` → `--text-primary` | `#FEFCE8` |
| `textSecondary` → `--text-secondary` | `#E4D8B4` |
| `textMuted` → `--text-muted` | `#9B8756` |
| `borderSubtle` → `--border-subtle` | `#3C3320` |
| `borderFocus` → `--border-focus` | `#EAB308` |

## Muestras

`#0A0907` · `#1D1A14` · `#EAB308` · `#FACC15`

## Efecto ambiental recomendado

`particles` doradas muy tenues o `stardust`. Alternativas: `none` (el lujo
funciona mejor sobrio).

## Accesibilidad

- Texto claro sobre negro: AA/AAA.
- **Riesgo:** blanco sobre `--primary` `#EAB308` ronda 1.9:1; es imprescindible
  usar texto oscuro (`--bg-main`) en botones dorados.
- `textMuted` `#9B8756` es bajo para textos pequeños; reservarlo a metadatos.

## Reutilización

```css
[data-theme='luxury-gold'] {
  --bg-main: #0a0907;
  --bg-secondary: #13110d;
  --surface: #1d1a14;
  --surface-elevated: #28241c;
  --surface-hover: #332e24;
  --primary: #eab308;
  --primary-hover: #ca8a04;
  --primary-glow: rgba(234, 179, 8, 0.35);
  --violet-bright: #facc15;
  --accent-glow: #fde047;
  --text-primary: #fefce8;
  --text-secondary: #e4d8b4;
  --text-muted: #9b8756;
  --border-subtle: #3c3320;
  --border-focus: #eab308;
  --theme-radius: 0.75rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/luxury-gold.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
