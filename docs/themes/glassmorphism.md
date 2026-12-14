# Glassmorphism — `glassmorphism`

| Campo | Valor |
|---|---|
| ID | `glassmorphism` |
| Nombre | Glassmorphism |
| Categoría | `premium` — Premium |
| Modo | Oscuro |
| Radio base | `1rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `glassmorphism` |

## Descripción

Cristal esmerilado sobre azul noche: superficies translúcidas, cian helado y
destellos prismáticos. Es el único tema con tokens `rgba` en las superficies,
lo que permite que el fondo respire a través de las tarjetas.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#080D1A` |
| `bgSecondary` → `--bg-secondary` | `#0E172E` |
| `surface` → `--surface` | `rgba(20, 32, 58, 0.7)` |
| `surfaceElevated` → `--surface-elevated` | `rgba(32, 50, 90, 0.75)` |
| `surfaceHover` → `--surface-hover` | `rgba(42, 65, 115, 0.8)` |
| `primary` → `--primary` | `#38BDF8` |
| `primaryHover` → `--primary-hover` | `#0EA5E9` |
| `primaryGlow` → `--primary-glow` | `rgba(56, 189, 248, 0.4)` |
| `violetBright` → `--violet-bright` | `#818CF8` |
| `accentGlow` → `--accent-glow` | `#67E8F9` |
| `textPrimary` → `--text-primary` | `#F8FAFC` |
| `textSecondary` → `--text-secondary` | `#CBD5E1` |
| `textMuted` → `--text-muted` | `#94A3B8` |
| `borderSubtle` → `--border-subtle` | `rgba(148, 163, 184, 0.25)` |
| `borderFocus` → `--border-focus` | `#38BDF8` |

## Muestras

`#080D1A` · `#14203A` · `#38BDF8` · `#818CF8`

## Efecto ambiental recomendado

`bubbles` o `aurora` (aprovechan el fondo translúcido). Alternativas:
`none` para no saturar el cristal.

## Accesibilidad

- Texto sobre superficies translúcidas: el contraste depende del fondo; verificar
  con `backdrop-filter` activo.
- **Riesgo:** blanco sobre `--primary` `#38BDF8` ronda 2.2:1; usar texto oscuro
  en CTAs.
- En dispositivos sin `backdrop-filter` el cristal pierde profundidad: el tema
  debe seguir siendo legible sin él (superficies tienen alpha alto).

## Reutilización

```css
[data-theme='glassmorphism'] {
  --bg-main: #080d1a;
  --bg-secondary: #0e172e;
  --surface: rgba(20, 32, 58, 0.7);
  --surface-elevated: rgba(32, 50, 90, 0.75);
  --surface-hover: rgba(42, 65, 115, 0.8);
  --primary: #38bdf8;
  --primary-hover: #0ea5e9;
  --primary-glow: rgba(56, 189, 248, 0.4);
  --violet-bright: #818cf8;
  --accent-glow: #67e8f9;
  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --border-subtle: rgba(148, 163, 184, 0.25);
  --border-focus: #38bdf8;
  --theme-radius: 1rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/glassmorphism.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
