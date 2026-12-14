import React from 'react';

const Reindeer: React.FC<{ transform?: string; opacity?: number }> = ({
  transform,
  opacity = 1,
}) => (
  <g transform={transform} opacity={opacity} fill="#8A5A3B" stroke="#5C3620" strokeWidth="1.4">
    <ellipse cx="340" cy="108" rx="48" ry="22" />
    <path d="M372 104 390 72 404 78 388 110Z" />
    <ellipse cx="402" cy="70" rx="15" ry="11" />
    <circle cx="415" cy="73" r="4.5" fill="#5C3620" stroke="none" />
    <path
      d="M398 60C392 48 394 42 400 36M404 58C410 46 416 42 422 40M405 54C413 50 419 50 425 52"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M310 124 296 158M330 126 320 160M360 126 370 158M380 120 394 150"
      fill="none"
      strokeWidth="5"
      strokeLinecap="round"
    />
    <path d="M298 100 280 90" fill="none" strokeWidth="4" strokeLinecap="round" />
    <path d="M376 104 400 100" fill="none" strokeWidth="2" strokeDasharray="4 3" />
  </g>
);

// The sleigh travels left → right, so the reindeer sit on the RIGHT (ahead)
// and pull the sleigh. Santa is seated inside the sleigh on the left.
export const SantaSleighFlyby: React.FC = () => (
  <svg
    viewBox="0 0 520 190"
    className="xm-santa"
    role="presentation"
    aria-hidden="true"
    data-lead="reindeer"
  >
    <g className="xm-santa-bob">
      {/* Star trail behind the sleigh */}
      <g fill="#F7DFA5" opacity=".75">
        <circle cx="8" cy="78" r="2" />
        <circle cx="24" cy="56" r="1.5" />
        <circle cx="18" cy="102" r="1.2" />
        <path d="M0 92H48" stroke="#F7DFA5" strokeWidth="1.5" strokeDasharray="3 6" opacity=".6" />
      </g>

      {/* Harness runs from Santa's hand to the reindeer ahead */}
      <path d="M204 112 300 100M208 120 316 118" stroke="#E6C879" strokeWidth="2" strokeDasharray="5 4" fill="none" />

      <Reindeer transform="translate(52 -26) scale(.82)" opacity={0.78} />
      <Reindeer />

      {/* Gift sack behind Santa */}
      <path d="M52 118C40 98 54 76 78 78 100 80 108 100 96 120Z" fill="#5C3620" stroke="#3F2314" strokeWidth="1.5" />
      <path d="M60 92C76 98 90 96 100 88" stroke="#E6C879" strokeWidth="2.5" fill="none" />
      <circle cx="80" cy="80" r="3" fill="#E6C879" />

      {/* Sleigh runner and body face right */}
      <path d="M42 160C22 160 18 142 36 136H202C220 136 224 120 208 114" fill="none" stroke="#E6C879" strokeWidth="6" strokeLinecap="round" />
      <path d="M48 136C56 100 88 84 128 88L184 96C202 100 210 112 206 128L194 140H60C50 140 46 138 48 136Z" fill="#B4232B" stroke="#8E1A21" strokeWidth="2" />
      <path d="M54 136C50 112 60 94 82 90L96 118 80 136Z" fill="#8E1A21" />
      <path d="M58 128C72 108 96 100 126 102L180 110" fill="none" stroke="#E6C879" strokeWidth="3" strokeLinecap="round" />
      <circle cx="202" cy="112" r="5" fill="#F7DFA5" />
      <circle cx="202" cy="112" r="10" fill="#F7DFA5" opacity=".22" />

      {/* Santa: red suit, white beard, hat and reins */}
      <path d="M116 118C118 96 132 84 150 86 166 88 176 100 178 120L162 134H126Z" fill="#B4232B" stroke="#8E1A21" strokeWidth="1.5" />
      <circle cx="164" cy="80" r="12" fill="#F2C9A4" />
      <path d="M148 82C148 98 158 108 168 108 180 108 186 96 184 82 176 92 158 94 148 82Z" fill="#FFF7E8" />
      <circle cx="170" cy="77" r="1.8" fill="#1A1B26" />
      <circle cx="176" cy="83" r="2.2" fill="#E09A7A" />
      <path d="M148 72C150 56 164 50 178 58 184 61 186 67 184 72Z" fill="#B4232B" />
      <rect x="149" y="68" width="34" height="7" rx="3.5" fill="#FFF7E8" />
      <circle cx="186" cy="52" r="4.5" fill="#FFF7E8" />
      <path d="M174 104C186 102 196 106 204 112" fill="none" stroke="#B4232B" strokeWidth="9" strokeLinecap="round" />
      <rect x="196" y="106" width="8" height="8" rx="3" fill="#FFF7E8" />
      <circle cx="204" cy="112" r="4" fill="#F2C9A4" />
      <path d="M134 132 132 142M158 132 160 142" stroke="#1A1B26" strokeWidth="5" strokeLinecap="round" />
      <path d="M128 110C136 106 144 108 148 114" fill="none" stroke="#F7DFA5" strokeWidth="2" opacity=".8" />
    </g>
  </svg>
);
