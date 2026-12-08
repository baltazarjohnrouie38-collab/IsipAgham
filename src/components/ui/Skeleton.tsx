import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div
    className={`ios-skeleton-shimmer rounded-[14px] border border-white/50 dark:border-white/10 backdrop-blur-md ${className}`}
    aria-hidden="true"
  />
);

export const PageSkeleton: React.FC = () => (
  <div className="space-y-6 animate-enter" aria-busy="true" aria-label="Loading view">
    {/* High-speed Liquid Glass indeterminate loading bar */}
    <div className="space-y-2">
      <div className="h-1 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
        <div className="ios-speed-runner" />
      </div>
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="space-y-2 flex-1 min-w-0">
          <Skeleton className="h-8 w-60 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28 rounded-full shrink-0 hidden sm:block" />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          style={{ '--stagger-index': idx } as React.CSSProperties}
          className="ios-stagger-item apple-surface rounded-[22px] p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-14" />
          </div>
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  </div>
);
