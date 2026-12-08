import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Atom,
  Award,
  BookOpen,
  Box,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Crown,
  Flame,
  GraduationCap,
  Layers,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  type AchievementDefinition,
  type AchievementTier,
} from '../../data/achievements';
import type { AchievementId, QuizAttempt, UserProfile } from '../../types';
import { Card } from '../ui/Card';

interface AchievementsSectionProps {
  profile: UserProfile | null;
  attempts?: QuizAttempt[];
  compact?: boolean;
}

type CategoryFilter = 'all' | 'curriculum' | 'quizzes' | 'mastery';

const TIER_STYLES: Record<
  AchievementTier,
  {
    label: string;
    ring: string;
    medallion: string;
    badgePill: string;
    bar: string;
  }
> = {
  bronze: {
    label: 'Bronze',
    ring: 'ring-amber-600/30 dark:ring-amber-500/35',
    medallion:
      'bg-gradient-to-br from-amber-500 via-orange-500 to-amber-700 text-white shadow-amber-500/25',
    badgePill:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    bar: 'bg-amber-600 dark:bg-amber-500',
  },
  silver: {
    label: 'Silver',
    ring: 'ring-sky-500/30 dark:ring-sky-400/35',
    medallion:
      'bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white shadow-blue-500/25',
    badgePill:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
    bar: 'bg-blue-600 dark:bg-blue-500',
  },
  gold: {
    label: 'Gold',
    ring: 'ring-yellow-500/40 dark:ring-yellow-400/40',
    medallion:
      'bg-gradient-to-br from-yellow-400 via-amber-500 to-orange-600 text-white shadow-amber-500/30',
    badgePill:
      'bg-yellow-50 text-amber-900 border-yellow-300 dark:bg-yellow-950/45 dark:text-yellow-300 dark:border-yellow-700/60',
    bar: 'bg-amber-500 dark:bg-amber-400',
  },
  platinum: {
    label: 'Platinum',
    ring: 'ring-indigo-500/40 dark:ring-indigo-400/45',
    medallion:
      'bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 text-white shadow-indigo-500/30',
    badgePill:
      'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/55 dark:text-indigo-300 dark:border-indigo-700/60',
    bar: 'bg-indigo-600 dark:bg-indigo-400',
  },
};

function renderBadgeIcon(id: AchievementId) {
  const cls = 'h-5 w-5';
  switch (id) {
    case 'first_lesson':
      return <BookOpen className={cls} aria-hidden="true" />;
    case 'physics_1_master':
      return <Zap className={cls} aria-hidden="true" />;
    case 'physics_2_master':
      return <Flame className={cls} aria-hidden="true" />;
    case 'physics_3_master':
      return <Atom className={cls} aria-hidden="true" />;
    case 'all_66_lessons':
      return <Crown className={cls} aria-hidden="true" />;
    case 'perfect_quiz':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'quiz_sharpshooter':
      return <Target className={cls} aria-hidden="true" />;
    case 'flashcard_veteran':
      return <Layers className={cls} aria-hidden="true" />;
    case 'streak_7':
      return <Flame className={cls} aria-hidden="true" />;
    case 'xp_1000':
      return <GraduationCap className={cls} aria-hidden="true" />;
    case 'all_3d_labs':
      return <Box className={cls} aria-hidden="true" />;
    case 'study_week_pro':
      return <CheckSquare className={cls} aria-hidden="true" />;
    default:
      return <Award className={cls} aria-hidden="true" />;
  }
}

function formatUnlockDate(ms?: number): string | null {
  if (!ms || typeof ms !== 'number' || ms <= 0) return null;
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return null;
  }
}

interface EvaluatedBadge {
  def: AchievementDefinition;
  unlockedAt: number | undefined;
  unlocked: boolean;
  progress: number;
  pct: number;
}

