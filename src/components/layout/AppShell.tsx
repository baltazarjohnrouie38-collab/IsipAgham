import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calculator,
  CheckSquare,
  ChevronDown,
  Flame,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sigma,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCalculator } from '../../contexts/CalculatorContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useTheme } from '../../contexts/ThemeContext';
import { ALL_LESSONS } from '../../data/lessons';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { triggerIosIsland } from '../../lib/iosEffects';
import { prefetchRoute } from '../../lib/routePrefetch';
import type { PhysicsCourse } from '../../types';
import { Logo } from '../ui/Logo';
import { OfflineBanner } from '../ui/OfflineBanner';
import {
  HomeGraphicIcon,
  LessonsGraphicIcon,
  StudyGraphicIcon,
  TutorGraphicIcon,
  VisualizerGraphicIcon,
} from '../ui/PhysicsIcons';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { UserAvatar } from '../ui/UserAvatar';
import { QuickFormulasOverlay } from '../study/QuickFormulasOverlay';

interface NavItem {
  to: string;
  label: string;
  mobileLabel: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
  matchPaths?: string[];
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', mobileLabel: 'Home', icon: HomeGraphicIcon, end: true },
  {
    to: '/lessons',
    label: 'Curriculum',
    mobileLabel: 'Lessons',
    icon: LessonsGraphicIcon,
    matchPaths: ['/lessons', '/formulas'],
  },
  {
    to: '/study',
    label: 'Study Studio',
    mobileLabel: 'Study',
    icon: StudyGraphicIcon,
    matchPaths: ['/study', '/checklist'],
  },
  { to: '/visualizer', label: '3D Lab', mobileLabel: '3D Lab', icon: VisualizerGraphicIcon },
  { to: '/ai', label: 'AI Tutor', mobileLabel: 'AI Tutor', icon: TutorGraphicIcon },
];

const COURSE_SWATCH: Record<PhysicsCourse, string> = {
  'Physics 1': 'bg-[#007AFF]',
  'Physics 2': 'bg-amber-500',
  'Physics 3': 'bg-sky-400',
};

