import React from 'react';

interface CuanzaLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export const CuanzaLogo: React.FC<CuanzaLogoProps> = ({
  variant = 'dark',
  compact = false,
}) => {
  const isLightText = variant === 'light';

  return (
    <div className="flex items-center gap-3 shrink-0 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="8"
          fill={isLightText ? '#132B54' : '#0A192F'}
        />
        <path
          d="M23.5 12.2C21.9 10.8 19.8 10 17.5 10C12.8 10 9 13.6 9 18C9 22.4 12.8 26 17.5 26C19.8 26 21.9 25.2 23.5 23.8"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M18.5 18H26.5M26.5 18L23.5 15M26.5 18L23.5 21"
          stroke="#FACC15"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display text-base font-bold tracking-tight whitespace-nowrap ${
              isLightText ? 'text-white' : 'text-[#0A192F]'
            }`}
          >
            CUANZA CMO
          </span>
          <span
            className={`text-[11px] font-medium tracking-wide mt-1 whitespace-nowrap ${
              isLightText ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Marketing Command Center
          </span>
        </div>
      )}
    </div>
  );
};
