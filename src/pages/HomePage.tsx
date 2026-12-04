import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Box,
  Calculator,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  NotebookPen,
  Plus,
  Presentation,
  Send,
  Sigma,
  Trophy,
} from 'lucide-react';
import { useAuth, getLocalDateKey } from '../contexts/AuthContext';
import { useCalculator } from '../contexts/CalculatorContext';
import { useNotifications } from '../contexts/NotificationContext';
import { ALL_LESSONS, COURSES_META, getLessonsByCourse } from '../data/lessons';
import { prefetchRoute } from '../lib/routePrefetch';
import { subscribeLeaderboard } from '../lib/studyService';
import type { LeaderboardEntry } from '../types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Logo } from '../components/ui/Logo';
import {
  LessonsGraphicIcon,
  NotesGraphicIcon,
  StudyGraphicIcon,
  TrophyGraphicIcon,
} from '../components/ui/PhysicsIcons';
import { UserAvatar } from '../components/ui/UserAvatar';
import { JoinLeaderboardModal } from '../components/study/JoinLeaderboardModal';
import { DeckCard } from '../components/study/DeckCard';
import heroMascotUrl from '../assets/images/isipagham_blue_logo_1795790996722.jpg';

const RANK_MEDAL_COLORS = [
  'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  'bg-stone-200 text-stone-700 dark:bg-neutral-800 dark:text-neutral-200',
  'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
];

