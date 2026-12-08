import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2 } from 'lucide-react';
import { ALL_LESSONS, getLessonsByCourse } from '../../data/lessons';
import type { PhysicsCourse, UserProfile } from '../../types';
import { Card } from '../ui/Card';

interface PhysicsMasterProgressProps {
  profile: UserProfile | null;
}

interface MasterTierProgress {
  course: PhysicsCourse;
  badgeTitle: string;
  tierLabel: string;
  xpBonus: number;
  done: number;
  target: number;
  remaining: number;
  pct: number;
  nextLessonId: string | null;
  unlocked: boolean;
}

const COURSE_TIERS: Array<{
  course: PhysicsCourse;
  badgeTitle: string;
  tierLabel: string;
  xpBonus: number;
}> = [
  {
    course: 'Physics 1',
    badgeTitle: 'Mechanics Scholar',
    tierLabel: 'Physics 1 Master',
    xpBonus: 100,
  },
  {
    course: 'Physics 2',
    badgeTitle: 'Fluids & Thermo Ace',
    tierLabel: 'Physics 2 Master',
    xpBonus: 100,
  },
  {
    course: 'Physics 3',
    badgeTitle: 'Electromagnetism Pioneer',
    tierLabel: 'Physics 3 Master',
    xpBonus: 100,
  },
];

export const PhysicsMasterProgress: React.FC<PhysicsMasterProgressProps> = ({ profile }) => {
  const completedSet = useMemo(
    () => new Set(profile?.lessonsCompleted || []),
    [profile?.lessonsCompleted]
  );

  const courseStats = useMemo<MasterTierProgress[]>(() => {
    return COURSE_TIERS.map((meta) => {
      const lessons = getLessonsByCourse(meta.course);
      const done = lessons.filter((l) => completedSet.has(l.id)).length;
      const target = lessons.length;
      const remaining = Math.max(0, target - done);
      const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
      const nextUnfinished = lessons.find((l) => !completedSet.has(l.id)) || null;
      return {
        ...meta,
        done,
        target,
        remaining,
        pct,
        nextLessonId: nextUnfinished ? nextUnfinished.id : null,
        unlocked: remaining === 0,
      };
    });
  }, [completedSet]);

  const totalCompletedAll = useMemo(
    () => ALL_LESSONS.filter((l) => completedSet.has(l.id)).length,
    [completedSet]
  );
  const totalLessonsAll = ALL_LESSONS.length;
  const totalRemainingAll = Math.max(0, totalLessonsAll - totalCompletedAll);
  const allMasterUnlocked = totalRemainingAll === 0;

  // Select the next Physics Master tier badge to unlock (closest by %, preferring active course on tie)
  const nextTier = useMemo(() => {
    const incomplete = courseStats.filter((item) => !item.unlocked);
    if (incomplete.length === 0) return null;
    const activeCourse = profile?.course || 'Physics 1';
    return [...incomplete].sort((a, b) => {
      if (b.pct !== a.pct) return b.pct - a.pct;
      if (a.course === activeCourse && b.course !== activeCourse) return -1;
      if (b.course === activeCourse && a.course !== activeCourse) return 1;
      return 0;
    })[0];
  }, [courseStats, profile?.course]);

  const barDone = nextTier ? nextTier.done : totalCompletedAll;
  const barTarget = nextTier ? nextTier.target : totalLessonsAll;
  const barRemaining = nextTier ? nextTier.remaining : 0;
  const barPct = nextTier ? nextTier.pct : 100;

  return (
    <Card className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
              allMasterUnlocked
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                : 'bg-blue-50 dark:bg-blue-950/60 text-[#007AFF] dark:text-sky-400'
            }`}
          >
            {allMasterUnlocked ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Award className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
              {allMasterUnlocked
                ? 'Curriculum Grandmaster · All 66 Lessons Completed'
                : `Next Physics Master Tier · ${nextTier?.tierLabel}`}
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white leading-snug">
              {allMasterUnlocked
                ? 'All Physics Master Tier Badges Unlocked'
                : `${nextTier?.badgeTitle} (+${nextTier?.xpBonus} XP)`}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-left sm:text-right tabular-nums">
            <p className="font-display text-base sm:text-lg font-bold text-[#007AFF] dark:text-sky-400">
              {allMasterUnlocked
                ? '0 lessons left'
                : `${barRemaining} lesson${barRemaining === 1 ? '' : 's'} remaining`}
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {barDone} of {barTarget} lessons ({barPct}%)
            </p>
          </div>
        </div>
      </div>

      {/* Main Visual Progress Bar */}
      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-label={
            nextTier
              ? `Progress toward ${nextTier.tierLabel} badge: ${barDone} of ${barTarget} lessons completed`
              : 'All Physics Master tier badges unlocked'
          }
          aria-valuenow={barDone}
          aria-valuemin={0}
          aria-valuemax={barTarget}
          className="relative h-3.5 w-full rounded-full bg-stone-200/90 dark:bg-neutral-800 overflow-hidden"
        >
          <div
            className={`relative overflow-hidden h-full w-full rounded-full transition-transform duration-500 ease-out origin-left ${
              barPct > 0 ? 'liquid-progress-animated' : ''
            } ${
              allMasterUnlocked
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                : 'bg-gradient-to-r from-blue-600 via-[#007AFF] to-sky-500'
            }`}
            style={{ transform: `scaleX(${barPct / 100})` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
          <span>
            Overall Curriculum Master: {totalCompletedAll}/{totalLessonsAll} lessons (
            {totalRemainingAll} remaining)
          </span>
          <Link
            to={nextTier?.nextLessonId ? `/lessons/${nextTier.nextLessonId}` : '/lessons'}
            className="inline-flex items-center gap-1 font-semibold text-[#007AFF] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>
              {nextTier ? `Continue ${nextTier.course}` : 'Review All Lessons'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Per-Course Physics Master Tier Breakdown */}
      <div className="pt-3 border-t border-stone-200/75 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {courseStats.map((tier) => {
          const isTarget = nextTier?.course === tier.course;
          return (
            <div key={tier.course} className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold truncate ${
                    tier.unlocked
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : isTarget
                        ? 'text-[#007AFF] dark:text-sky-400'
                        : 'text-slate-700 dark:text-neutral-300'
                  }`}
                >
                  {tier.course} Master
                </span>
                <span className="text-slate-500 dark:text-neutral-400 tabular-nums shrink-0">
                  {tier.unlocked ? 'Unlocked' : `${tier.remaining} left`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-stone-200/80 dark:bg-neutral-800 overflow-hidden">
                <div
                  className={`relative overflow-hidden h-full w-full rounded-full transition-transform duration-500 ease-out origin-left ${
                    tier.pct > 0 ? 'liquid-progress-animated' : ''
                  } ${
                    tier.unlocked
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-blue-600 dark:bg-sky-500'
                  }`}
                  style={{ transform: `scaleX(${tier.pct / 100})` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums truncate">
                {tier.done}/{tier.target} lessons · {tier.badgeTitle}
              </p>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
