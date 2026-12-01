import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ArrowLeft, Moon, Sigma, Sun } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { IosAuthTransition } from './components/ui/IosAuthTransition';
import { IosDynamicIsland } from './components/ui/IosDynamicIsland';
import { IosLaunchEffect } from './components/ui/IosLaunchEffect';
import { Logo } from './components/ui/Logo';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { PageSkeleton } from './components/ui/Skeleton';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useIosInteractiveEffects } from './lib/iosEffects';
import { useGlobalClickSound } from './lib/sound';
import { AuthPage } from './pages/AuthPage';

const loadLessonsPage = () => import('./pages/LessonsPage');
const loadLessonDetailPage = () => import('./pages/LessonDetailPage');
const loadFormulasPage = () => import('./pages/FormulasPage');

const HomePage = lazy(() => import('./pages/HomePage'));
const LessonsPage = lazy(loadLessonsPage);
const LessonDetailPage = lazy(loadLessonDetailPage);
const FormulasPage = lazy(loadFormulasPage);
const StudyPage = lazy(() => import('./pages/StudyPage'));
const VisualizerPage = lazy(() => import('./pages/VisualizerPage'));
const AiTutorPage = lazy(() => import('./pages/AiTutorPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ChecklistPage = lazy(() => import('./pages/ChecklistPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

const OfflineGuestLessonShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { darkMode, toggleDarkMode } = useTheme();
  const isOnline = useOnlineStatus();

  return (
    <div className="relative min-h-dvh text-slate-950 dark:text-slate-50 flex flex-col">
      <div
        className="fixed inset-0 z-0 pointer-events-none select-none ios-app-canvas"
        aria-hidden="true"
      />
      <div className="fixed top-0 inset-x-0 z-30 pointer-events-none">
        <OfflineBanner className="pointer-events-auto" />
        <header className="pointer-events-auto mx-3 sm:mx-6 md:mx-auto md:w-[calc(100%-3rem)] max-w-5xl mt-[max(0.5rem,env(safe-area-inset-top))] min-h-[48px] py-1.5 max-w-full liquid-glass rounded-full px-2.5 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Link
              to="/"
              aria-label="Back to Sign In"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold leading-none text-[#007AFF] dark:text-sky-400 hover:underline px-1.5 sm:px-2 py-1.5 rounded-full shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">Sign In</span>
            </Link>
            <Logo
              size="sm"
              className="gap-1.5 min-[380px]:gap-2 [&_img]:h-7 [&_img]:w-7 min-[380px]:[&_img]:h-8 min-[380px]:[&_img]:w-8 [&_span]:text-[13px] min-[380px]:[&_span]:text-[15px]"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to="/formulas"
              aria-label="Quick Formulas"
              className="h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#007AFF] dark:hover:text-sky-400 transition-colors shrink-0"
            >
              <Sigma className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden min-[360px]:inline">Formulas</span>
            </Link>
            <button
              type="button"
              data-sound="toggle"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light glass' : 'Switch to dark glass'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200 transition-transform active:scale-90 cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
      </div>
      <main
        className={`relative z-10 flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 lg:px-8 pb-12 ${
          isOnline
            ? 'pt-[calc(4.25rem+env(safe-area-inset-top))]'
            : 'pt-[calc(7.75rem+env(safe-area-inset-top))] sm:pt-[calc(7.25rem+env(safe-area-inset-top))]'
        }`}
      >
        {children}
      </main>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();
  const isOnline = useOnlineStatus();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#000000] p-6 max-w-5xl mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    if (!isOnline) {
      return (
        <Routes>
          <Route
            path="/lessons"
            element={
              <OfflineGuestLessonShell>
                <Suspense fallback={<PageSkeleton />}>
                  <LessonsPage />
                </Suspense>
              </OfflineGuestLessonShell>
            }
          />
          <Route
            path="/lessons/:lessonId"
            element={
              <OfflineGuestLessonShell>
                <Suspense fallback={<PageSkeleton />}>
                  <LessonDetailPage />
                </Suspense>
              </OfflineGuestLessonShell>
            }
          />
          <Route
            path="/formulas"
            element={
              <OfflineGuestLessonShell>
                <Suspense fallback={<PageSkeleton />}>
                  <FormulasPage />
                </Suspense>
              </OfflineGuestLessonShell>
            }
          />
          <Route path="*" element={<AuthPage />} />
        </Routes>
      );
    }
    return <AuthPage />;
  }

  return (
    <NotificationProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route
            path="/"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <HomePage />
              </Suspense>
            }
          />
          <Route
            path="/lessons"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <LessonsPage />
              </Suspense>
            }
          />
          <Route
            path="/lessons/:lessonId"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <LessonDetailPage />
              </Suspense>
            }
          />
          <Route
            path="/formulas"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <FormulasPage />
              </Suspense>
            }
          />
          <Route
            path="/study"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <StudyPage />
              </Suspense>
            }
          />
          <Route
            path="/visualizer"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <VisualizerPage />
              </Suspense>
            }
          />
          <Route
            path="/ai"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <AiTutorPage />
              </Suspense>
            }
          />
          <Route
            path="/profile"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <ProfilePage />
              </Suspense>
            }
          />
          <Route
            path="/checklist"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <ChecklistPage />
              </Suspense>
            }
          />
          <Route
            path="/notifications"
            element={
              <Suspense fallback={<PageSkeleton />}>
                <NotificationsPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </NotificationProvider>
  );
};

export default function App() {
  useGlobalClickSound();
  useIosInteractiveEffects();

  useEffect(() => {
    document.title = 'IsipAgham';

    // Warm the core lesson chunks while online so offline lesson & formula review works immediately
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      const timer = window.setTimeout(() => {
        void loadLessonsPage().catch(() => undefined);
        void loadLessonDetailPage().catch(() => undefined);
        void loadFormulasPage().catch(() => undefined);
      }, 1200);
      return () => window.clearTimeout(timer);
    }
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <IosLaunchEffect />
          <IosAuthTransition />
          <IosDynamicIsland />
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