export const HomePage: React.FC = () => {
  const { user, profile } = useAuth();
  const { openCalculator } = useCalculator();
  const {
    studySets,
    dueTodayCount,
    notifications,
    unreadCount,
    openBellWithNotification,
  } = useNotifications();
  const navigate = useNavigate();

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const sourceMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setLeaderboard([]);
      return;
    }
    return subscribeLeaderboard(setLeaderboard);
  }, [user]);

  useEffect(() => {
    if (!sourceMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (sourceMenuRef.current && !sourceMenuRef.current.contains(e.target as Node)) {
        setSourceMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSourceMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sourceMenuOpen]);

  const latestUnread = useMemo(
    () => notifications.find((n) => n.unread) || null,
    [notifications]
  );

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

  const displayName = profile?.nickname || profile?.username || 'Student';
  const topThree = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);
  const recentSets = studySets.slice(0, 6);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = promptInput.trim();
    if (!q) {
      navigate('/ai');
      return;
    }
    navigate(`/ai?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Calm Hero Prompt & Source Bar */}
      <section className="pt-1 flex flex-col items-center text-center space-y-5">
        <div className="flex flex-col sm:flex-row items-center gap-3.5">
          <div className="animate-float-gentle h-15 w-15 rounded-[20px] liquid-glass-strong flex items-center justify-center shrink-0">
            <Logo size="lg" showText={false} src={heroMascotUrl} />
          </div>
          <div className="sm:text-left space-y-0.5 min-w-0">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Kumusta, {displayName} · Grade 12 {profile?.course || 'Physics 1'}
            </p>
            <h1 className="font-display text-2xl min-[380px]:text-3xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
              What shall we study?
            </h1>
          </div>
        </div>

        {/* Clean Ask-AI + Source Import Bar */}
        <form
          onSubmit={handlePromptSubmit}
          className="w-full max-w-2xl flex items-center gap-2 relative z-30"
        >
          <div ref={sourceMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setSourceMenuOpen((o) => !o)}
              aria-expanded={sourceMenuOpen}
              aria-haspopup="menu"
              aria-label="Add study source or open tool"
              title="Add PDF, PowerPoint, Photo, Notes, or Calculator"
              className={`liquid-glass h-11 w-11 sm:h-12 sm:w-12 rounded-full text-slate-700 dark:text-slate-100 hover:-translate-y-0.5 active:scale-[0.95] inline-flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                sourceMenuOpen ? 'ring-4 ring-[#007AFF]/20 text-[#007AFF] dark:text-sky-300' : ''
              }`}
            >
              <Plus
                className={`h-5 w-5 transition-transform duration-150 ${
                  sourceMenuOpen ? 'rotate-45' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {sourceMenuOpen && (
              <div
                role="menu"
                aria-label="Study sources and tools"
                className="animate-pop origin-top-left absolute left-0 mt-2 w-60 rounded-[22px] liquid-glass-strong bg-white/95 dark:bg-neutral-900/95 border border-stone-200/90 dark:border-neutral-700/80 shadow-2xl overflow-hidden text-left z-50"
              >
                <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                  Upload &amp; Create
                </div>
                <div className="divide-y divide-stone-200/70 dark:divide-neutral-800">
                  {[
                    {
                      label: 'PDF',
                      icon: <FileText className="h-4 w-4 text-rose-500" aria-hidden="true" />,
                      onClick: () => navigate('/study?tab=materials&source=pdf'),
                    },
                    {
                      label: 'PowerPoint',
                      icon: <Presentation className="h-4 w-4 text-orange-500" aria-hidden="true" />,
                      onClick: () => navigate('/study?tab=materials&source=pptx'),
                    },
                    {
                      label: 'Word Doc',
                      icon: <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />,
                      onClick: () => navigate('/study?tab=materials&source=docx'),
                    },
                    {
                      label: 'Photo',
                      icon: <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
                      onClick: () => navigate('/study?tab=materials&source=image'),
                    },
                    {
                      label: 'Notes & Cards',
                      icon: <NotebookPen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />,
                      onClick: () => navigate('/study?tab=materials&mode=text'),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSourceMenuOpen(false);
                        item.onClick();
                      }}
                      className="w-full min-h-[42px] px-4 py-2 flex items-center justify-between gap-3 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-blue-50/75 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {item.icon}
                    </button>
                  ))}
                </div>
                <div className="px-3.5 py-2 border-t border-stone-200/70 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                  Physics Studio
                </div>
                <div className="divide-y divide-stone-200/70 dark:divide-neutral-800">
                  {[
                    {
                      label: 'DepEd Lessons',
                      icon: <BookOpen className="h-4 w-4 text-blue-700 dark:text-sky-300" aria-hidden="true" />,
                      onClick: () => navigate('/lessons'),
                    },
                    {
                      label: 'Formula Sheet',
                      icon: <Sigma className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />,
                      onClick: () => navigate('/formulas'),
                    },
                    {
                      label: 'Scientific Calculator',
                      icon: <Calculator className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
                      onClick: () => openCalculator(),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSourceMenuOpen(false);
                        item.onClick();
                      }}
                      className="w-full min-h-[42px] px-4 py-2 flex items-center justify-between gap-3 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-blue-50/75 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {item.icon}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask AI Tutor about kinematics, circuits, or your notes..."
              aria-label="Ask AI Physics Tutor a question"
              className="w-full h-11 sm:h-12 pl-4 sm:pl-5 pr-12 rounded-full liquid-glass-strong text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20"
            />
            <button
              type="submit"
              aria-label="Ask Physics Question"
              className="liquid-btn-primary absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 sm:h-9 sm:w-9 rounded-full inline-flex items-center justify-center transition-all active:scale-[0.94] cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* 3 Clean Studio Action Tiles */}
        <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
          <Link
            to="/study?tab=flashcards"
            onPointerEnter={() => prefetchRoute('/study')}
            onTouchStart={() => prefetchRoute('/study')}
            className="apple-surface group rounded-[20px] p-3.5 flex items-center gap-3 hover:-translate-y-0.5 transition-all"
          >
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0">
              <StudyGraphicIcon className="h-5.5 w-5.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300 transition-colors">
                Memorize
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {dueTodayCount > 0 ? `${dueTodayCount} cards due` : 'Active recall decks'}
              </p>
            </div>
          </Link>

          <Link
            to="/study?tab=materials"
            onPointerEnter={() => prefetchRoute('/study')}
            onTouchStart={() => prefetchRoute('/study')}
            className="apple-surface group rounded-[20px] p-3.5 flex items-center gap-3 hover:-translate-y-0.5 transition-all"
          >
            <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
              <NotesGraphicIcon className="h-5.5 w-5.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300 transition-colors">
                Add Deck
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                PDF, slides, photo, notes
              </p>
            </div>
          </Link>

          <Link
            to="/lessons"
            onPointerEnter={() => prefetchRoute('/lessons')}
            onTouchStart={() => prefetchRoute('/lessons')}
            className="apple-surface group rounded-[20px] p-3.5 flex items-center gap-3 hover:-translate-y-0.5 transition-all"
          >
            <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
              <LessonsGraphicIcon className="h-5.5 w-5.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300 transition-colors">
                Course Paths
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {completedLessons.length}/{ALL_LESSONS.length} lessons
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Slim Unread Notification Strip */}
      {latestUnread && unreadCount > 0 && (
        <button
          type="button"
          onClick={() => openBellWithNotification(latestUnread.id)}
          className="liquid-glass w-full text-left rounded-[18px] px-4 py-2.5 hover:-translate-y-0.5 transition-all flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
              <span className="text-[#007AFF] dark:text-sky-300 mr-1.5 tabular-nums">
                {unreadCount} new ·
              </span>
              {latestUnread.title}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* Mobile/Tablet Focus Strip (xl+ uses RightStudioRail) */}
      <Card className="xl:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-blue-200/80 dark:border-blue-900/60">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {todayMinutes}/{dailyGoalMinutes}m goal · {profile?.streakDays ?? 0}d streak ·{' '}
            {dueTodayCount} due · {(profile?.xp ?? 0).toLocaleString()} XP
          </p>
          <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
            {dueTodayCount > 0
              ? `${dueTodayCount} flashcards ready for review`
              : nextLesson
              ? `Next: ${nextLesson.code} ${nextLesson.title}`
              : 'Ready to study'}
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
          className="shrink-0"
        >
          <Button size="sm" icon={<ArrowRight className="h-4 w-4" />}>
            {dueTodayCount > 0 ? 'Review Due' : 'Continue'}
          </Button>
        </Link>
      </Card>

      {/* 2. My Decks Shelf (Colored Band DeckCards matching organized grid layout) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            {recentSets.length > 0 ? 'My decks' : 'Curriculum paths'}
          </h2>
          <Link
            to={recentSets.length > 0 ? '/study' : '/lessons'}
            className="text-xs sm:text-sm font-semibold text-[#007AFF] dark:text-sky-400 hover:underline"
          >
            View all
          </Link>
        </div>

        {recentSets.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {recentSets.map((set) => {
              const total = set.flashcards.length || 1;
              const now = Date.now();
              const reviewed = set.flashcards.filter(
                (c) => (c.repetitions || 0) >= 1 || (c.nextReviewAt || 0) > now
              ).length;
              const pct = Math.round((reviewed / total) * 100);

              return (
                <DeckCard
                  key={set.id}
                  title={set.title}
                  subtitle={`${set.flashcards.length} cards · ${set.course}`}
                  course={set.course}
                  progressPct={pct}
                  completed={pct >= 100 && set.flashcards.length > 0}
                  onClick={() => navigate(`/study?setId=${encodeURIComponent(set.id)}`)}
                />
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {COURSES_META.map((meta) => {
              const allInCourse = getLessonsByCourse(meta.course);
              const doneInCourse = allInCourse.filter((l) =>
                completedLessons.includes(l.id)
              ).length;
              const pct = Math.round((doneInCourse / allInCourse.length) * 100);

              return (
                <DeckCard
                  key={meta.course}
                  title={meta.course}
                  subtitle={`${allInCourse.length} lessons · ${doneInCourse} completed`}
                  course={meta.course}
                  progressPct={pct}
                  completed={doneInCourse === allInCourse.length}
                  onClick={() =>
                    navigate(`/lessons?course=${encodeURIComponent(meta.course)}`)
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Bottom Split: Physics Studio Tools + Leadership Board */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <Card className="flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
              Physics Studio Tools
            </h2>
            <Link
              to="/study?tab=interactive"
              className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline shrink-0"
            >
              Interactive Labs
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <Link
              to="/visualizer"
              onPointerEnter={() => prefetchRoute('/visualizer')}
              className="rounded-[16px] border border-stone-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:border-[#007AFF]/45 p-3 transition-all space-y-1.5 group"
            >
              <Box className="h-4.5 w-4.5 text-[#007AFF] dark:text-sky-300" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                3D Lab
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                3D sims
              </p>
            </Link>

            <Link
              to="/formulas"
              className="rounded-[16px] border border-stone-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:border-[#007AFF]/45 p-3 transition-all space-y-1.5 group"
            >
              <Sigma className="h-4.5 w-4.5 text-sky-600 dark:text-sky-300" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                Formulas
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                {ALL_LESSONS.length} equations
              </p>
            </Link>

            <button
              type="button"
              onClick={() => openCalculator()}
              className="text-left rounded-[16px] border border-stone-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:border-[#007AFF]/45 p-3 transition-all space-y-1.5 group cursor-pointer"
            >
              <Calculator className="h-4.5 w-4.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                Calculator
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                Scientific
              </p>
            </button>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrophyGraphicIcon className="h-5 w-5 shrink-0" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
                Leadership Board
              </h2>
            </div>
            <Link
              to="/study?tab=progress"
              className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline shrink-0"
            >
              Full rank
            </Link>
          </div>

          {!profile?.leaderboardJoined && (
            <div className="rounded-xl border border-blue-200/80 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/35 px-3 py-2 flex items-center justify-between gap-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                Join with your {(profile?.xp ?? 0).toLocaleString()} XP
              </p>
              <Button
                size="sm"
                icon={<Trophy className="h-3.5 w-3.5" />}
                onClick={() => setJoinModalOpen(true)}
              >
                Join
              </Button>
            </div>
          )}

          {topThree.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 py-2">
              No opted-in learners yet.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-neutral-800/80">
              {topThree.map((entry, idx) => {
                const isSelf = entry.uid === user?.uid;
                return (
                  <div
                    key={entry.uid}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-5.5 w-5.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums ${
                          RANK_MEDAL_COLORS[idx] || RANK_MEDAL_COLORS[2]
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <UserAvatar
                        name={entry.nickname}
                        avatarUrl={entry.avatarUrl}
                        size="xs"
                        tone={isSelf ? 'primary' : 'neutral'}
                      />
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-neutral-100 truncate">
                        {entry.nickname}
                        {isSelf && (
                          <span className="ml-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                            (You)
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-300 tabular-nums shrink-0">
                      {entry.xp.toLocaleString()} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {profile?.leaderboardJoined && (
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Active on Leaderboard
              </span>
            </div>
          )}
        </Card>
      </div>

      <JoinLeaderboardModal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
      />
    </div>
  );
};

export default HomePage;
