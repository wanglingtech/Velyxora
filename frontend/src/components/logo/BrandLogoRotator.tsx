import React from 'react';
import { useBrandRotation } from './useBrandRotation';

const SIZES = {
  sm: 'h-6 w-[72px] sm:h-7 sm:w-[84px]',
  md: 'h-8 w-[96px] sm:h-9 sm:w-[108px]',
  lg: 'h-10 w-[120px] sm:h-12 sm:w-[144px]',
} as const;

export const BrandLogoRotator: React.FC<{ size?: keyof typeof SIZES; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const { index, images } = useBrandRotation();
  return (
    <span
      className={`relative inline-block shrink-0 ${SIZES[size]} ${className}`}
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
          loading={size === 'lg' ? 'eager' : 'lazy'}
          className={`absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-700 ${
            imageIndex === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </span>
  );
};
