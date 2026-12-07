import React from 'react';

const SBB_WATERMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="sbbBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FCF9F2"/>
      <stop offset="55%" stop-color="#F6EFE2"/>
      <stop offset="100%" stop-color="#EFE4D2"/>
    </linearGradient>
    <pattern id="sbbWmPattern" width="240" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-22)">
      <text x="12" y="52" fill="#6B1426" fill-opacity="0.06" font-family="'Noto Sans Devanagari','Tiro Devanagari Hindi',sans-serif" font-size="22" font-weight="700">श्री बर्तन भंडार</text>
      <text x="90" y="106" fill="#92400E" fill-opacity="0.05" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="600" letter-spacing="2">SHREE BARTAN BHANDAR</text>
    </pattern>
  </defs>
  <rect width="800" height="600" fill="url(#sbbBg)"/>
  <rect width="800" height="600" fill="url(#sbbWmPattern)"/>
  <rect x="28" y="28" width="744" height="544" rx="20" fill="none" stroke="#6B1426" stroke-opacity="0.12" stroke-width="1.5"/>
  <rect x="38" y="38" width="724" height="524" rx="14" fill="none" stroke="#B45309" stroke-opacity="0.14" stroke-width="1" stroke-dasharray="6 6"/>
  <g transform="translate(400 300)" text-anchor="middle">
    <line x1="-130" y1="-54" x2="-36" y2="-54" stroke="#B45309" stroke-opacity="0.35" stroke-width="1.5"/>
    <circle cx="0" cy="-54" r="5" fill="#B45309" fill-opacity="0.45"/>
    <line x1="36" y1="-54" x2="130" y2="-54" stroke="#B45309" stroke-opacity="0.35" stroke-width="1.5"/>
    <text y="6" fill="#6B1426" fill-opacity="0.72" font-family="'Tiro Devanagari Hindi','Noto Sans Devanagari',serif" font-size="52" font-weight="700">श्री बर्तन भंडार</text>
    <text y="46" fill="#92400E" fill-opacity="0.62" font-family="system-ui,-apple-system,sans-serif" font-size="16" font-weight="700" letter-spacing="4">SHREE BARTAN BHANDAR</text>
    <line x1="-90" y1="68" x2="90" y2="68" stroke="#6B1426" stroke-opacity="0.2" stroke-width="1.2"/>
  </g>
</svg>`;

export const SBB_WATERMARK_DATA_URI = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  SBB_WATERMARK_SVG
)}`;

interface ShopWatermarkPlaceholderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

export const ShopWatermarkPlaceholder: React.FC<
  ShopWatermarkPlaceholderProps
> = ({size = 'md', className = '', onClick}) => {
  const isCompact = size === 'xs' || size === 'sm';

  return (
    <div
      onClick={onClick}
      aria-label="श्री बर्तन भंडार"
      className={`relative w-full h-full overflow-hidden select-none flex items-center justify-center bg-gradient-to-br from-[#FCF9F2] via-[#F6EFE2] to-[#EFE4D2] ${className}`}
    >
      {/* Subtle diagonal repeating watermark background */}
      {!isCompact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 flex flex-col justify-center gap-6 -rotate-[22deg] opacity-[0.065] text-brand font-bold whitespace-nowrap"
        >
          <div className="flex justify-around gap-8 text-sm sm:text-base">
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
          </div>
          <div className="flex justify-around gap-8 text-sm sm:text-base translate-x-8">
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
          </div>
          <div className="flex justify-around gap-8 text-sm sm:text-base -translate-x-4">
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
            <span>श्री बर्तन भंडार</span>
          </div>
        </div>
      )}

      {/* Subtle inner heritage frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-lg border border-brand/15 ${
          size === 'xs'
            ? 'inset-1'
            : size === 'sm'
            ? 'inset-1.5'
            : 'inset-2.5 sm:inset-3'
        }`}
      />

      {/* Centered shop watermark text */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-2">
        {!isCompact && (
          <div
            aria-hidden="true"
            className="mb-1.5 flex items-center gap-1.5 opacity-45"
          >
            <span className="h-px w-6 sm:w-8 bg-amber-700" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-700" />
            <span className="h-px w-6 sm:w-8 bg-amber-700" />
          </div>
        )}

        <span
          className={`font-bold text-brand/70 tracking-tight leading-tight ${
            size === 'xs'
              ? 'text-[9px]'
              : size === 'sm'
              ? 'text-xs'
              : size === 'lg'
              ? 'text-xl sm:text-2xl'
              : 'text-sm sm:text-base'
          }`}
        >
          श्री बर्तन भंडार
        </span>

        {size === 'md' && (
          <span className="mt-1 text-[9px] font-semibold tracking-[0.16em] text-amber-900/50 uppercase">
            SHREE BARTAN BHANDAR
          </span>
        )}
        {size === 'lg' && (
          <span className="mt-1.5 text-[11px] font-semibold tracking-[0.2em] text-amber-900/55 uppercase">
            SHREE BARTAN BHANDAR
          </span>
        )}
      </div>
    </div>
  );
};
