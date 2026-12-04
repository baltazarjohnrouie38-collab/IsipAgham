import React from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import type { PhysicsCourse } from '../../types';

export interface DeckCardProps {
  title: string;
  subtitle: string;
  course?: PhysicsCourse | 'Mixed' | 'Lab';
  progressPct?: number;
  completed?: boolean;
  onClick?: () => void;
  accentOverride?: string;
}

const BAND_GRADIENT: Record<string, string> = {
  'Physics 1': 'from-[#007AFF] via-[#2D8CFF] to-[#5AA9FF]',
  'Physics 2': 'from-[#F59E0B] via-[#FB923C] to-[#FBBF24]',
  'Physics 3': 'from-[#0EA5E9] via-[#06B6D4] to-[#38BDF8]',
  Mixed: 'from-[#6366F1] via-[#4F46E5] to-[#818CF8]',
  Lab: 'from-[#10B981] via-[#059669] to-[#34D399]',
};

export const COURSE_DOT_BG: Record<string, string> = {
  'Physics 1': 'bg-[#007AFF]',
  'Physics 2': 'bg-amber-500',
  'Physics 3': 'bg-sky-500',
  Mixed: 'bg-indigo-500',
  Lab: 'bg-emerald-500',
};

export const DeckCard: React.FC<DeckCardProps> = ({
  title,
  subtitle,
  course = 'Physics 1',
  progressPct,
  completed = false,
  onClick,
  accentOverride,
}) => {
  const gradient = accentOverride || BAND_GRADIENT[course] || BAND_GRADIENT['Physics 1'];
  const clampedPct =
    typeof progressPct === 'number' ? Math.max(0, Math.min(100, Math.round(progressPct))) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="apple-surface group w-full text-left rounded-[22px] overflow-hidden hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.985] transition-all duration-150 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
    >
      {/* Crisp IsipAgham Color Cover Band */}
      <div className={`h-11 w-full bg-gradient-to-r ${gradient} relative shrink-0`}>
        <div
          className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.28),transparent_55%)]"
          aria-hidden="true"
        />
      </div>

      {/* Frosted Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white/80 dark:bg-neutral-900/75">
        <div className="space-y-1 min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate group-hover:text-[#007AFF] dark:group-hover:text-sky-300 transition-colors">
            {title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex-1 h-1.5 rounded-full bg-stone-200/80 dark:bg-neutral-800 overflow-hidden">
            {clampedPct !== null && (
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  completed ? 'bg-emerald-500' : 'bg-[#007AFF] dark:bg-sky-400'
                }`}
                style={{ width: `${Math.max(clampedPct > 0 ? 8 : 0, clampedPct)}%` }}
              />
            )}
          </div>

          <span
            className={`h-6 w-6 rounded-full inline-flex items-center justify-center shrink-0 ${
              completed
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : clampedPct && clampedPct > 0
                ? 'bg-blue-50 text-[#007AFF] dark:bg-blue-950/60 dark:text-sky-300'
                : 'bg-stone-100 text-slate-400 dark:bg-neutral-800 dark:text-slate-500'
            }`}
            aria-hidden="true"
          >
            {completed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
          </span>
        </div>
      </div>
    </button>
  );
};
