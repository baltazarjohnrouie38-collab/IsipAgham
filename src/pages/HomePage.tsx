import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Box,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Layers,
  NotebookPen,
  Plus,
  Presentation,
  Send,
  Sigma,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth, getLocalDateKey } from '../contexts/AuthContext';
import { useCalculator } from '../contexts/CalculatorContext';
import { useNotifications } from '../contexts/NotificationContext';
import { ALL_LESSONS } from '../data/lessons';
import { prefetchRoute } from '../lib/routePrefetch';
import { isStrugglingCard, subscribeLeaderboard } from '../lib/studyService';
import type { LeaderboardEntry, PhysicsCourse } from '../types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { MathInline } from '../components/ui/MathText';
import { TrophyGraphicIcon } from '../components/ui/PhysicsIcons';
import { UserAvatar } from '../components/ui/UserAvatar';
import { JoinLeaderboardModal } from '../components/study/JoinLeaderboardModal';

const DAY_MS = 24 * 60 * 60 * 1000;

const RING_ACCENT: Record<string, string> = {
  'Physics 1': 'text-blue-600 dark:text-blue-400',
  'Physics 2': 'text-amber-500 dark:text-amber-400',
  'Physics 3': 'text-sky-600 dark:text-sky-400',
};

const RANK_MEDAL_COLORS = [
  'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  'bg-stone-200 text-stone-700 dark:bg-neutral-800 dark:text-neutral-200',
  'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
];

const COURSE_SPARK_PROMPTS: Record<
  PhysicsCourse,
  Array<{ label: string; question: string }>
> = {
  'Physics 1': [
    {
      label: 'Projectile Motion',
      question:
        'How do I find maximum height and horizontal range for a projectile launched at an angle?',
    },
    {
      label: "Newton's Laws",
      question:
        "Show me how to draw a free-body diagram and solve Newton's 2nd Law on an incline.",
    },
  ],
  'Physics 2': [
    {
      label: "Bernoulli's Law",
      question:
        "Explain Bernoulli's principle in fluid flow with a step-by-step pipe pressure example.",
    },
    {
      label: 'Buoyancy & Archimedes',
      question:
        'How do I compute buoyant force and determine if an object floats or sinks?',
    },
  ],
  'Physics 3': [
    {
      label: "Ohm's Law & Circuits",
      question:
        'Compare equivalent resistance and current in series vs. parallel DC circuits.',
    },
    {
      label: "Faraday's Induction",
      question:
        "Explain Faraday's and Lenz's laws when magnetic flux changes inside a coil.",
    },
  ],
};

const EMBLEM_SURPRISE_PROMPTS = [
  'Why does a spinning ice skater rotate faster when pulling their arms inward?',
  "How does Pascal's principle allow a small hydraulic piston to lift a heavy car?",
  'Why do transformers require alternating current instead of steady DC?',
  'Explain why orbital velocity depends on planet mass and radius, not satellite mass.',
];

