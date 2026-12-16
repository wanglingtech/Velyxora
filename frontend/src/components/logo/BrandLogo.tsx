const sizes = {
  sm: 'h-6 w-[72px] sm:h-7 sm:w-[84px]',
  md: 'h-8 w-[96px] sm:h-9 sm:w-[108px]',
  lg: 'h-10 w-[120px] sm:h-12 sm:w-[144px]',
  header: 'h-9 w-[108px] sm:h-10 sm:w-[120px] md:h-12 md:w-[144px] lg:h-14 lg:w-[168px] object-left',
};

export function BrandLogo({ size = 'header', className = '' }: {
  size?: keyof typeof sizes;
  className?: string;
}) {
  return <img
    src="/brand/velyxora-logo-3-1.webp"
    alt="VELYXORA Toolkit"
    width={720}
    height={240}
    draggable={false}
    decoding="async"
    className={`inline-block shrink-0 object-contain ${sizes[size]} ${className}`}
  />;
}
