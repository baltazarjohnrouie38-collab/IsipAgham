import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, Flame, Layers, Target, Trophy } from 'lucide-react';
import { useAuth, getLocalDateKey } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { ALL_LESSONS } from '../../data/lessons';

export const RightStudioRail: React.FC = () => {
  const { profile } = useAuth();
  const { dueTodayCount } = useNotifications();

  const completedLessons = profile?.lessonsCompleted || [];
  const nextLesson = useMemo(() => {
    const done = new Set(completedLessons);
    return ALL_LESSONS.find((l) => !done.has(l.id)) || ALL_LESSONS[0];
  }, [completedLessons]);

  const todayKey = getLocalDateKey();
  const todaySeconds =
    profile?.todayStudyDate === todayKey ? profile.todayStudySeconds || 0 : 0;
  const todayMinutes = Math.round(todaySeconds / 60);
  const dailyGoalMinutes = profile?.dailyGoalMinutes || 15;
  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100));

  const streakDays = profile?.streakDays ?? 0;
  const xp = profile?.xp ?? 0;

  return (
    <aside className="hidden xl:flex xl:flex-col xl:w-76 shrink-0 gap-4">
      {/* Card 1: Daily Focus & Curriculum Milestone (IsipAgham accent glass card) */}
      <div className="rounded-[24px] bg-gradient-to-br from-[#007AFF] via-[#1D6CE8] to-[#0E4EC2] p-5 text-white shadow-lg shadow-blue-600/20 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-blue-100">
            Daily Goal · {todayMinutes}/{dailyGoalMinutes}m
          </span>
          <span className="text-xs font-bold tabular-nums text-white">{goalPct}%</span>
        </div>

        <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        <div className="space-y-1">
          <p className="font-display text-base font-bold leading-snug line-clamp-2">
            {dueTodayCount > 0
              ? `${dueTodayCount} flashcard${dueTodayCount === 1 ? '' : 's'} due today`
              : nextLesson
              ? `${nextLesson.code} ${nextLesson.title}`
              : 'All lessons complete'}
          </p>
          <p className="text-xs text-blue-100/90 line-clamp-2">
            {dueTodayCount > 0
              ? 'Complete a quick SM-2 active recall block to keep formulas sharp.'
              : nextLesson?.objective || 'Review decks or test yourself in Quizzes.'}
          </p>
        </div>

        <Link
          to={
            dueTodayCount > 0
              ? '/study?tab=flashcards'
              : nextLesson
              ? `/lessons/${nextLesson.id}`
              : '/lessons'
          }
          className="w-full min-h-[40px] px-4 rounded-full bg-white text-slate-950 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors shadow-xs"
        >
          <span>{dueTodayCount > 0 ? 'Study Due Cards' : 'Continue Lesson'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Card 2: XP & Clickable Quick Stats Strip */}
      <div className="liquid-glass-strong rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 inline-flex items-center justify-center">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-base font-bold text-slate-950 dark:text-white tabular-nums leading-none">
                {xp.toLocaleString()} XP
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {profile?.course || 'Physics 1'}
              </p>
            </div>
          </div>

          <Link
            to="/study?tab=progress"
            className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline"
          >
            Rankings
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-slate-900/8 dark:border-white/10 text-center">
          <Link
            to="/study?tab=progress"
            title="Study streak"
            className="rounded-xl py-2 px-1 hover:bg-white/60 dark:hover:bg-white/8 transition-colors flex flex-col items-center gap-1"
          >
            <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {streakDays}d
            </span>
          </Link>

          <Link
            to="/study?tab=flashcards"
            title="Cards due today"
            className="rounded-xl py-2 px-1 hover:bg-white/60 dark:hover:bg-white/8 transition-colors flex flex-col items-center gap-1"
          >
            <Layers className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {dueTodayCount}
            </span>
          </Link>

          <Link
            to="/lessons"
            title="Lessons completed"
            className="rounded-xl py-2 px-1 hover:bg-white/60 dark:hover:bg-white/8 transition-colors flex flex-col items-center gap-1"
          >
            <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {completedLessons.length}
            </span>
          </Link>

          <Link
            to="/study?tab=timer"
            title="Focus timer"
            className="rounded-xl py-2 px-1 hover:bg-white/60 dark:hover:bg-white/8 transition-colors flex flex-col items-center gap-1"
          >
            <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {todayMinutes}m
            </span>
          </Link>
        </div>
      </div>

      {/* Card 3: Quick Practice Shortcut */}
      <Link
        to="/study?tab=quiz"
        className="apple-surface rounded-[22px] p-4 flex items-center justify-between gap-3 hover:-translate-y-0.5 transition-all group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#007AFF] dark:text-sky-300 inline-flex items-center justify-center shrink-0">
            <Target className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-950 dark:text-white truncate group-hover:text-[#007AFF] dark:group-hover:text-sky-300">
              Take Physics Quiz
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Mixed recall &amp; problem solving
            </p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#007AFF] shrink-0" aria-hidden="true" />
      </Link>
    </aside>
  );
};
