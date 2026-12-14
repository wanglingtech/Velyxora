import React from 'react';

const BULB_COLORS = ['#F7768E', '#9ECE6A', '#E6C879', '#7DCFFF', '#BB9AF7', '#F7DFA5'];

// 16 bulbs per the reference spec; CSS shows 8 on mobile.
export const ChristmasGarland: React.FC = () => (
  <div className="xm-garland" aria-hidden="true">
    {Array.from({ length: 16 }, (_, index) => (
      <span
        key={index}
        className="xm-bulb"
        style={
          {
            '--bulb': BULB_COLORS[index % BULB_COLORS.length],
            '--delay': `${(index % 8) * 0.19}s`,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);
