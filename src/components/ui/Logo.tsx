import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
  src?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-16 w-16',
};

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  src,
}) => {
  return (
    <span className={`inline-flex items-center gap-2 shrink-0 leading-none ${className}`}>
      <img
        src={src || `${import.meta.env.BASE_URL}isipagham-icon-192.png`}
        alt="IsipAgham mascot logo"
        className={`${SIZE_CLASSES[size]} rounded-xl object-contain shrink-0 block`}
        referrerPolicy="no-referrer"
      />
      {showText && (
        <span className="font-display font-bold tracking-tight leading-none text-slate-900 dark:text-neutral-100 whitespace-nowrap inline-block translate-y-[0.5px]">
          IsipAgham
        </span>
      )}
    </span>
  );
};
