import React from 'react';

interface LogoProps {
  size?: number;
  withWordmark?: boolean;
  light?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 36, withWordmark = false, light = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="as-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#072916" />
            <stop offset="100%" stopColor="#114B29" />
          </linearGradient>
          <linearGradient id="as-em" x1="12" y1="42" x2="52" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
        </defs>
        <rect
          width="64"
          height="64"
          rx="16"
          fill="url(#as-bg)"
          stroke={light ? 'rgba(52,211,153,0.35)' : 'rgba(16,185,129,0.22)'}
          strokeWidth="2"
        />
        <path
          d="M12 43C17.5 29.5 24.5 23.5 32 23.5C39.5 23.5 46.5 29.5 52 43"
          stroke="url(#as-em)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path d="M18 43H46" stroke="#D6F7E8" strokeWidth="3" strokeLinecap="round" opacity="0.72" />
        <path d="M32 13.5C35.8 16 37.6 19.3 37.6 22.5C34.2 22.5 31.2 20.8 32 13.5Z" fill="#EA580C" />
        <path d="M32 13.5C28.2 16 26.4 19.3 26.4 22.5C29.8 22.5 32.8 20.8 32 13.5Z" fill="#F59E0B" />
        <circle cx="15" cy="43" r="3" fill="#34D399" />
        <circle cx="49" cy="43" r="3" fill="#34D399" />
      </svg>
      {withWordmark && (
        <div className="leading-tight">
          <span
            className={`font-display text-lg font-extrabold tracking-tight block ${
              light ? 'text-white' : 'text-[#072916] dark:text-white'
            }`}
          >
            Aahara<span className="text-[#10B981]">Setu</span>
          </span>
          <span
            className={`text-[10px] font-medium tracking-[0.12em] uppercase block ${
              light ? 'text-[#D6F7E8]/75' : 'text-[#1A683B]/75 dark:text-[#34D399]/75'
            }`}
          >
            Food Rescue Grid
          </span>
        </div>
      )}
    </div>
  );
};
