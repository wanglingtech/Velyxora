import React from 'react';
import { Music2, VolumeX } from 'lucide-react';
import { useTheme } from '../../theme/themeContextValue';
import { useChristmasCarol } from '../../hooks/useChristmasCarol';

export const ChristmasCarolControl: React.FC = () => {
  const { theme } = useTheme();
  const { playing, toggle } = useChristmasCarol();
  if (theme !== 'christmas') return null;

  return (
    <button
      type="button"
      className="xm-carol"
      onClick={toggle}
      aria-pressed={playing}
      aria-label={playing ? 'Silenciar villancico navideño' : 'Reproducir villancico navideño'}
      title={playing ? 'Silenciar villancico navideño' : 'Reproducir villancico navideño'}
      data-carol={playing ? 'playing' : 'paused'}
    >
      {playing ? <Music2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      <span className="xm-carol-label">{playing ? 'Villancicos' : 'Música navideña'}</span>
    </button>
  );
};
