# Retro Computer — `retro-computer`

| Campo | Valor |
|---|---|
| ID | `retro-computer` |
| Nombre | Retro Computer |
| Categoría | `retro` — Retro |
| Modo | Oscuro |
| Radio base | `0.2rem` |
| Fuentes | JetBrains Mono en títulos, cuerpo y mono |
| Efectos declarados | `hasScanlines`, `crtVibe`, `hasGlow` |

## Descripción

Monitor CRT de fósforo ámbar de los 70-80: fondo cálido casi negro, tipografía de
terminal y scanlines auténticas. Es el tema más “vintage” del catálogo. Úsalo
con moderación: las scanlines ya aportan mucho carácter.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0C0A04` |
| `bgSecondary` → `--bg-secondary` | `#141006` |
| `surface` → `--surface` | `#1F1A0B` |
| `surfaceElevated` → `--surface-elevated` | `#2C2410` |
| `surfaceHover` → `--surface-hover` | `#3B3016` |
| `primary` → `--primary` | `#F59E0B` |
| `primaryHover` → `--primary-hover` | `#D97706` |
| `primaryGlow` → `--primary-glow` | `rgba(245, 158, 11, 0.45)` |
| `violetBright` → `--violet-bright` | `#FBBF24` |
| `accentGlow` → `--accent-glow` | `#B45309` |
| `textPrimary` → `--text-primary` | `#FEF3C7` |
| `textSecondary` → `--text-secondary` | `#FDE68A` |
| `textMuted` → `--text-muted` | `#92400E` |
| `borderSubtle` → `--border-subtle` | `#433414` |
| `borderFocus` → `--border-focus` | `#F59E0B` |

## Muestras

`#0C0A04` · `#1F1A0B` · `#F59E0B` · `#FBBF24`

## Efecto ambiental recomendado

`digital_waves` o `grid_pulse` para telemetría retro. Alternativas: `none`
(con scanlines ya hay suficiente textura).

## Accesibilidad

- Texto principal y secundario: AA/AAA sobre el fondo cálido.
- **Riesgo:** blanco sobre `--primary` `#F59E0B` ronda 2.2:1; usar texto oscuro
  en CTAs ámbar.
- `textMuted` `#92400E` es muy oscuro para texto: limitarlo a detalles.
- Las scanlines deben quedar por debajo del contenido y nunca animarse si el
  usuario prefiere movimiento reducido.

## Reutilización

```css
[data-theme='retro-computer'] {
  --bg-main: #0c0a04;
  --bg-secondary: #141006;
  --surface: #1f1a0b;
  --surface-elevated: #2c2410;
  --surface-hover: #3b3016;
  --primary: #f59e0b;
  --primary-hover: #d97706;
  --primary-glow: rgba(245, 158, 11, 0.45);
  --violet-bright: #fbbf24;
  --accent-glow: #b45309;
  --text-primary: #fef3c7;
  --text-secondary: #fde68a;
  --text-muted: #92400e;
  --border-subtle: #433414;
  --border-focus: #f59e0b;
  --theme-radius: 0.2rem;
  --font-heading: 'JetBrains Mono', monospace;
  --font-body: 'JetBrains Mono', monospace;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/retro-computer.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
