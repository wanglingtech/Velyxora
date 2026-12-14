import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  themeService,
  type ThemeId,
  type ThemePreferences,
} from '../services/themeService';
import { christmasMusic } from '../services/christmasMusicService';
import { ThemeContext, type ThemeContextValue } from './themeContextValue';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<ThemePreferences>(() => themeService.applyStoredTheme());

  const updatePreferences = useCallback((changes: Partial<ThemePreferences>) => {
    setPreferences(themeService.updatePreferences(changes));
  }, []);

  const setTheme = useCallback(
    (theme: ThemeId) => updatePreferences({ theme }),
    [updatePreferences],
  );

  useEffect(() => {
    // Carols only belong to the Christmas skin: switching away stops playback
    // instead of leaving music running behind another theme. Playback itself
    // always starts from an explicit click (see ChristmasCarolControl).
    if (preferences.theme !== 'christmas') christmasMusic.stop();
  }, [preferences.theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ preferences, theme: preferences.theme, updatePreferences, setTheme }),
    [preferences, updatePreferences, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
