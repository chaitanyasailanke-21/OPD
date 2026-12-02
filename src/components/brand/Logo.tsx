/**
 * Logo.tsx — Government Hospital premium brand mark
 * Medical emblem (shield + cross + stethoscope arc) with
 * calligraphic "Government Hospital" wordmark (Dancing Script).
 */

import React from 'react';

export type LogoSize    = 'sm' | 'md' | 'lg';
export type LogoVariant = 'light' | 'dark';

interface LogoProps {
  size?:     LogoSize;
  variant?:  LogoVariant;
  className?: string;
}

const SIZE_MAP: Record<LogoSize, { mark: number; nameSize: string; subSize: string; gap: string }> = {
  sm: { mark: 32,  nameSize: '1.05rem', subSize: '0.60rem', gap: 'gap-2.5' },
  md: { mark: 44,  nameSize: '1.30rem', subSize: '0.68rem', gap: 'gap-3'   },
  lg: { mark: 60,  nameSize: '1.70rem', subSize: '0.80rem', gap: 'gap-3.5' },
};

/* Premium medical emblem — shield + cross + stethoscope arc */
const MedicalEmblem: React.FC<{ size: number; variant: LogoVariant }> = ({ size, variant }) => {
  const isDark      = variant === 'dark';
  const shieldBg    = isDark ? 'rgba(26,77,53,0.95)'      : 'rgba(228,245,236,0.95)';
  const shieldStroke= isDark ? 'rgba(74,222,128,0.70)'    : 'rgba(14,122,78,0.70)';
  const crossColor  = isDark ? 'rgba(74,222,128,0.95)'    : '#0e7a4e';
  const arcColor    = isDark ? 'rgba(74,222,128,0.60)'    : 'rgba(14,122,78,0.60)';

  return (
    <svg
      width={size}
      height={Math.round(size * 1.1)}
      viewBox="0 0 44 48"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Shield */}
      <path
        d="M22 2 L40 8 L40 24 Q40 38 22 46 Q4 38 4 24 L4 8 Z"
        fill={shieldBg}
        stroke={shieldStroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Inner shield subtle fill */}
      <path
        d="M22 7 L36 12 L36 24 Q36 36 22 42 Q8 36 8 24 L8 12 Z"
        fill="rgba(45,107,74,0.30)"
      />
      {/* Cross vertical */}
      <rect x="19.5" y="13" width="5" height="16" rx="1.5" fill={crossColor} />
      {/* Cross horizontal */}
      <rect x="13"   y="18.5" width="18" height="5" rx="1.5" fill={crossColor} />
      {/* Stethoscope arc hint */}
      <path
        d="M18 32 Q18 38 22 38 Q26 38 26 32"
        stroke={arcColor}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="22" cy="38.5" r="1.8" fill={arcColor} />
    </svg>
  );
};

export const Logo: React.FC<LogoProps> = ({ size = 'md', variant = 'dark', className = '' }) => {
  const { mark, nameSize, subSize, gap } = SIZE_MAP[size];
  const isDark = variant === 'dark';

  return (
    <div
      className={`flex items-center ${gap} ${className}`}
      role="img"
      aria-label="Government Hospital"
    >
      {/* Load Dancing Script once */}
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap');`}</style>

      <MedicalEmblem size={mark} variant={variant} />

      <div className="flex flex-col leading-tight min-w-0">
        <span
          style={{
            fontFamily: "'Dancing Script', cursive",
            fontSize:   nameSize,
            fontWeight: 700,
            color:      isDark ? '#ffffff' : '#0a1628',
            lineHeight: 1.15,
            letterSpacing: '0.01em',
            textShadow: isDark ? '0 1px 8px rgba(74,222,128,0.20)' : 'none',
          }}
        >
          Government Hospital
        </span>
        <span
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize:   subSize,
            fontWeight: 500,
            color:      isDark ? 'rgba(74,222,128,0.65)' : '#0e7a4e',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          Public Healthcare
        </span>
      </div>
    </div>
  );
};

export default Logo;
