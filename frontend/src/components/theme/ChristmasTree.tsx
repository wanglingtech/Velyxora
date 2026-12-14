import React from 'react';

const TREE_LIGHTS = [
  { cx: 210, cy: 78, r: 4, color: '#F7DFA5', delay: '0s' },
  { cx: 168, cy: 142, r: 5, color: '#F7768E', delay: '.3s' },
  { cx: 252, cy: 134, r: 4, color: '#7DCFFF', delay: '.6s' },
  { cx: 130, cy: 212, r: 5, color: '#E6C879', delay: '.9s' },
  { cx: 190, cy: 206, r: 4, color: '#F7768E', delay: '.15s' },
  { cx: 260, cy: 222, r: 5, color: '#9ECE6A', delay: '.45s' },
  { cx: 108, cy: 292, r: 4, color: '#7DCFFF', delay: '.75s' },
  { cx: 165, cy: 286, r: 6, color: '#E6C879', delay: '1.05s' },
  { cx: 222, cy: 300, r: 5, color: '#F7768E', delay: '.2s' },
  { cx: 290, cy: 288, r: 4, color: '#BB9AF7', delay: '.5s' },
  { cx: 85, cy: 372, r: 6, color: '#F7768E', delay: '.8s' },
  { cx: 145, cy: 366, r: 4, color: '#E6C879', delay: '1.1s' },
  { cx: 205, cy: 380, r: 5, color: '#7DCFFF', delay: '.1s' },
  { cx: 265, cy: 368, r: 6, color: '#9ECE6A', delay: '.4s' },
  { cx: 325, cy: 380, r: 4, color: '#E6C879', delay: '.7s' },
  { cx: 78, cy: 452, r: 7, color: '#F7768E', delay: '1s' },
  { cx: 150, cy: 446, r: 5, color: '#E6C879', delay: '.25s' },
  { cx: 220, cy: 456, r: 6, color: '#7DCFFF', delay: '.55s' },
  { cx: 290, cy: 444, r: 5, color: '#F7768E', delay: '.85s' },
  { cx: 340, cy: 456, r: 4, color: '#BB9AF7', delay: '1.15s' },
];

export const ChristmasTree: React.FC = () => (
  <svg viewBox="0 0 420 560" className="xm-tree" aria-hidden="true">
    <defs>
      <linearGradient id="xm-tree-base" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2F9E5B" />
        <stop offset="1" stopColor="#0B4A2A" />
      </linearGradient>
      <linearGradient id="xm-tree-light" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#48C37A" stopOpacity=".7" />
        <stop offset="1" stopColor="#147A44" stopOpacity=".15" />
      </linearGradient>
      <radialGradient id="xm-star-glow">
        <stop offset="0" stopColor="#F7DFA5" stopOpacity=".9" />
        <stop offset="1" stopColor="#F7DFA5" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="210" cy="520" rx="188" ry="34" fill="#0B3D24" opacity=".75" />
    <ellipse cx="210" cy="520" rx="150" ry="20" fill="#EAF6FF" opacity=".22" />
    <rect x="194" y="452" width="32" height="72" rx="7" fill="#4A2B16" />
    <path d="M210 52 138 248q72 30 144 0Z" fill="url(#xm-tree-base)" />
    <path d="M210 145 88 372q122 34 244 0Z" fill="url(#xm-tree-base)" />
    <path d="M210 250 48 478q162 40 324 0Z" fill="url(#xm-tree-base)" />
    <path d="M210 52 172 158q38 16 76 0Z" fill="url(#xm-tree-light)" opacity=".8" />
    <path d="M210 145 140 300q70 22 140 0Z" fill="url(#xm-tree-light)" opacity=".55" />
    <path d="M210 250 110 430q100 28 200 0Z" fill="url(#xm-tree-light)" opacity=".4" />
    <path d="M138 248q72 30 144 0" fill="none" stroke="#EAF7FF" strokeWidth="7" strokeLinecap="round" opacity=".5" />
    <path d="M88 372q122 34 244 0" fill="none" stroke="#EAF7FF" strokeWidth="8" strokeLinecap="round" opacity=".36" />
    <path d="M48 478q162 40 324 0" fill="none" stroke="#EAF7FF" strokeWidth="9" strokeLinecap="round" opacity=".24" />
    <path d="M160 180q50 34 100 0M120 300q90 44 180 0M90 420q120 46 240 0" fill="none" stroke="#E6C879" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" opacity=".8" />
    <circle cx="210" cy="38" r="36" fill="url(#xm-star-glow)" className="xm-tree-star-glow" />
    <polygon points="210,14 219,32 239,35 224,49 228,69 210,59 192,69 196,49 181,35 201,32" fill="#F7DFA5" stroke="#E6C879" strokeWidth="2" className="xm-tree-star" />
    {TREE_LIGHTS.map((light) => (
      <circle
        key={`${light.cx}-${light.cy}`}
        cx={light.cx}
        cy={light.cy}
        r={light.r}
        fill={light.color}
        className="xm-tree-light"
        style={{ animationDelay: light.delay }}
      />
    ))}
    <g className="xm-gifts">
      <rect x="120" y="484" width="58" height="42" rx="6" fill="#B4232B" />
      <rect x="144" y="484" width="10" height="42" fill="#E6C879" />
      <rect x="120" y="498" width="58" height="9" fill="#E6C879" />
      <rect x="192" y="496" width="72" height="34" rx="6" fill="#1D4ED8" />
      <rect x="223" y="496" width="11" height="34" fill="#FFF7E8" />
      <rect x="192" y="508" width="72" height="8" fill="#FFF7E8" />
      <rect x="270" y="486" width="50" height="40" rx="6" fill="#166534" />
      <rect x="291" y="486" width="9" height="40" fill="#E6C879" />
      <rect x="270" y="500" width="50" height="8" fill="#E6C879" />
    </g>
  </svg>
);