const ProgressRing: React.FC<{ percent: number; colorClass: string; size?: 'md' | 'lg' }> = ({
  percent,
  colorClass,
  size = 'md',
}) => {
  const r = size === 'lg' ? 24 : 18;
  const vb = size === 'lg' ? 56 : 44;
  const cx = vb / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${
        size === 'lg' ? 'h-16 w-16' : 'h-12 w-12'
      }`}
    >
      <svg
        className={`${size === 'lg' ? 'h-16 w-16' : 'h-12 w-12'} -rotate-90`}
        viewBox={`0 0 ${vb} ${vb}`}
        aria-hidden="true"
      >
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={size === 'lg' ? '4.5' : '3.5'}
          className="text-stone-200 dark:text-neutral-800"
        />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={size === 'lg' ? '4.5' : '3.5'}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className={`${colorClass} transition-[stroke-dashoffset] duration-700 ease-out`}
        />
      </svg>
      <span
        className={`absolute font-bold text-slate-800 dark:text-neutral-100 tabular-nums ${
          size === 'lg' ? 'text-xs' : 'text-[10px]'
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
};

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
  const location = useLocation();

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const [sparkIndex, setSparkIndex] = useState(0);
  const [libraryTab, setLibraryTab] = useState<'sets' | 'lessons'>(
    studySets.length > 0 ? 'sets' : 'lessons'
  );
  const [sourceMenuCoords, setSourceMenuCoords] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);
  const libraryInitRef = useRef(false);
  const sourceMenuRef = useRef<HTMLDivElement | null>(null);
  const sourceTriggerRef = useRef<HTMLButtonElement | null>(null);
  const sourceDropdownRef = useRef<HTMLDivElement | null>(null);
  const promptInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!libraryInitRef.current && studySets.length > 0) {
      setLibraryTab('sets');
      libraryInitRef.current = true;
    }
  }, [studySets.length]);

  useEffect(() => {
    if (!user) {
      setLeaderboard([]);
      return;
    }
    return subscribeLeaderboard(setLeaderboard);
  }, [user]);

  const updateSourceMenuPosition = useCallback(() => {
    const trigger = sourceTriggerRef.current;
    if (!trigger || typeof window === 'undefined') return;

    const rect = trigger.getBoundingClientRect();
    const margin = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(252, Math.max(200, vw - margin * 2));
    const left = Math.max(margin, Math.min(rect.left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const preferTop = spaceBelow < 260 && spaceAbove > spaceBelow;

    if (preferTop) {
      setSourceMenuCoords({
        left,
        width,
        bottom: vh - rect.top + 8,
        maxHeight: Math.max(180, Math.min(440, spaceAbove - 8)),
        placement: 'top',
      });
    } else {
      setSourceMenuCoords({
        left,
        width,
        top: rect.bottom + 8,
        maxHeight: Math.max(180, Math.min(440, spaceBelow - 8)),
        placement: 'bottom',
      });
    }
  }, []);

  useEffect(() => {
    setSourceMenuOpen(false);
  }, [location.pathname, location.search]);

  useLayoutEffect(() => {
    if (!sourceMenuOpen) return;
    updateSourceMenuPosition();
  }, [sourceMenuOpen, updateSourceMenuPosition]);

  useEffect(() => {
    if (!sourceMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !sourceMenuRef.current?.contains(target) &&
        !sourceDropdownRef.current?.contains(target)
      ) {
        setSourceMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSourceMenuOpen(false);
        sourceTriggerRef.current?.focus();
      }
    };
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && sourceDropdownRef.current?.contains(e.target as Node)) {
        return;
      }
      updateSourceMenuPosition();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
    };
  }, [sourceMenuOpen, updateSourceMenuPosition]);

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
  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100));

  // SM-2 Radar summary across all decks
  const sm2Radar = useMemo(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const endTodayMs = endOfToday.getTime();
    const endWeekMs = endTodayMs + 7 * DAY_MS;

    let dueNow = 0;
    let upcomingWeek = 0;
    let mature = 0;
    let total = 0;

    for (const set of studySets) {
      for (const c of set.flashcards) {
        total += 1;
        if (c.nextReviewAt <= endTodayMs || isStrugglingCard(c)) {
          dueNow += 1;
        } else if (c.nextReviewAt <= endWeekMs) {
          upcomingWeek += 1;
        }
        if ((c.intervalDays || 0) >= 15) {
          mature += 1;
        }
      }
    }
    return { dueNow, upcomingWeek, mature, total };
  }, [studySets]);

  const displayName = profile?.nickname || profile?.username || 'Student';
  const topThree = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);
  const recentSets = studySets.slice(0, 4);
  const suggestedLessons = useMemo(() => {
    const done = new Set(completedLessons);
    const unfinished = ALL_LESSONS.filter((l) => !done.has(l.id)).slice(0, 4);
    return unfinished.length > 0 ? unfinished : ALL_LESSONS.slice(0, 4);
  }, [completedLessons]);

  const activeCourse = profile?.course || 'Physics 1';
  const courseSparks = COURSE_SPARK_PROMPTS[activeCourse] || COURSE_SPARK_PROMPTS['Physics 1'];
  const streakCount = profile?.streakDays ?? 0;

  const heroHeadline =
    completedLessons.length >= ALL_LESSONS.length
      ? `All ${ALL_LESSONS.length} Physics lessons conquered, ${displayName}!`
      : streakCount >= 3
        ? `${streakCount}-day streak — keep crushing ${activeCourse}, ${displayName}!`
        : dueTodayCount > 0
          ? `Level up today — ${dueTodayCount} card${dueTodayCount === 1 ? '' : 's'} ready, ${displayName}!`
          : `Crack your next ${activeCourse} breakthrough, ${displayName}!`;

  const handleEmblemSpark = () => {
    const nextPrompt =
      EMBLEM_SURPRISE_PROMPTS[sparkIndex % EMBLEM_SURPRISE_PROMPTS.length];
    setSparkIndex((i) => i + 1);
    setPromptInput(nextPrompt);
    promptInputRef.current?.focus();
  };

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
    <div className="space-y-6 sm:space-y-7">
      {/* 1. Centered Peabody Prompt Hero */}
      <section className="relative pt-2 sm:pt-4 pb-1 space-y-5 sm:space-y-6 animate-enter">
        <div className="flex items-center justify-center gap-3.5 sm:gap-4 max-w-2xl mx-auto">
          <button
            type="button"
            onClick={handleEmblemSpark}
            title="Tap for a Physics curiosity prompt"
            aria-label="Fill a sample Physics question into the tutor prompt"
            className="group p-1 rounded-[18px] bg-white/95 dark:bg-neutral-900 border border-slate-200/75 dark:border-white/12 shadow-sm hover:shadow-md hover:scale-105 hover:-rotate-2 active:scale-95 transition-all duration-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            <img
              src={`${import.meta.env.BASE_URL}isipagham-icon-192.png`}
              alt="IsipAgham Mr. Peabody emblem"
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-[14px] object-cover block"
              draggable={false}
            />
          </button>
          <div className="min-w-0 text-left">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
              Grade 12 {activeCourse} · {completedLessons.length}/{ALL_LESSONS.length} mastered ·{' '}
              {streakCount}d streak · {(profile?.xp ?? 0).toLocaleString()} XP
            </p>
            <h1 className="font-display text-2xl min-[380px]:text-[28px] sm:text-[32px] font-extrabold tracking-tight leading-tight text-slate-950 dark:text-white text-balance">
              {heroHeadline}
            </h1>
          </div>
        </div>

        {/* AI Ask & Material Import Pill Bar */}
        <form
          onSubmit={handlePromptSubmit}
          className="w-full max-w-2xl mx-auto flex items-center gap-2.5 relative z-30"
        >
          <div ref={sourceMenuRef} className="relative shrink-0">
            <button
              ref={sourceTriggerRef}
              type="button"
              onClick={() => setSourceMenuOpen((o) => !o)}
              aria-expanded={sourceMenuOpen}
              aria-haspopup="menu"
              aria-label="Add study source or open Physics tool"
              title="Add PDF, PowerPoint, Photo, Notes, or Calculator"
              className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-white/95 dark:bg-neutral-900/95 border border-slate-200/80 dark:border-white/15 shadow-sm text-slate-700 dark:text-slate-100 hover:-translate-y-0.5 active:scale-[0.95] inline-flex items-center justify-center shrink-0 transition-all cursor-pointer ${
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

            {sourceMenuOpen &&
              sourceMenuCoords &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={sourceDropdownRef}
                  role="menu"
                  aria-label="Study sources and tools"
                  style={{
                    position: 'fixed',
                    left: `${sourceMenuCoords.left}px`,
                    width: `${sourceMenuCoords.width}px`,
                    top: sourceMenuCoords.top !== undefined ? `${sourceMenuCoords.top}px` : undefined,
                    bottom:
                      sourceMenuCoords.bottom !== undefined ? `${sourceMenuCoords.bottom}px` : undefined,
                    maxHeight: `${sourceMenuCoords.maxHeight}px`,
                    zIndex: 9999,
                  }}
                  className={`animate-pop ${
                    sourceMenuCoords.placement === 'top' ? 'origin-bottom-left' : 'origin-top-left'
                  } rounded-[22px] bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 shadow-2xl overflow-y-auto overscroll-contain text-left`}
                >
                  <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                    Import Notes &amp; Docs
                  </div>
                  <div className="divide-y divide-stone-200/70 dark:divide-neutral-800">
                    {[
                      {
                        label: 'PDF Document',
                        icon: <FileText className="h-4 w-4 text-rose-500" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=materials&source=pdf'),
                      },
                      {
                        label: 'PowerPoint Slides',
                        icon: <Presentation className="h-4 w-4 text-orange-500" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=materials&source=pptx'),
                      },
                      {
                        label: 'Word Document',
                        icon: <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=materials&source=docx'),
                      },
                      {
                        label: 'Photo of Notes',
                        icon: <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=materials&source=image'),
                      },
                      {
                        label: 'Paste Notes',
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
                    Physics Observatory
                  </div>
                  <div className="divide-y divide-stone-200/70 dark:divide-neutral-800">
                    {[
                      {
                        label: 'DepEd Curriculum',
                        icon: <BookOpen className="h-4 w-4 text-blue-700 dark:text-sky-300" aria-hidden="true" />,
                        onClick: () => navigate('/lessons'),
                      },
                      {
                        label: 'Saved Study Sets',
                        icon: <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=flashcards&view=sets'),
                      },
                      {
                        label: 'Spaced-Repetition Schedule',
                        icon: <CalendarClock className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=schedule'),
                      },
                      {
                        label: 'Pomodoro Timer',
                        icon: <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=timer'),
                      },
                      {
                        label: 'Progress Dashboard & Leaderboard',
                        icon: <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400" aria-hidden="true" />,
                        onClick: () => navigate('/study?tab=progress'),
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
                </div>,
                document.body
              )}
          </div>

          <div className="relative flex-1 min-w-0">
            <input
              ref={promptInputRef}
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask any Physics 1–3 problem, derivation, or concept..."
              aria-label="Ask AI Physics Tutor a question"
              className="w-full h-11 sm:h-12 pl-4 sm:pl-5 pr-12 rounded-full border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-neutral-900/95 shadow-sm text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20"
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

        {/* Interactive Physics Sparks & Direct Actions */}
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2">
          {courseSparks.map((spark, idx) => (
            <button
              key={spark.label}
              type="button"
              onClick={() => navigate(`/ai?q=${encodeURIComponent(spark.question)}`)}
              style={{ '--stagger-index': idx } as React.CSSProperties}
              className="ios-stagger-item ios-interactive-card liquid-glass min-h-[36px] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-[#007AFF] dark:hover:text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>{spark.label}</span>
            </button>
          ))}

          {nextLesson && (
            <Link
              to={`/lessons/${nextLesson.id}`}
              onPointerEnter={() => prefetchRoute(`/lessons/${nextLesson.id}`)}
              style={{ '--stagger-index': 2 } as React.CSSProperties}
              className="ios-stagger-item ios-interactive-card liquid-glass min-h-[36px] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-[#007AFF] dark:hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Next: {nextLesson.code}</span>
            </Link>
          )}

          <Link
            to="/visualizer"
            onPointerEnter={() => prefetchRoute('/visualizer')}
            style={{ '--stagger-index': 3 } as React.CSSProperties}
            className="ios-stagger-item ios-interactive-card liquid-glass min-h-[36px] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-[#007AFF] dark:hover:text-sky-300 whitespace-nowrap shrink-0"
          >
            <Box className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>Launch 3D Lab</span>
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
              <MathInline text={latestUnread.title} />
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* 2. Observatory Focus & SM-2 Horizon Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card
          style={{ '--stagger-index': 1 } as React.CSSProperties}
          className="ios-stagger-item lg:col-span-7 flex flex-col justify-between gap-5 border-blue-200/80 dark:border-blue-900/60"
        >
          <div className="flex items-start gap-4">
            <ProgressRing
              size="lg"
              percent={goalPct}
              colorClass={RING_ACCENT[profile?.course || 'Physics 1'] || 'text-blue-600'}
            />
            <div className="min-w-0 flex-1 space-y-1 text-left">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{todayMinutes}/{dailyGoalMinutes}m goal</span>
                <span aria-hidden="true">·</span>
                <span>{profile?.streakDays ?? 0}d streak</span>
                <span aria-hidden="true">·</span>
                <span>{completedLessons.length}/{ALL_LESSONS.length} lessons</span>
                <span aria-hidden="true">·</span>
                <span>{(profile?.xp ?? 0).toLocaleString()} XP</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug break-words">
                {nextLesson ? (
                  <>
                    {nextLesson.code} <MathInline text={nextLesson.title} />
                  </>
                ) : (
                  'All DepEd Physics lessons completed'
                )}
              </h2>
              {nextLesson && (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                  <MathInline text={nextLesson.objective} />
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100 dark:border-neutral-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {nextLesson && (
                <Link to={`/lessons/${nextLesson.id}`}>
                  <Button size="sm" icon={<ArrowRight className="h-4 w-4" />}>
                    Continue Lesson
                  </Button>
                </Link>
              )}
              <Link to="/study?tab=timer">
                <Button variant="outline" size="sm" icon={<Clock className="h-4 w-4" />}>
                  Pomodoro Timer
                </Button>
              </Link>
            </div>
            <Link
              to="/lessons"
              className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              All {ALL_LESSONS.length} Lessons
            </Link>
          </div>
        </Card>

        {/* Right Spotlight: SM-2 Review Radar + Studio Shortcuts */}
        <Card
          style={{ '--stagger-index': 2 } as React.CSSProperties}
          className="ios-stagger-item lg:col-span-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4.5 w-4.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Spaced-Repetition Schedule
              </h2>
            </div>
            <Link
              to="/study?tab=schedule"
              className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline shrink-0"
            >
              Schedule
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center py-2 border-y border-stone-100 dark:border-neutral-800/80">
            <div>
              <p className="font-display text-xl font-bold text-[#007AFF] dark:text-sky-300 tabular-nums">
                {sm2Radar.dueNow}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Due Today
              </p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {sm2Radar.upcomingWeek}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Next 7 Days
              </p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {sm2Radar.mature}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                15d+ Mature
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Link to="/visualizer" className="hover:text-[#007AFF] inline-flex items-center gap-1">
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                3D Lab
              </Link>
              <Link to="/formulas" className="hover:text-[#007AFF] inline-flex items-center gap-1">
                <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
                Formulas
              </Link>
              <button
                type="button"
                onClick={() => openCalculator()}
                className="hover:text-[#007AFF] inline-flex items-center gap-1 cursor-pointer"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                Calc
              </button>
            </div>

            <Link to={sm2Radar.dueNow > 0 ? '/study?tab=flashcards' : '/study?tab=schedule'}>
              <Button size="sm" variant={sm2Radar.dueNow > 0 ? 'primary' : 'outline'}>
                {sm2Radar.dueNow > 0 ? `Review (${sm2Radar.dueNow})` : 'View Horizon'}
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* 3. Library Workspace & Leadership Board Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card
          style={{ '--stagger-index': 3 } as React.CSSProperties}
          className="ios-stagger-item lg:col-span-7 flex flex-col justify-between gap-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Jump Back In
              </h2>
              <Link
                to={libraryTab === 'sets' ? '/study?tab=flashcards&view=sets' : '/lessons'}
                className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline shrink-0"
              >
                View all
              </Link>
            </div>

            <div className="inline-flex items-center p-1 rounded-full bg-stone-100 dark:bg-neutral-800 text-xs font-semibold max-w-full overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setLibraryTab('sets')}
                className={`px-3 py-1 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  libraryTab === 'sets'
                    ? 'bg-white dark:bg-neutral-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Saved Study Sets ({studySets.length})
              </button>
              <button
                type="button"
                onClick={() => setLibraryTab('lessons')}
                className={`px-3 py-1 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  libraryTab === 'lessons'
                    ? 'bg-white dark:bg-neutral-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                DepEd Modules
              </button>
            </div>
          </div>

          {libraryTab === 'sets' ? (
            recentSets.length > 0 ? (
              <div className="divide-y divide-stone-100 dark:divide-neutral-800">
                {recentSets.map((set) => {
                  const total = set.flashcards.length || 1;
                  const now = Date.now();
                  const reviewed = set.flashcards.filter(
                    (c) => (c.repetitions || 0) >= 1 || (c.nextReviewAt || 0) > now
                  ).length;
                  const pct = Math.round((reviewed / total) * 100);
                  return (
                    <Link
                      key={set.id}
                      to={`/study?tab=flashcards&setId=${encodeURIComponent(set.id)}`}
                      className="py-2.5 flex items-center justify-between gap-3 group hover:bg-blue-50/40 dark:hover:bg-white/4 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProgressRing
                          percent={pct}
                          colorClass={RING_ACCENT[set.course] || 'text-blue-600'}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-[#007AFF] dark:group-hover:text-sky-300">
                            {set.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {set.course} · {set.flashcards.length} cards · {set.quizQuestions.length} quiz items
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 text-slate-400 group-hover:text-[#007AFF] shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No personal study sets yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload your lecture notes, PDF, or photo to build flashcards &amp; quizzes automatically.
                </p>
                <div className="pt-1">
                  <Link to="/study?tab=materials">
                    <Button size="sm" icon={<Plus className="h-4 w-4" />}>
                      Create Study Set
                    </Button>
                  </Link>
                </div>
              </div>
            )
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-neutral-800">
              {suggestedLessons.map((lessonItem) => {
                const done = completedLessons.includes(lessonItem.id);
                return (
                  <Link
                    key={lessonItem.id}
                    to={`/lessons/${lessonItem.id}`}
                    className="py-2.5 flex items-center justify-between gap-3 group hover:bg-blue-50/40 dark:hover:bg-white/4 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#007AFF] dark:text-sky-300 flex items-center justify-center shrink-0 font-display text-xs font-bold tabular-nums">
                        {lessonItem.code}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-[#007AFF] dark:group-hover:text-sky-300">
                          <MathInline text={lessonItem.title} />
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {lessonItem.course} · {done ? 'Completed' : 'DepEd lesson & quiz'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 group-hover:text-[#007AFF] shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card
          style={{ '--stagger-index': 4 } as React.CSSProperties}
          className="ios-stagger-item lg:col-span-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrophyGraphicIcon className="h-5 w-5 shrink-0" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
                Leaderboard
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
            <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 py-3">
              No opted-in learners yet.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-neutral-800/80">
              {topThree.map((entry, idx) => {
                const isSelf = entry.uid === user?.uid;
                return (
                  <div
                    key={entry.uid}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-6 w-6 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums ${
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

          {profile?.leaderboardJoined ? (
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Active on Leaderboard
              </span>
              <Link
                to="/study?tab=progress"
                className="text-blue-700 dark:text-blue-400 hover:underline"
              >
                Rankings
              </Link>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              Opt-in only · Usernames &amp; XP only (RA 10173 compliant)
            </p>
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
