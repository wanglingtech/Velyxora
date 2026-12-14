export const THEME_IDS = ['velyxora', 'christmas', 'tokyo-night', 'cyberpunk-purple'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ThemeCategory = 'default' | 'seasonal' | 'artistic' | 'futuristic';

export interface ThemeColors {
  bgMain: string;
  bgSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceHover: string;
  primary: string;
  primaryHover: string;
  primaryStrong: string;
  primaryGlow: string;
  violetBright: string;
  accentGlow: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderFocus: string;
  success: string;
  successSoft: string;
  successStrong: string;
  danger: string;
  dangerSoft: string;
  dangerStrong: string;
  warning: string;
  warningSoft: string;
  warningStrong: string;
  accentSoft: string;
  accentStrong: string;
  violetSoft: string;
  violetStrong: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  category: ThemeCategory;
  description: string;
  tags: string[];
  colors: ThemeColors;
  swatches: [string, string, string, string];
  fontHeading: string;
  fontBody: string;
  fontMono: string;
  borderRadius: string;
  effects: { hasGlow?: boolean; glassmorphism?: boolean };
}

export interface ThemePreferences {
  theme: ThemeId;
  logoRotation: boolean;
  logoIntervalMs: number;
  decorations: boolean;
  snow: boolean;
  lights: boolean;
  music: boolean;
}

export const LOGO_INTERVALS = [8000, 12000, 20000, 30000] as const;

const FONT_HEADING = "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_BODY = "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

// Palettes taken verbatim from docs/themes/*.md so the Velyxora theme engine
// follows the same 16-token contract as the reference project.
export const THEMES: ThemeDefinition[] = [
  {
    id: 'velyxora',
    name: 'Velyxora Night',
    category: 'default',
    description: 'La identidad original: índigo eléctrico, superficies profundas y acentos cian.',
    tags: ['indigo', 'original', 'oscuro'],
    colors: {
      bgMain: '#08090D',
      bgSecondary: '#0A0C11',
      surface: '#101218',
      surfaceElevated: '#161922',
      surfaceHover: '#1E2230',
      primary: '#7C6CFF',
      primaryHover: '#9185FF',
      primaryStrong: '#6366F1',
      primaryGlow: 'rgba(124, 108, 255, 0.35)',
      violetBright: '#A5A0FF',
      accentGlow: '#38BDF8',
      textPrimary: '#F5F7FA',
      textSecondary: '#CBD5E1',
      textMuted: '#9299AD',
      borderSubtle: 'rgba(255, 255, 255, 0.10)',
      borderFocus: '#7C6CFF',
      success: '#4ADEA5',
      successSoft: '#86EFAC',
      successStrong: '#16A34A',
      danger: '#FB7185',
      dangerSoft: '#FDA4AF',
      dangerStrong: '#E11D48',
      warning: '#FBBF24',
      warningSoft: '#FDE68A',
      warningStrong: '#D97706',
      accentSoft: '#BAE6FD',
      accentStrong: '#0284C7',
      violetSoft: '#C4B5FD',
      violetStrong: '#8B5CF6',
    },
    swatches: ['#08090D', '#101218', '#7C6CFF', '#38BDF8'],
    fontHeading: FONT_HEADING,
    fontBody: FONT_BODY,
    fontMono: FONT_MONO,
    borderRadius: '1rem',
    effects: { hasGlow: true },
  },
  {
    id: 'christmas',
    name: 'Christmas Magic',
    category: 'seasonal',
    description: 'Nochebuena en el pinar: verdes profundos, rojo terciopelo y oro cálido.',
    tags: ['navidad', 'invierno', 'festivo', 'villancicos'],
    colors: {
      bgMain: '#04120C',
      bgSecondary: '#061A10',
      surface: '#0B2518',
      surfaceElevated: '#113021',
      surfaceHover: '#174230',
      primary: '#B4232B',
      primaryHover: '#8E1A21',
      primaryStrong: '#B4232B',
      primaryGlow: 'rgba(220, 38, 38, 0.4)',
      violetBright: '#E6C879',
      accentGlow: '#F7DFA5',
      textPrimary: '#FFF7E8',
      textSecondary: '#CBC3AE',
      textMuted: '#9A937E',
      borderSubtle: '#254734',
      borderFocus: '#E6C879',
      success: '#4ADE80',
      successSoft: '#86EFAC',
      successStrong: '#15803D',
      danger: '#FB7185',
      dangerSoft: '#FDA4AF',
      dangerStrong: '#BE123C',
      warning: '#E6C879',
      warningSoft: '#F7DFA5',
      warningStrong: '#B8860B',
      accentSoft: '#F7DFA5',
      accentStrong: '#E6C879',
      violetSoft: '#F7DFA5',
      violetStrong: '#E6C879',
    },
    swatches: ['#04120C', '#0B2518', '#B4232B', '#E6C879'],
    fontHeading: FONT_HEADING,
    fontBody: FONT_BODY,
    fontMono: FONT_MONO,
    borderRadius: '1rem',
    effects: { hasGlow: true },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    category: 'artistic',
    description: 'Metrópolis nocturna: azul índigo profundo, lavanda suave y rosa neón.',
    tags: ['tokyo', 'azul', 'noche', 'violeta', 'rosa'],
    colors: {
      bgMain: '#1A1B26',
      bgSecondary: '#16161E',
      surface: '#24283B',
      surfaceElevated: '#2F3549',
      surfaceHover: '#383E58',
      primary: '#7AA2F7',
      primaryHover: '#5E8BEA',
      primaryStrong: '#3D6ED8',
      primaryGlow: 'rgba(122, 162, 247, 0.35)',
      violetBright: '#F7768E',
      accentGlow: '#BB9AF7',
      textPrimary: '#C0CAF5',
      textSecondary: '#9AA5CE',
      textMuted: '#68729A',
      borderSubtle: '#292E42',
      borderFocus: '#7AA2F7',
      success: '#9ECE6A',
      successSoft: '#B9F27C',
      successStrong: '#5F9E3F',
      danger: '#F7768E',
      dangerSoft: '#FBB4C1',
      dangerStrong: '#C93555',
      warning: '#E0AF68',
      warningSoft: '#F2D49B',
      warningStrong: '#A96F2F',
      accentSoft: '#7DCFFF',
      accentStrong: '#3A85B3',
      violetSoft: '#C3A6FF',
      violetStrong: '#8A63C9',
    },
    swatches: ['#1A1B26', '#24283B', '#7AA2F7', '#F7768E'],
    fontHeading: FONT_HEADING,
    fontBody: FONT_BODY,
    fontMono: FONT_MONO,
    borderRadius: '0.875rem',
    effects: {},
  },
  {
    id: 'cyberpunk-purple',
    name: 'Cyberpunk Purple',
    category: 'futuristic',
    description: 'Violetas profundos, superficies elevadas tipo panel y acentos neón.',
    tags: ['cyberpunk', 'morado', 'neón', 'futurista'],
    colors: {
      bgMain: '#080611',
      bgSecondary: '#100B1D',
      surface: '#19122B',
      surfaceElevated: '#211735',
      surfaceHover: '#2A1F42',
      primary: '#7C3AED',
      primaryHover: '#6D28D9',
      primaryStrong: '#7C3AED',
      primaryGlow: 'rgba(124, 58, 237, 0.4)',
      violetBright: '#A855F7',
      accentGlow: '#C084FC',
      textPrimary: '#F5F3FF',
      textSecondary: '#B8AFCB',
      textMuted: '#7A6E94',
      borderSubtle: '#35264F',
      borderFocus: '#A855F7',
      success: '#4ADE80',
      successSoft: '#86EFAC',
      successStrong: '#16A34A',
      danger: '#FB7185',
      dangerSoft: '#FDA4AF',
      dangerStrong: '#E11D48',
      warning: '#FACC15',
      warningSoft: '#FEF08A',
      warningStrong: '#CA8A04',
      accentSoft: '#DDD6FE',
      accentStrong: '#8B5CF6',
      violetSoft: '#DDD6FE',
      violetStrong: '#9333EA',
    },
    swatches: ['#080611', '#19122B', '#7C3AED', '#C084FC'],
    fontHeading: FONT_HEADING,
    fontBody: FONT_BODY,
    fontMono: FONT_MONO,
    borderRadius: '0.875rem',
    effects: { hasGlow: true },
  },
];

const STORAGE_KEY = 'velyxora_theme_v1';
const THEME_CHANGE_EVENT = 'velyxora:theme-change';

const isThemeId = (value: unknown): value is ThemeId => THEME_IDS.includes(value as ThemeId);

// Migrate the id used by the first iteration of the theme manager.
const normalizeThemeId = (value: unknown): ThemeId | null => {
  if (value === 'cyberpunk') return 'cyberpunk-purple';
  return isThemeId(value) ? value : null;
};

// First-time visitors land on the seasonal skin during December; any explicit
// choice made by the admin is persisted and always wins after that.
const seasonalDefault = (): ThemeId => (new Date().getMonth() === 11 ? 'christmas' : 'velyxora');

const defaults = (): ThemePreferences => ({
  theme: seasonalDefault(),
  logoRotation: true,
  logoIntervalMs: 12000,
  decorations: true,
  snow: true,
  lights: true,
  music: false,
});

const sanitize = (value: unknown): ThemePreferences => {
  const base = defaults();
  if (!value || typeof value !== 'object') return base;
  const candidate = value as Partial<ThemePreferences>;
  return {
    theme: normalizeThemeId(candidate.theme) ?? base.theme,
    logoRotation: typeof candidate.logoRotation === 'boolean' ? candidate.logoRotation : base.logoRotation,
    logoIntervalMs: LOGO_INTERVALS.includes(candidate.logoIntervalMs as (typeof LOGO_INTERVALS)[number])
      ? candidate.logoIntervalMs!
      : base.logoIntervalMs,
    decorations: typeof candidate.decorations === 'boolean' ? candidate.decorations : base.decorations,
    snow: typeof candidate.snow === 'boolean' ? candidate.snow : base.snow,
    lights: typeof candidate.lights === 'boolean' ? candidate.lights : base.lights,
    music: typeof candidate.music === 'boolean' ? candidate.music : base.music,
  };
};

const cssToken = (name: string) => `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

const apply = (preferences: ThemePreferences) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const definition = getThemeDefinition(preferences.theme);
  const colors = definition.colors as unknown as Record<string, string>;

  Object.entries(colors).forEach(([token, value]) => {
    root.style.setProperty(cssToken(token), value);
  });
  root.style.setProperty('--theme-radius', definition.borderRadius);
  root.style.setProperty('--font-heading', definition.fontHeading);
  root.style.setProperty('--font-body', definition.fontBody);
  root.style.setProperty('--font-mono-theme', definition.fontMono);
  root.dataset.theme = definition.id;
  root.dataset.category = definition.category;
  root.style.colorScheme = 'dark';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', definition.colors.bgMain);
};

export const themeService = {
  getPreferences(): ThemePreferences {
    let stored: unknown = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch {
      stored = null;
    }
    const preferences = sanitize(stored);
    apply(preferences);
    return preferences;
  },

  updatePreferences(changes: Partial<ThemePreferences>): ThemePreferences {
    const next = sanitize({ ...this.getPreferences(), ...changes });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: keep the in-memory session theme */
    }
    apply(next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<ThemePreferences>(THEME_CHANGE_EVENT, { detail: next }));
    }
    return next;
  },

  applyStoredTheme(): ThemePreferences {
    const preferences = this.getPreferences();
    apply(preferences);
    return preferences;
  },

  subscribe(listener: (preferences: ThemePreferences) => void): () => void {
    const handler = (event: Event) => {
      listener((event as CustomEvent<ThemePreferences>).detail);
    };
    window.addEventListener(THEME_CHANGE_EVENT, handler);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, handler);
  },
};

export const getThemeDefinition = (id: ThemeId): ThemeDefinition =>
  THEMES.find((theme) => theme.id === id) ?? THEMES[0];
