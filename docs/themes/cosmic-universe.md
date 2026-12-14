# Cosmic Universe — `cosmic-universe`

| Campo | Valor |
|---|---|
| ID | `cosmic-universe` |
| Nombre | Cosmic Universe |
| Categoría | `futuristic` — Futuristas |
| Modo | Oscuro |
| Radio base | `0.875rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Inmensidad estelar: violeta cósmico, azul estelar y rosa nebulosa. Las
superficies simulan nebulosas profundas. Encaja en proyectos de datos,
investigación o cualquier historia que necesite escala épica.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#040412` |
| `bgSecondary` → `--bg-secondary` | `#080824` |
| `surface` → `--surface` | `#10103B` |
| `surfaceElevated` → `--surface-elevated` | `#181854` |
| `surfaceHover` → `--surface-hover` | `#22226E` |
| `primary` → `--primary` | `#8B5CF6` |
| `primaryHover` → `--primary-hover` | `#7C3AED` |
| `primaryGlow` → `--primary-glow` | `rgba(139, 92, 246, 0.45)` |
| `violetBright` → `--violet-bright` | `#38BDF8` |
| `accentGlow` → `--accent-glow` | `#EC4899` |
| `textPrimary` → `--text-primary` | `#F5F3FF` |
| `textSecondary` → `--text-secondary` | `#C4B5FD` |
| `textMuted` → `--text-muted` | `#7C73B8` |
| `borderSubtle` → `--border-subtle` | `#262663` |
| `borderFocus` → `--border-focus` | `#8B5CF6` |

## Muestras

`#040412` · `#10103B` · `#8B5CF6` · `#38BDF8`

## Efecto ambiental recomendado

`stardust` o `warp`. Alternativas: `plasma`, `constellations` y `aurora`.

## Accesibilidad

- Texto principal y secundario: AA/AAA sobre fondos espaciales.
- **Riesgo:** blanco sobre `--primary` `#8B5CF6` ronda 4.2:1; en texto normal
  conviene texto oscuro o tamaño grande.
- El violeta de `textMuted` sobre `bgMain` es bajo para textos pequeños: usar
  `text-secondary` cuando la información sea importante.

## Reutilización

```css
[data-theme='cosmic-universe'] {
  --bg-main: #040412;
  --bg-secondary: #080824;
  --surface: #10103b;
  --surface-elevated: #181854;
  --surface-hover: #22226e;
  --primary: #8b5cf6;
  --primary-hover: #7c3aed;
  --primary-glow: rgba(139, 92, 246, 0.45);
  --violet-bright: #38bdf8;
  --accent-glow: #ec4899;
  --text-primary: #f5f3ff;
  --text-secondary: #c4b5fd;
  --text-muted: #7c73b8;
  --border-subtle: #262663;
  --border-focus: #8b5cf6;
  --theme-radius: 0.875rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/cosmic-universe.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
