import React, { useRef } from 'react';
import { useTheme } from '../../theme/themeContextValue';
import { ChristmasTree } from './ChristmasTree';
import { SantaSleighFlyby } from './SantaSleighFlyby';
import { useChristmasVisibilitySync, useScenePaused } from './christmasMotion';

// Background layer: aura behind the workspace.
export const ChristmasScene: React.FC = () => {
  const { theme, preferences } = useTheme();
  const active = theme === 'christmas' && Boolean(preferences.decorations);
  useChristmasVisibilitySync(active);
  if (!active) return null;
  return <div className="xm-aura" aria-hidden="true" />;
};

// Foreground decoration layer: the tree stays visible above cards/footer while
// remaining below the header, dialogs and the floating carol control.
export const ChristmasTreeLayer: React.FC = () => {
  const { theme, preferences } = useTheme();
  const layerRef = useRef<HTMLDivElement>(null);
  const paused = useScenePaused(layerRef);
  const active = theme === 'christmas' && Boolean(preferences.decorations);
  if (!active) return null;
  return (
    <div ref={layerRef} className={`xm-tree-layer${paused ? ' xm-paused' : ''}`} aria-hidden="true">
      <ChristmasTree />
      <div className="xm-fireplace-wrap">
        <span className="xm-fire-glow" aria-hidden="true" />
        <img className="xm-fireplace" src="/svg/themes/christmas/fireplace.svg?v=4" alt="" width={900} height={760} draggable={false} decoding="async" />
      </div>
    </div>
  );
};

export const ChristmasSantaFlyby: React.FC = () => {
  const { theme, preferences } = useTheme();
  const layerRef = useRef<HTMLDivElement>(null);
  const paused = useScenePaused(layerRef);
  const active = theme === 'christmas' && Boolean(preferences.decorations);
  if (!active) return null;
  return (
    <div ref={layerRef} className={`xm-santa-layer${paused ? ' xm-paused' : ''}`} aria-hidden="true">
      <SantaSleighFlyby />
    </div>
  );
};
