import React from 'react';

interface BrandLogoProps {
  /**
   * - 'light': warna hijau hutan (#1D5935) untuk latar terang/putih/mint
   * - 'dark': warna putih (#FFFFFF) untuk latar gelap/hijau (#0F3D2E / #002116)
   * - 'auto': otomatis adaptif mengikuti mode terang/gelap (hijau di light, putih di dark)
   */
  variant?: 'light' | 'dark' | 'auto';
  size?: 'sm' | 'md' | 'lg';
  iconOnly?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { mark: string; text: string }> = {
  sm: { mark: 'h-7 w-auto', text: 'text-[1.28rem]' },
  md: { mark: 'h-9 w-auto', text: 'text-[1.62rem]' },
  lg: { mark: 'h-11 w-auto', text: 'text-[1.98rem]' },
};

/**
 * Logo resmi DesaLink transparan (tanpa kotak/card):
 * Huruf "D" outline berbentuk rumah beratap + cerobong di sisi kanan atap,
 * menyatu dengan tipografi "esaLink". Otomatis berganti warna (hijau/putih)
 * menyesuaikan warna latar agar tidak pernah nabrak.
 */
export function BrandLogo({
  variant = 'auto',
  size = 'md',
  iconOnly = false,
  className = '',
}: BrandLogoProps) {
  const dims = SIZE_CLASSES[size];

  const colorClass =
    variant === 'dark'
      ? 'text-white'
      : variant === 'light'
      ? 'text-[#1D5935]'
      : 'text-[#1D5935] dark:text-white';

  const houseDMark = (
    <svg
      viewBox="0 0 54 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${dims.mark} shrink-0`}
    >
      {/* Cerobong rumah di sisi kanan lereng atap */}
      <path d="M35.5 7.5H41.2V19.6L35.5 14.5V7.5Z" fill="currentColor" />

      {/* Atap rumah (kiri & kanan dengan overhang lembut) */}
      <path
        d="M5.5 23.5L26.5 6.5L47.5 23.5"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Badan huruf kapital "D" outline berbentuk rumah (celah tipis khas di kiri atas) */}
      <path
        d="M12.2 22.8V41.5H26.4C35.8 41.5 42.2 35.8 42.2 28.4C42.2 25.1 40.9 22.3 38.9 20.1"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (iconOnly) {
    return (
      <span
        className={`inline-flex shrink-0 items-center select-none ${colorClass} ${className}`}
        aria-label="DesaLink"
      >
        {houseDMark}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-end select-none whitespace-nowrap ${colorClass} ${className}`}
      aria-label="DesaLink"
    >
      {houseDMark}
      <span
        className={`-ml-1 pb-[1px] font-display font-extrabold leading-none tracking-[-0.03em] ${dims.text}`}
      >
        esaLink
      </span>
    </span>
  );
}
