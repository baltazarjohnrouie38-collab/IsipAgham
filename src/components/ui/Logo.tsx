import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'h-8 w-8 rounded-[9px]',
  md: 'h-10 w-10 rounded-[11px]',
  lg: 'h-16 w-16 rounded-[18px]',
  xl: 'h-22 w-22 sm:h-24 sm:w-24 rounded-[22px]',
};

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2 shrink-0 leading-none ${className}`}>
      <img
        src={`${import.meta.env.BASE_URL}isipagham-icon-192.png`}
        alt="IsipAgham Mr. Peabody emblem"
        className={`${SIZE_CLASSES[size]} shrink-0 block object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15`}
        draggable={false}
      />
      {showText && (
        <span className="font-display font-bold tracking-tight leading-none text-slate-900 dark:text-neutral-100 whitespace-nowrap inline-block translate-y-[0.5px]">
          IsipAgham
        </span>
      )}
    </span>
  );
};
