import { useCallback, useEffect, useState } from 'react';
import { christmasMusic } from '../services/christmasMusicService';
import { useTheme } from '../theme/themeContextValue';

export const useChristmasCarol = () => {
  const { preferences, updatePreferences } = useTheme();
  const [playing, setPlaying] = useState(() => christmasMusic.isPlaying());

  useEffect(() => christmasMusic.subscribe(() => setPlaying(christmasMusic.isPlaying())), []);

  const toggle = useCallback(() => {
    christmasMusic.toggle();
    updatePreferences({ music: christmasMusic.isPlaying() });
  }, [updatePreferences]);

  return { enabled: preferences.music, playing, toggle };
};