export const AchievementsSection: React.FC<AchievementsSectionProps> = ({
  profile,
  attempts = [],
  compact = false,
}) => {
  const [category, setCategory] = useState<CategoryFilter>('all');

  const evaluated = useMemo<EvaluatedBadge[]>(() => {
    if (!profile) {
      return ACHIEVEMENTS.map((def) => ({
        def,
        unlockedAt: undefined,
        unlocked: false,
        progress: 0,
        pct: 0,
      }));
    }
    const unlockedMap = profile.achievements || {};
    return ACHIEVEMENTS.map((def) => {
      const unlockedAt = unlockedMap[def.id];
      const rawProgress = def.getProgress({ profile, attempts });
      const progress = Math.min(def.target, Math.max(0, rawProgress));
      const unlocked =
        (typeof unlockedAt === 'number' && unlockedAt > 0) || progress >= def.target;
      const effectiveProgress = unlocked ? def.target : progress;
      const pct = Math.min(100, Math.round((effectiveProgress / Math.max(1, def.target)) * 100));
      return {
        def,
        unlockedAt,
        unlocked,
        progress: effectiveProgress,
        pct,
      };
    });
  }, [profile, attempts]);

  const unlockedCount = useMemo(
    () => evaluated.filter((item) => item.unlocked).length,
    [evaluated]
  );

  const visibleItems = useMemo(() => {
    if (compact) {
      const sorted = [...evaluated].sort((a, b) => {
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        if (a.unlocked && b.unlocked) {
          return (b.unlockedAt || 0) - (a.unlockedAt || 0);
        }
        return b.pct - a.pct;
      });
      return sorted.slice(0, 4);
    }
    if (category === 'all') return evaluated;
    return evaluated.filter((item) => item.def.category === category);
  }, [evaluated, compact, category]);

  if (compact) {
    return (
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Award className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-100">
                Digital Badges
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                {unlockedCount} of {ACHIEVEMENTS.length} milestones unlocked
              </p>
            </div>
          </div>

          <Link
            to="/study?tab=progress"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
          >
            <span>View All</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {visibleItems.map(({ def, unlocked, progress, pct }) => {
            const tier = TIER_STYLES[def.tier];
            return (
              <div
                key={def.id}
                className={`rounded-xl border p-3.5 flex items-start gap-3 transition-colors ${
                  unlocked
                    ? 'bg-white dark:bg-neutral-900 border-stone-200 dark:border-neutral-800 shadow-xs'
                    : 'bg-[#FAF9F6] dark:bg-neutral-950 border-stone-200/80 dark:border-neutral-800/80 opacity-85'
                }`}
              >
                <div
                  className={`relative h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                    unlocked
                      ? `${tier.medallion} shadow-sm ring-2 ${tier.ring}`
                      : 'bg-stone-200/80 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                  }`}
                >
                  {renderBadgeIcon(def.id)}
                  {!unlocked && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 flex items-center justify-center">
                      <Lock className="h-2.5 w-2.5 text-slate-500 dark:text-neutral-400" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-neutral-100 truncate">
                    {def.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
                    {unlocked
                      ? `Unlocked · +${def.xpBonus} XP`
                      : `${progress}/${def.target} ${def.unitLabel}`}
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        unlocked ? tier.bar : 'bg-blue-600/70 dark:bg-blue-500/70'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
              Achievements &amp; Digital Badges
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
              {unlockedCount} of {ACHIEVEMENTS.length} milestones earned · Bonus XP awarded automatically
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `All (${ACHIEVEMENTS.length})` },
              { key: 'curriculum', label: 'Curriculum' },
              { key: 'quizzes', label: 'Quizzes' },
              { key: 'mastery', label: 'Mastery' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(item.key)}
              className={`min-h-[34px] px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                category === item.key
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'bg-[#FAF9F6] dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 border border-stone-200 dark:border-neutral-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {visibleItems.map(({ def, unlocked, unlockedAt, progress, pct }) => {
          const tier = TIER_STYLES[def.tier];
          const unlockedLabel = formatUnlockDate(unlockedAt);
          return (
            <div
              key={def.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                unlocked
                  ? 'bg-white dark:bg-neutral-900 border-stone-200 dark:border-neutral-700 shadow-xs'
                  : 'bg-[#FAF9F6] dark:bg-neutral-950 border-stone-200/80 dark:border-neutral-800/80'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`relative h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    unlocked
                      ? `${tier.medallion} shadow-md ring-2 ${tier.ring}`
                      : 'bg-stone-200/75 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                  }`}
                >
                  {renderBadgeIcon(def.id)}
                  {unlocked ? (
                    <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-600 text-white border-2 border-white dark:border-neutral-900 flex items-center justify-center">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 flex items-center justify-center">
                      <Lock className="h-2.5 w-2.5 text-slate-500 dark:text-neutral-400" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-100 leading-snug">
                      {def.title}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide shrink-0 ${tier.badgePill}`}
                    >
                      {tier.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                    {def.description}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                  <span
                    className={
                      unlocked
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-neutral-400'
                    }
                  >
                    {unlocked
                      ? unlockedLabel
                        ? `Unlocked · ${unlockedLabel}`
                        : 'Unlocked'
                      : `${progress.toLocaleString()} / ${def.target.toLocaleString()} ${def.unitLabel}`}
                  </span>
                  <span className="text-blue-700 dark:text-blue-400">
                    +{def.xpBonus} XP
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-200 dark:bg-neutral-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      unlocked ? tier.bar : 'bg-blue-600/75 dark:bg-blue-500/75'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
