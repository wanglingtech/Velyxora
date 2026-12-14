import React from 'react';
import { useBrandRotation } from './useBrandRotation';

// Single source of truth for the topbar brand. The two logo 3 variants
// crossfade at every breakpoint; phones use a compact size so the mark stays
// legible next to the menu and account controls.
export const BrandLogo: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { index, images } = useBrandRotation();

  return (
    <span
      className={`relative inline-block h-9 w-[108px] shrink-0 sm:h-10 sm:w-[120px] md:h-12 md:w-[144px] lg:h-14 lg:w-[168px] ${className}`}
      role="img"
      aria-label="VELYXORA Toolkit"
    >
      {images.map((src, imageIndex) => (
        <img
          key={src}
          src={src}
          alt=""
          width={720}
          height={240}
          draggable={false}
          decoding="async"
          className={`absolute inset-0 h-full w-full object-contain object-left transition-opacity duration-700 ${
            imageIndex === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </span>
  );
};
