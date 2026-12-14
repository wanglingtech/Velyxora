import React from 'react';
import { VelyxoraLogo } from './VelyxoraLogo';
import { useBrandRotation } from './useBrandRotation';

// Single source of truth for the topbar brand. Mobile gets the compact
// isotype + wordmark (always legible); from `sm` up the two logo 3 variants
// crossfade on the interval configured in the admin theme manager.
export const BrandLogo: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { index, images } = useBrandRotation();

  return (
    <span className={`inline-flex min-w-0 items-center ${className}`}>
      <span className="inline-flex min-w-0 items-center gap-2 sm:hidden">
        <VelyxoraLogo variant="isotype" size="md" />
        <span className="min-w-0 leading-none">
          <span className="block truncate text-[15px] font-bold uppercase tracking-wider text-white">
            VELY<span className="text-indigo-400">X</span>ORA
          </span>
          <span className="mt-1 block text-[8px] font-mono font-semibold uppercase tracking-[0.22em] text-indigo-300">
            Toolkit
          </span>
        </span>
      </span>

      <span
        className="relative hidden h-9 w-[108px] shrink-0 sm:block sm:h-10 sm:w-[120px] md:h-12 md:w-[144px] lg:h-14 lg:w-[168px]"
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
    </span>
  );
};
