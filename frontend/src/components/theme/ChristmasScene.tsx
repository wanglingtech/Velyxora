import React from 'react';
import { useTheme } from '../../theme/themeContextValue';
import { ChristmasTree } from './ChristmasTree';
import { SantaSleighFlyby } from './SantaSleighFlyby';

// Background layer: aura behind the workspace.
export const ChristmasScene: React.FC = () => {
  const { theme, preferences } = useTheme();
  if (theme !== 'christmas' || !preferences.decorations) return null;
  return <div className="xm-aura" aria-hidden="true" />;
};

// Foreground decoration layer: the tree stays visible above cards/footer while
// remaining below the header, dialogs and the floating carol control.
export const ChristmasTreeLayer: React.FC = () => {
  const { theme, preferences } = useTheme();
  if (theme !== 'christmas' || !preferences.decorations) return null;
  return (
    <div className="xm-tree-layer" aria-hidden="true">
      <ChristmasTree />
      <img className="xm-fireplace" src="/svg/themes/christmas/fireplace.svg" alt="" width={900} height={760} draggable={false}/>
    </div>
  );
};

export const ChristmasSantaFlyby: React.FC = () => {
  const { theme, preferences } = useTheme();
  if (theme !== 'christmas' || !preferences.decorations) return null;
  return (
    <div className="xm-santa-layer" aria-hidden="true">
      <SantaSleighFlyby />
    </div>
  );
};
