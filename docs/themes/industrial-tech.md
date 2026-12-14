# Industrial Tech — `industrial-tech`

| Campo | Valor |
|---|---|
| ID | `industrial-tech` |
| Nombre | Industrial Tech |
| Categoría | `tech` — Tecnológicos |
| Modo | Oscuro |
| Radio base | `0.35rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | — |

## Descripción

Paneles de maquinaria y telemetría: grafito mate, naranja de seguridad y ámbar
técnico. Transmite control, precisión y entorno industrial. Buen encaje para
automatización, IoT, mantenimiento y operaciones.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#0F1115` |
| `bgSecondary` → `--bg-secondary` | `#16191F` |
| `surface` → `--surface` | `#20242D` |
| `surfaceElevated` → `--surface-elevated` | `#2A303B` |
| `surfaceHover` → `--surface-hover` | `#353D4B` |
| `primary` → `--primary` | `#F97316` |
| `primaryHover` → `--primary-hover` | `#EA580C` |
| `primaryGlow` → `--primary-glow` | `rgba(249, 115, 22, 0.4)` |
| `violetBright` → `--violet-bright` | `#F59E0B` |
| `accentGlow` → `--accent-glow` | `#FBBF24` |
| `textPrimary` → `--text-primary` | `#F4F4F5` |
| `textSecondary` → `--text-secondary` | `#D4D4D8` |
| `textMuted` → `--text-muted` | `#71717A` |
| `borderSubtle` → `--border-subtle` | `#373E4D` |
| `borderFocus` → `--border-focus` | `#F97316` |

## Muestras

`#0F1115` · `#20242D` · `#F97316` · `#F59E0B`

## Efecto ambiental recomendado

`grid_pulse` o `digital_waves` para reforzar telemetría. Alternativas:
`none` y `particles` cuando la interfaz ya es densa.

## Accesibilidad

- Texto principal y secundario: AA sobre superficies oscuras.
- **Riesgo:** blanco sobre `--primary` `#F97316` ronda 2.8:1; usar texto oscuro
  en botones naranjas.
- Los indicadores de estado no deben depender solo del naranja (añadir icono/texto).

## Reutilización

```css
[data-theme='industrial-tech'] {
  --bg-main: #0f1115;
  --bg-secondary: #16191f;
  --surface: #20242d;
  --surface-elevated: #2a303b;
  --surface-hover: #353d4b;
  --primary: #f97316;
  --primary-hover: #ea580c;
  --primary-glow: rgba(249, 115, 22, 0.4);
  --violet-bright: #f59e0b;
  --accent-glow: #fbbf24;
  --text-primary: #f4f4f5;
  --text-secondary: #d4d4d8;
  --text-muted: #71717a;
  --border-subtle: #373e4d;
  --border-focus: #f97316;
  --theme-radius: 0.35rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/industrial-tech.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
