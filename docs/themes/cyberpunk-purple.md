# Cyberpunk Purple — `cyberpunk-purple`

| Campo | Valor |
|---|---|
| ID | `cyberpunk-purple` |
| Nombre | Cyberpunk Purple |
| Categoría | `futuristic` — Futuristas |
| Modo | Oscuro |
| Radio base | `0.875rem` |
| Fuentes | Outfit (títulos) · Inter (cuerpo) · JetBrains Mono (mono) |
| Efectos declarados | `hasGlow` |

## Descripción

Tema base del portafolio y valor de fábrica del sistema. Violetas profundos,
superficies elevadas tipo panel y acentos neón. Es la referencia contra la que se
calibran los demás temas: máximo contraste y sensación de “producto tech”.

## Paleta

| Token | Valor |
|---|---|
| `bgMain` → `--bg-main` | `#080611` |
| `bgSecondary` → `--bg-secondary` | `#100B1D` |
| `surface` → `--surface` | `#19122B` |
| `surfaceElevated` → `--surface-elevated` | `#211735` |
| `surfaceHover` → `--surface-hover` | `#2A1F42` |
| `primary` → `--primary` | `#7C3AED` |
| `primaryHover` → `--primary-hover` | `#6D28D9` |
| `primaryGlow` → `--primary-glow` | `rgba(124, 58, 237, 0.4)` |
| `violetBright` → `--violet-bright` | `#A855F7` |
| `accentGlow` → `--accent-glow` | `#C084FC` |
| `textPrimary` → `--text-primary` | `#F5F3FF` |
| `textSecondary` → `--text-secondary` | `#B8AFCB` |
| `textMuted` → `--text-muted` | `#7A6E94` |
| `borderSubtle` → `--border-subtle` | `#35264F` |
| `borderFocus` → `--border-focus` | `#A855F7` |

## Muestras

`#080611` · `#19122B` · `#7C3AED` · `#C084FC`

## Efecto ambiental recomendado

`particles` para el look por defecto. Alternativas: `matrix`,
`constellations` y `rain` refuerzan la lectura cyberpunk.

## Accesibilidad

- Texto principal y secundario cumplen AA sobre `--bg-main` y `--surface`.
- Blanco sobre `--primary` `#7C3AED` ronda 5.7:1: cumple AA en texto normal.
- El glow es decorativo; nunca sustituye un borde o texto de estado.

## Reutilización

```css
[data-theme='cyberpunk-purple'] {
  --bg-main: #080611;
  --bg-secondary: #100b1d;
  --surface: #19122b;
  --surface-elevated: #211735;
  --surface-hover: #2a1f42;
  --primary: #7c3aed;
  --primary-hover: #6d28d9;
  --primary-glow: rgba(124, 58, 237, 0.4);
  --violet-bright: #a855f7;
  --accent-glow: #c084fc;
  --text-primary: #f5f3ff;
  --text-secondary: #b8afcb;
  --text-muted: #7a6e94;
  --border-subtle: #35264f;
  --border-focus: #a855f7;
  --theme-radius: 0.875rem;
  --font-heading: 'Outfit', sans-serif;
  --font-body: 'Inter', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}
```

## Archivos

- Definición: `frontend/src/themes/themes/cyberpunk-purple.ts`
- Registro: `frontend/src/themes/theme.registry.ts`
