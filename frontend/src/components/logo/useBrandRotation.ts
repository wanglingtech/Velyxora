import { useEffect, useState } from 'react';
import { BRAND_IMAGES } from './brandAssets';
import { useTheme } from '../../theme/themeContextValue';

// Shared crossfade between the two logo 3 variants. Used by the topbar and by
// the footer, boot screen and auth screen so both marks take turns instead of
// being shown side by side.
export const useBrandRotation = () => {
  const { preferences } = useTheme();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!preferences.logoRotation) {
      setIndex(0);
      return;
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const timer = window.setInterval(
      () => setIndex((value) => (value + 1) % BRAND_IMAGES.length),
      preferences.logoIntervalMs,
    );
    return () => window.clearInterval(timer);
  }, [preferences.logoRotation, preferences.logoIntervalMs]);

  return { index, images: BRAND_IMAGES };
};
