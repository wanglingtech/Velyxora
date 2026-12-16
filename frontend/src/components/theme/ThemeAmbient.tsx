import React from 'react';
import { useTheme } from '../../theme/themeContextValue';

// Ambient artwork per skin. Christmas is excluded because it mounts its own
// bespoke scene (aura, snowfall, tree, fireplace and sleigh).
export const ThemeAmbient: React.FC = () => {
  const { theme } = useTheme();
  if (theme === 'christmas') return null;
  return (
    <img
      key={theme}
      className="theme-ambient"
      src={`/svg/themes/${theme}/ambient.svg`}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
    />
  );
};
