import React from 'react';

// The garland is a standalone SVG so its LED sequence, glass highlights and
// reduced-motion rules stay isolated from the application CSS.
export const ChristmasGarland: React.FC = () => (
  <img
    className="xm-garland"
    src="/svg/themes/christmas/lights.svg?v=4"
    width={1200}
    height={125}
    alt=""
    aria-hidden="true"
    draggable={false}
    decoding="sync"
    fetchPriority="high"
  />
);