export const AppShell: React.FC = () => {
  const { profile, updateUserProfile, toggleChecklistItem, signOutUser } = useAuth();
  const {
    studySets,
    dueTodayCount,
    unreadCount,
    bellOpen,
    setBellOpen,
    selectedNotifId,
    selectNotification,
  } = useNotifications();
  const { darkMode, toggleDarkMode } = useTheme();
  const { isOpen: calculatorOpen, toggleCalculator } = useCalculator();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();
  const location = useLocation();

  const [showDeckSearch, setShowDeckSearch] = useState(false);
  const [deckQuery, setDeckQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [accountMenuCoords, setAccountMenuCoords] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const accountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const accountDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('openBell') === '1') {
      const notifParam = params.get('notif');
      navigate(
        notifParam
          ? `/notifications?notif=${encodeURIComponent(notifParam)}`
          : '/notifications',
        { replace: true }
      );
    }
  }, [location.search, navigate]);

  useEffect(() => {
    if (!bellOpen) return;
    setBellOpen(false);
    navigate(
      selectedNotifId
        ? `/notifications?notif=${encodeURIComponent(selectedNotifId)}`
        : '/notifications'
    );
  }, [bellOpen, selectedNotifId, setBellOpen, navigate]);

  const updateAccountMenuPosition = useCallback(() => {
    const trigger = accountTriggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const margin = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(256, vw - margin * 2);
    const left = Math.max(margin, Math.min(rect.right - width, vw - width - margin));
    const maxHeight = Math.max(180, vh - rect.bottom - margin - 8);
    setAccountMenuCoords({
      left,
      top: rect.bottom + 8,
      width,
      maxHeight,
    });
  }, []);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updateAccountMenuPosition();
  }, [menuOpen, updateAccountMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !menuContainerRef.current?.contains(target) &&
        !accountDropdownRef.current?.contains(target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        accountTriggerRef.current?.focus();
      }
    };
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && accountDropdownRef.current?.contains(e.target as Node)) {
        return;
      }
      updateAccountMenuPosition();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
    };
  }, [menuOpen, updateAccountMenuPosition]);

  const filteredSets = useMemo(() => {
    const q = deckQuery.trim().toLowerCase();
    if (!q) return studySets;
    return studySets.filter(
      (s) =>
        s.title.toLowerCase().includes(q) || s.course.toLowerCase().includes(q)
    );
  }, [studySets, deckQuery]);

  const handleToggleTheme = () => {
    const next = !darkMode;
    toggleDarkMode();
    triggerIosIsland({
      title: next ? 'Dark Glass' : 'Light Glass',
      subtitle: 'Appearance updated',
      tone: 'blue',
    });
    if (profile) {
      void updateUserProfile({ darkMode: next }).catch(() => undefined);
      void toggleChecklistItem('try_tts_darkmode', true).catch(() => undefined);
    }
  };

  const displayName = profile?.nickname || profile?.username || 'Student';
  const streakDays = profile?.streakDays ?? 0;
  const remindersEnabled = Boolean(profile?.notificationsEnabled);
  const isNotificationsPage = location.pathname === '/notifications';
  const currentSearchParams = new URLSearchParams(location.search);
  const activeSetId = location.pathname === '/study' ? currentSearchParams.get('setId') : null;

  const isNavItemActive = (item: NavItem, routerIsActive: boolean) => {
    if (routerIsActive) return true;
    if (!item.matchPaths) return false;
    return item.matchPaths.some((prefix) => location.pathname.startsWith(prefix));
  };

  const handleOpenNotificationsTab = () => {
    setMenuOpen(false);
    selectNotification(null);
    if (isNotificationsPage) {
      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/');
      }
      return;
    }
    navigate('/notifications');
  };

  const completedCount = (profile?.lessonsCompleted || []).length;
  const completedPct = Math.min(100, Math.round((completedCount / ALL_LESSONS.length) * 100));

  return (
    <div className="relative min-h-dvh text-slate-950 dark:text-slate-50 flex flex-col lg:flex-row">
      {/* Apple iOS System Grouped Canvas Background */}
      <div
        className="fixed inset-0 z-0 pointer-events-none select-none ios-app-canvas"
        aria-hidden="true"
      />

      {/* Desktop Left Liquid Glass Navigation Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-4 lg:left-4 liquid-glass-strong rounded-[28px] z-30 overflow-hidden">
        <div className="h-16 px-5 flex items-center justify-between shrink-0">
          <NavLink to="/" className="inline-flex items-center focus-visible:outline-none">
            <Logo size="sm" />
          </NavLink>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {profile?.course || 'Physics 1'}
          </span>
        </div>

        {/* 5 Clean Primary Destinations + 1 Create Action + Grouped Tools */}
        <div className="px-3 space-y-3.5">
          <nav className="space-y-1" aria-label="Main navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onPointerEnter={() => prefetchRoute(item.to)}
                  onTouchStart={() => prefetchRoute(item.to)}
                  className={({ isActive }) => {
                    const active = isNavItemActive(item, isActive);
                    return `group flex items-center gap-3 px-3 min-h-[42px] rounded-[16px] text-sm font-semibold transition-colors duration-100 whitespace-nowrap ${
                      active
                        ? 'liquid-lens-active'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/55 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
                    }`;
                  }}
                >
                  <span className="h-7 w-7 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-100 group-hover:scale-105">
                    <Icon className="h-5.5 w-5.5" />
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="space-y-2 pt-0.5">
            <Link
              to="/study?tab=materials"
              className="liquid-btn-primary w-full min-h-[42px] px-4 rounded-full text-sm font-semibold flex items-center justify-center gap-2 transition-transform duration-200 [transition-timing-function:cubic-bezier(0.22,1.25,0.36,1)] active:scale-[0.96]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>New Study Set</span>
            </Link>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleCalculator}
                aria-label="Open Personal Physics Calculator"
                className={`min-h-[36px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  calculatorOpen
                    ? 'liquid-lens-active'
                    : 'liquid-btn-outline text-slate-700 dark:text-slate-200'
                }`}
              >
                <Calculator className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Calculator</span>
              </button>
              <button
                type="button"
                onClick={() => setFormulasOpen(true)}
                aria-label="Open Quick Formulas overlay"
                className={`min-h-[36px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  formulasOpen || location.pathname === '/formulas'
                    ? 'liquid-lens-active'
                    : 'liquid-btn-outline text-slate-700 dark:text-slate-200'
                }`}
              >
                <Sigma className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Formulas</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Saved Study Sets Quick-Jump List */}
        <div className="mt-4 pt-3.5 border-t border-slate-900/10 dark:border-white/10 flex-1 flex flex-col min-h-0 px-3">
          <div className="flex items-center justify-between px-2 mb-1.5">
            <Link
              to="/study?tab=flashcards&view=sets"
              className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#007AFF] dark:hover:text-sky-300 transition-colors"
            >
              Saved Study Sets
            </Link>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Search study sets"
                onClick={() => {
                  setShowDeckSearch((v) => !v);
                  if (showDeckSearch) setDeckQuery('');
                }}
                className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                {showDeckSearch ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
              </button>
              <Link
                to="/study?tab=materials"
                aria-label="Create new study set"
                className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {showDeckSearch && (
            <div className="px-1 mb-2">
              <input
                type="search"
                value={deckQuery}
                onChange={(e) => setDeckQuery(e.target.value)}
                placeholder="Filter sets..."
                aria-label="Filter study sets"
                className="w-full h-8 rounded-full border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-950/60 px-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-0.5 pb-2 pr-0.5">
            {filteredSets.length === 0 ? (
              <div className="px-2 py-2.5 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <p>
                  {studySets.length === 0
                    ? 'No study sets yet. Upload notes or open a DepEd lesson.'
                    : 'No matching study sets.'}
                </p>
              </div>
            ) : (
              filteredSets.map((set) => {
                const isSelected = activeSetId === set.id;
                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() =>
                      navigate(`/study?tab=flashcards&setId=${encodeURIComponent(set.id)}`)
                    }
                    title={`${set.title} (${set.course})`}
                    className={`w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#007AFF]/12 dark:bg-sky-400/18 text-slate-950 dark:text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${COURSE_SWATCH[set.course] || 'bg-[#007AFF]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{set.title}</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Quiet Curriculum Progress Footer */}
          <Link
            to="/lessons"
            className="mb-3 px-3 py-2.5 rounded-[18px] bg-white/55 dark:bg-white/6 border border-white/75 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/10 transition-colors space-y-1.5 shrink-0 block"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Curriculum</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {completedCount}/{ALL_LESSONS.length} · {completedPct}%
              </span>
            </div>
            <div className="liquid-progress-track h-1.5 w-full overflow-hidden">
              <div
                className={`liquid-progress-fill h-full w-full transition-transform duration-500 ease-out origin-left ${
                  completedPct > 0 ? 'liquid-progress-animated' : ''
                }`}
                style={{ transform: `scaleX(${completedPct / 100})` }}
              />
            </div>
          </Link>
        </div>
      </aside>

      {/* Mobile & Tablet Fixed Floating Top Bar */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-30 pointer-events-none">
        <OfflineBanner
          className="pointer-events-auto"
          onBrowseOffline={() => navigate('/lessons')}
        />
        <header className="pointer-events-auto mt-[max(0.5rem,env(safe-area-inset-top))] mx-3 sm:mx-6 md:mx-auto md:w-[calc(100%-3rem)] max-w-5xl overflow-hidden h-12 sm:h-13 liquid-glass rounded-full pl-2.5 pr-2 sm:px-3.5 flex items-center justify-between gap-2">
          <NavLink to="/" className="inline-flex items-center focus-visible:outline-none shrink-0 min-w-0">
            <Logo
              size="sm"
              className="gap-1.5 min-[380px]:gap-2 [&_svg]:h-7 [&_svg]:w-7 min-[380px]:[&_svg]:h-8 min-[380px]:[&_svg]:w-8 [&_span]:text-[13px] min-[380px]:[&_span]:text-[15px]"
            />
          </NavLink>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleCalculator}
              aria-label="Open Personal Physics Calculator"
              title="Calculator"
              className={`h-8 w-8 min-[380px]:h-9 min-[380px]:w-9 inline-flex items-center justify-center rounded-full border transition-all cursor-pointer shrink-0 ${
                calculatorOpen
                  ? 'liquid-lens-active'
                  : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleOpenNotificationsTab}
              aria-label={`Notifications (${unreadCount} unread)`}
              className={`relative h-8 w-8 min-[380px]:h-9 min-[380px]:w-9 inline-flex items-center justify-center rounded-full border transition-all cursor-pointer shrink-0 ${
                isNotificationsPage
                  ? 'liquid-lens-active'
                  : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF3B30] text-white text-[9px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : remindersEnabled ? (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#007AFF] dark:bg-sky-400" />
              ) : null}
            </button>
            <button
              type="button"
              data-sound="toggle"
              onClick={handleToggleTheme}
              aria-label={darkMode ? 'Switch to light glass' : 'Switch to dark glass'}
              className="h-8 w-8 min-[380px]:h-9 min-[380px]:w-9 inline-flex items-center justify-center rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200 transition-transform active:scale-90 cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/profile"
              aria-label="Open Profile & Settings"
              className="rounded-full shrink-0 inline-flex items-center justify-center ring-2 ring-white/90 dark:ring-white/25 shadow-xs transition-transform active:scale-95"
            >
              <UserAvatar
                name={displayName}
                avatarUrl={profile?.avatarUrl}
                size="sm"
                className="!h-8 !w-8 min-[380px]:!h-9 min-[380px]:!w-9"
              />
            </Link>
          </div>
        </header>
      </div>

      {/* Right Workspace Column */}
      <div className="relative z-10 flex-1 lg:pl-76 flex flex-col min-w-0">
        {/* Desktop Quiet Utility Strip (sticky in flow so it never overlaps PageHeader) */}
        <div className="hidden lg:flex lg:flex-col sticky top-0 z-40 backdrop-blur-md bg-[#F2F2F7]/75 dark:bg-[#050B16]/75">
          <OfflineBanner onBrowseOffline={() => navigate('/lessons')} />
          <header className="flex items-center justify-end gap-2.5 px-8 pt-4 pb-2.5">
            <Link
              to="/study?tab=schedule"
              title="Streak, due cards, and XP"
              className="liquid-glass h-10 px-4 rounded-full inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:-translate-y-0.5 transition-all tabular-nums"
            >
              <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
              <span>{streakDays}d</span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span className="text-[#007AFF] dark:text-sky-400 font-bold">{dueTodayCount} due</span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span>{(profile?.xp ?? 0).toLocaleString()} XP</span>
            </Link>

            <button
              type="button"
              onClick={handleOpenNotificationsTab}
              aria-label={`Notifications (${unreadCount} unread)`}
              title={
                unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                  : 'Notifications & reminders'
              }
              className={`relative h-10 w-10 rounded-full inline-flex items-center justify-center hover:-translate-y-0.5 transition-all cursor-pointer ${
                isNotificationsPage
                  ? 'liquid-lens-active'
                  : 'liquid-glass text-slate-700 dark:text-slate-100'
              }`}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF3B30] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : remindersEnabled ? (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#007AFF] dark:bg-sky-400" />
              ) : null}
            </button>

            {/* User Avatar & Consolidated Account Dropdown */}
            <div className="relative" ref={menuContainerRef}>
              <button
                ref={accountTriggerRef}
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  setMenuOpen((o) => !o);
                }}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="liquid-glass h-10 pl-1.5 pr-3 rounded-full inline-flex items-center gap-2 hover:-translate-y-0.5 transition-all cursor-pointer max-w-[190px]"
              >
                <UserAvatar
                  name={displayName}
                  avatarUrl={profile?.avatarUrl}
                  size="xs"
                  className="ring-1 ring-slate-900/10 dark:ring-white/25"
                />
                <span className="hidden xl:inline text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300 shrink-0" aria-hidden="true" />
              </button>

              {menuOpen &&
                accountMenuCoords &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={accountDropdownRef}
                    role="menu"
                    aria-label="Account menu"
                    style={{
                      position: 'fixed',
                      left: `${accountMenuCoords.left}px`,
                      top: `${accountMenuCoords.top}px`,
                      width: `${accountMenuCoords.width}px`,
                      maxHeight: `${accountMenuCoords.maxHeight}px`,
                      zIndex: 9999,
                    }}
                    className="animate-pop origin-top-right rounded-[24px] bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 overflow-y-auto overscroll-contain shadow-2xl"
                  >
                    <div className="px-4 py-3 border-b border-slate-900/10 dark:border-white/10">
                      <p className="text-xs font-bold text-slate-950 dark:text-white truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Grade 12 · {profile?.course || 'Physics 1'}
                      </p>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-[14px] text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
                      >
                        <span>Profile &amp; Course</span>
                        <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/profile?tab=reminders"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-[14px] text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
                      >
                        <span>Reminder Settings</span>
                        <Settings className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/checklist"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-[14px] text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
                      >
                        <span>Study Week Checklist</span>
                        <CheckSquare className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleToggleTheme();
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-[14px] text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                        {darkMode ? (
                          <Sun className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        ) : (
                          <Moon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                      <div className="px-2 pt-1">
                        <PWAInstallButton compact />
                      </div>
                    </div>

                    <div className="p-1.5 pt-0">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOutUser();
                        }}
                        className="liquid-btn-secondary w-full flex items-center justify-between px-3.5 py-2.5 rounded-[16px] text-sm font-semibold transition-all cursor-pointer"
                      >
                        <span>Sign Out</span>
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          </header>
        </div>

        {/* Main Content Viewport */}
        <main
          className={`flex-1 min-w-0 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-12 ${
            isOnline
              ? 'pt-[calc(4.35rem+env(safe-area-inset-top))] sm:pt-[calc(4.5rem+env(safe-area-inset-top))] lg:pt-1'
              : 'pt-[calc(7.75rem+env(safe-area-inset-top))] sm:pt-[calc(7.5rem+env(safe-area-inset-top))] lg:pt-2'
          }`}
        >
          <div className="w-full max-w-5xl mx-auto px-3.5 sm:px-6 lg:px-8 py-3 sm:py-4">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile & Tablet Floating Curved Liquid Glass Navigator */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-[max(0.625rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-6 mx-auto max-w-lg z-30 liquid-dock rounded-full"
      >
        <div className="grid grid-cols-5 h-[56px] sm:h-[60px] p-1.5 gap-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onPointerEnter={() => prefetchRoute(item.to)}
                onTouchStart={() => prefetchRoute(item.to)}
                className={({ isActive }) => {
                  const active = isNavItemActive(item, isActive);
                  return `group flex flex-col items-center justify-center gap-0.5 rounded-full min-h-[44px] min-w-0 text-[10px] font-semibold transition-[background-color,color,transform] duration-100 active:scale-[0.94] ${
                    active
                      ? 'liquid-lens-active'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                  }`;
                }}
              >
                <Icon className="h-5 w-5 shrink-0 transition-transform duration-100 group-active:scale-90" />
                <span className="truncate max-w-full px-1 leading-tight">{item.mobileLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
      <QuickFormulasOverlay
        open={formulasOpen}
        onClose={() => setFormulasOpen(false)}
      />
    </div>
  );
};
