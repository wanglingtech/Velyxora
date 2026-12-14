import { createContext, useContext } from 'react';
import type { ThemeId, ThemePreferences } from '../services/themeService';

export interface ThemeContextValue {
  preferences: ThemePreferences;
  theme: ThemeId;
  updatePreferences: (changes: Partial<ThemePreferences>) => void;
  setTheme: (theme: ThemeId) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export const useTheme = (): ThemeContextValue => {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme debe usarse dentro de ThemeProvider.');
  return value;
};
