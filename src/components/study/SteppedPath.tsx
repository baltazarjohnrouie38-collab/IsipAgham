import React from 'react';
import { Check, Lock, Play, Sparkles } from 'lucide-react';

export interface PathNodeItem {
  id: string;
  code?: string;
  title: string;
  subtitle: string;
  status: 'completed' | 'current' | 'upcoming' | 'locked';
  onClick: () => void;
}

interface SteppedPathProps {
  nodes: PathNodeItem[];
  emptyMessage?: string;
}

// Gentle horizontal S-curve offsets on desktop/tablet matching a clean winding study path
const S_CURVE_OFFSETS = [
  'sm:translate-x-0',
  'sm:translate-x-8',
  'sm:translate-x-14',
  'sm:translate-x-8',
  'sm:translate-x-0',
  'sm:-translate-x-6',
];

export const SteppedPath: React.FC<SteppedPathProps> = ({ nodes, emptyMessage }) => {
  if (nodes.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        {emptyMessage || 'No path milestones yet.'}
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-6 flex flex-col items-center">
      <div className="w-full max-w-xl space-y-5 sm:space-y-6">
        {nodes.map((node, index) => {
          const offsetClass = S_CURVE_OFFSETS[index % S_CURVE_OFFSETS.length];
          const isCurrent = node.status === 'current';
          const isCompleted = node.status === 'completed';
          const isLocked = node.status === 'locked';

          return (
            <div
              key={node.id}
              className={`flex justify-center transition-transform ${offsetClass}`}
            >
              <button
                type="button"
                onClick={node.onClick}
                disabled={isLocked}
                className={`group flex items-center gap-4 text-left w-full max-w-md px-3 py-2 rounded-[22px] transition-all cursor-pointer disabled:cursor-not-allowed ${
                  isCurrent
                    ? 'bg-blue-50/75 dark:bg-blue-950/35 ring-1 ring-[#007AFF]/25 shadow-sm'
                    : 'hover:bg-white/70 dark:hover:bg-white/6'
                }`}
              >
                {/* Stepping-Stone Medallion Node */}
                <div className="relative shrink-0">
                  {isCurrent && (
                    <span
                      className="absolute -inset-1.5 rounded-full border-2 border-[#007AFF]/35 dark:border-sky-400/35"
                      aria-hidden="true"
                    />
                  )}
                  <div
                    className={`h-13 w-13 sm:h-14 sm:w-14 rounded-full flex items-center justify-center font-display font-bold text-sm transition-transform duration-150 group-hover:scale-105 ${
                      isCompleted
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                        : isCurrent
                        ? 'liquid-btn-primary text-white shadow-lg shadow-[#007AFF]/30'
                        : isLocked
                        ? 'bg-stone-200 dark:bg-neutral-800 text-slate-400 dark:text-neutral-600'
                        : 'bg-white dark:bg-neutral-800 border border-stone-200/90 dark:border-white/15 text-slate-700 dark:text-slate-200 shadow-xs'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-5.5 w-5.5" aria-hidden="true" />
                    ) : isCurrent ? (
                      <Play className="h-5 w-5 fill-current ml-0.5" aria-hidden="true" />
                    ) : isLocked ? (
                      <Lock className="h-4.5 w-4.5" aria-hidden="true" />
                    ) : node.code ? (
                      <span className="text-xs tabular-nums">{node.code}</span>
                    ) : (
                      <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
                    )}
                  </div>
                </div>

                {/* Node Label & Metadata */}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p
                    className={`text-sm sm:text-[15px] font-bold leading-snug transition-colors ${
                      isCurrent
                        ? 'text-[#007AFF] dark:text-sky-300'
                        : isCompleted
                        ? 'text-slate-800 dark:text-slate-100'
                        : 'text-slate-900 dark:text-slate-100 group-hover:text-[#007AFF] dark:group-hover:text-sky-300'
                    }`}
                  >
                    {node.code && !isCompleted && !isCurrent ? '' : node.code ? `${node.code} · ` : ''}
                    {node.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums line-clamp-1">
                    {node.subtitle}
                  </p>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
