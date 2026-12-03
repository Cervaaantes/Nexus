import React, { useId } from 'react';
import type { BusinessId, StylePreset, ThemeMode } from '../types/pos';
import { getLogoPalette } from '../utils/themePalette';

interface BrandLogoProps {
  business: BusinessId;
  customLogoUrl?: string;
  stylePreset: StylePreset;
  themeMode: ThemeMode;
  customAccentColor?: string;
  alt: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  business,
  customLogoUrl,
  stylePreset,
  themeMode,
  customAccentColor,
  alt,
  className = 'h-full w-full object-contain',
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = getLogoPalette(stylePreset, themeMode, customAccentColor);

  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  const isDark = themeMode === 'dark';
  const gradAId = `brandGradA_${uid}`;
  const gradBId = `brandGradB_${uid}`;
  const filterId = `brandGlow_${uid}`;

  if (business === 'drinks') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        fill="none"
        role="img"
        aria-label={alt}
        className={className}
      >
        <defs>
          <linearGradient id={gradAId} x1="28" y1="28" x2="228" y2="228" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.c1} />
            <stop offset="50%" stopColor={palette.c2} />
            <stop offset="100%" stopColor={palette.c3} />
          </linearGradient>
          <linearGradient id={gradBId} x1="40" y1="210" x2="220" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.accent} />
            <stop offset="55%" stopColor={palette.c4} />
            <stop offset="100%" stopColor={palette.c2} />
          </linearGradient>
          {isDark && (
            <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

        <g
          filter={isDark ? `url(#${filterId})` : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Tall Paloma / Highball Glass */}
          <path
            d="M52 72 H112 L104 206 C103.5 212 98.5 216 92.5 216 H71.5 C65.5 216 60.5 212 60 206 L52 72 Z"
            stroke={`url(#${gradAId})`}
            strokeWidth="5.5"
          />
          <rect
            x="65"
            y="112"
            width="18"
            height="18"
            rx="4"
            transform="rotate(-12 74 121)"
            stroke={palette.c2}
            strokeWidth="3.2"
          />
          <rect
            x="81"
            y="144"
            width="17"
            height="17"
            rx="4"
            transform="rotate(14 89 152)"
            stroke={palette.c3}
            strokeWidth="3.2"
          />
          <path d="M56 96 C68 102 96 90 109 97" stroke={palette.c4} strokeWidth="3.2" />
          <path d="M88 108 L104 34 L120 26" stroke={palette.c1} strokeWidth="4.5" />
          <circle
            cx="52"
            cy="72"
            r="18"
            stroke={palette.c4}
            strokeWidth="4"
            strokeDasharray="62 120"
            transform="rotate(-40 52 72)"
          />
          <path d="M41 64 L52 72 L45 84" stroke={palette.c4} strokeWidth="2.6" />

          {/* Frosted Tarro / Michelada Mug */}
          <path
            d="M126 84 H196 L191 198 C190.5 208 182.5 216 172.5 216 H149.5 C139.5 216 131.5 208 131 198 L126 84 Z"
            stroke={`url(#${gradBId})`}
            strokeWidth="5.5"
          />
          <path
            d="M196 110 H210 C219 110 226 117 226 126 V164 C226 173 219 180 210 180 H193"
            stroke={`url(#${gradBId})`}
            strokeWidth="5.5"
          />
          <path
            d="M122 84 C132 76 146 76 156 84 C166 91 174 78 184 84 C191 88 197 84 200 84"
            stroke={palette.c4}
            strokeWidth="5"
          />
          <path d="M138 87 V104 M154 88 V116 M178 86 V100" stroke={palette.c1} strokeWidth="4" />
          <circle cx="192" cy="76" r="19" stroke={palette.c3} strokeWidth="4.2" />
          <path
            d="M192 59 V93 M175 76 H209 M180 64 L204 88 M204 64 L180 88"
            stroke={palette.c3}
            strokeWidth="2.2"
          />
          <path d="M148 128 V192 M174 128 V192" stroke={palette.accent} strokeWidth="3.2" opacity="0.85" />
          <circle cx="161" cy="158" r="3.5" stroke={palette.accent} strokeWidth="2.5" />
          <circle cx="161" cy="60" r="3" stroke={palette.c4} strokeWidth="2.5" />
          <circle cx="144" cy="48" r="2.5" stroke={palette.c2} strokeWidth="2.5" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      fill="none"
      role="img"
      aria-label={alt}
      className={className}
    >
      <defs>
        <linearGradient id={gradAId} x1="36" y1="40" x2="216" y2="216" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.c1} />
          <stop offset="50%" stopColor={palette.c2} />
          <stop offset="100%" stopColor={palette.c3} />
        </linearGradient>
        <linearGradient id={gradBId} x1="120" y1="120" x2="225" y2="220" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.accent} />
          <stop offset="100%" stopColor={palette.c4} />
        </linearGradient>
        {isDark && (
          <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      <g
        filter={isDark ? `url(#${filterId})` : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Snack / Chips Bag */}
        <path
          d="M54 52 L64 70 V184 L54 202 H146 L136 184 V70 L146 52 H54 Z"
          stroke={`url(#${gradAId})`}
          strokeWidth="5.5"
        />
        <path d="M64 70 H136 M64 184 H136" stroke={palette.c1} strokeWidth="3.5" />
        <circle cx="100" cy="126" r="24" stroke={palette.c2} strokeWidth="3.5" />
        <path
          d="M86 128 C93 116 107 116 114 128 C106 135 94 135 86 128 Z"
          stroke={palette.accent}
          strokeWidth="3.5"
        />

        {/* Wrapped Candy */}
        <g transform="rotate(-24 178 164)">
          <rect
            x="148"
            y="144"
            width="60"
            height="40"
            rx="18"
            stroke={`url(#${gradBId})`}
            strokeWidth="5.2"
          />
          <path d="M148 158 L128 145 V183 L148 170" stroke={palette.c4} strokeWidth="4.5" />
          <path d="M208 158 L228 145 V183 L208 170" stroke={palette.accent} strokeWidth="4.5" />
          <path
            d="M167 148 C172 158 172 170 167 180 M189 148 C184 158 184 170 189 180"
            stroke={palette.c4}
            strokeWidth="3.2"
          />
        </g>

        {/* Lollipop */}
        <circle cx="182" cy="76" r="22" stroke={palette.c3} strokeWidth="4.8" />
        <path
          d="M182 76 C188 76 190 70 185 66 C178 62 170 69 172 78 C174 88 188 90 194 81"
          stroke={palette.c2}
          strokeWidth="3.2"
        />
        <path d="M182 98 V126" stroke={palette.c3} strokeWidth="4.2" />

        {/* Star Sparkle */}
        <path
          d="M40 108 L44 118 L54 122 L44 126 L40 136 L36 126 L26 122 L36 118 Z"
          stroke={palette.accent}
          strokeWidth="3"
        />
      </g>
    </svg>
  );
};
