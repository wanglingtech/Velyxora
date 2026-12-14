# Neural AI — `neural-ai`

| Campo | Valor |
|---|---|
| ID | `neural-ai` |
| Nombre | Neural AI |
| Categoría | `futuristic` — Futuristas |
| Modo | Oscuro |
| Radio base | `0.875rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Sinapsis y modelos de IA: cian eléctrico sobre azul profundo, turquesa cuántico
y superficies que parecen nodos neuronales. Ideal para proyectos de machine
learning, visión por computadora y datos.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#030712` |
| `bgSecondary` → `--bg-secondary` | `#061324` |
| `surface` → `--surface` | `#0B223D` |
| `surfaceElevated` → `--surface-elevated` | `#113156` |
| `surfaceHover` → `--surface-hover` | `#173E6D` |
| `primary` → `--primary` | `#06B6D4` |
| `primaryHover` → `--primary-hover` | `#0891B2` |
| `primaryGlow` → `--primary-glow` | `rgba(6, 182, 212, 0.4)` |
| `violetBright` → `--violet-bright` | `#14B8A6` |
| `accentGlow` → `--accent-glow` | `#67E8F9` |
| `textPrimary` → `--text-primary` | `#F0FDFA` |
| `textSecondary` → `--text-secondary` | `#A5F3FC` |
| `textMuted` → `--text-muted` | `#5EEAD4` |
| `borderSubtle` → `--border-subtle` | `#155E75` |
| `borderFocus` → `--border-focus` | `#06B6D4` |

## Muestras

`#030712` · `#0B223D` · `#06B6D4` · `#14B8A6`

## Efecto ambiental recomendado

`constellations` (nodos y conexiones) es el más coherente. Alternativas:
`warp`, `plasma` y `stardust`.

## Accesibilidad

- Texto claro sobre azules profundos: AA/AAA.
- **Riesgo:** blanco sobre `--primary` `#06B6D4` queda cerca de 2.4:1; usar
  texto oscuro en CTAs cian.
- El turquesa de `textMuted` es muy brillante: no usarlo como “texto deshabilitado”
  sin reducir opacidad o contraste intencional.

## Reutilización

```css
[data-theme='neural-ai'] {
  --bg-main: #030712;
  --bg-secondary: #061324;
  --surface: #0b223d;
  --surface-elevated: #113156;
  --surface-hover: #173e6d;
  --primary: #06b6d4;
  --primary-hover: #0891b2;
  --primary-glow: rgba(6, 182, 212, 0.4);
  --violet-bright: #14b8a6;
  --accent-glow: #67e8f9;
  --text-primary: #f0fdfa;
  --text-secondary: #a5f3fc;
  --text-muted: #5eead4;
  --border-subtle: #155e75;
  --border-focus: #06b6d4;
  --theme-radius: 0.875rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/neural-ai.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
