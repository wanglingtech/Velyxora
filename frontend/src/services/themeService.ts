import { THEMES, THEME_IDS } from './themeCatalog';
import type { ThemeCategory, ThemeColors, ThemeDefinition, ThemeId } from './themeCatalog';

export { THEMES, THEME_IDS };
export type { ThemeCategory, ThemeColors, ThemeDefinition, ThemeId };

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
