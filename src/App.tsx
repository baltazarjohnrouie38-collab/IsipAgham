import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, Calculator, Moon, Sigma, Sun } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { IosAuthTransition } from './components/ui/IosAuthTransition';
import { IosDynamicIsland } from './components/ui/IosDynamicIsland';
import { IosLaunchEffect } from './components/ui/IosLaunchEffect';
import { Logo } from './components/ui/Logo';
import { InteractiveCursor } from './components/ui/InteractiveCursor';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { PhysicsCalculatorModal } from './components/ui/PhysicsCalculatorModal';
import { PageSkeleton } from './components/ui/Skeleton';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CalculatorProvider, useCalculator } from './contexts/CalculatorContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useIosInteractiveEffects } from './lib/iosEffects';
import { pageLoaders, prefetchAllRoutes } from './lib/routePrefetch';
import { useGlobalClickSound } from './lib/sound';
import { AuthPage } from './pages/AuthPage';

const HomePage = lazy(pageLoaders.home);
const LessonsPage = lazy(pageLoaders.lessons);
const LessonDetailPage = lazy(pageLoaders.lessonDetail);
const FormulasPage = lazy(pageLoaders.formulas);
const StudyPage = lazy(pageLoaders.study);
const VisualizerPage = lazy(pageLoaders.visualizer);
const AiTutorPage = lazy(pageLoaders.ai);
const ProfilePage = lazy(pageLoaders.profile);
const ChecklistPage = lazy(pageLoaders.checklist);
const NotificationsPage = lazy(pageLoaders.notifications);

const OfflineGuestLessonShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { darkMode, toggleDarkMode } = useTheme();
  const { isOpen: calculatorOpen, toggleCalculator } = useCalculator();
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
              className="gap-1.5 min-[380px]:gap-2 [&_svg]:h-7 [&_svg]:w-7 min-[380px]:[&_svg]:h-8 min-[380px]:[&_svg]:w-8 [&_span]:text-[13px] min-[380px]:[&_span]:text-[15px]"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleCalculator}
              aria-label="Open Physics Calculator"
              title="Personal Physics Calculator"
              className={`h-9 w-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                calculatorOpen
                  ? 'liquid-lens-active'
                  : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:text-[#007AFF] dark:hover:text-sky-400'
              }`}
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Calculator</span>
            </button>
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

const ROUTE_TITLES: Record<string, string> = {
  '/': 'IsipAgham – Grade 12 Physics Study Companion',
  '/lessons': 'Physics 1–3 Lessons – IsipAgham',
  '/formulas': 'Physics Formula Sheet – IsipAgham',
  '/study': 'Study Hub & Flashcards – IsipAgham',
  '/visualizer': '3D Physics Visualizer – IsipAgham',
  '/ai': 'AI Physics Tutor – IsipAgham',
  '/profile': 'Profile & Settings – IsipAgham',
  '/checklist': 'Study Checklist – IsipAgham',
  '/notifications': 'Notifications – IsipAgham',
};

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

const RouteSeoSync: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const matchedTitle =
      ROUTE_TITLES[pathname] ||
      (pathname.startsWith('/lessons/')
        ? 'Physics Lesson – IsipAgham'
        : 'IsipAgham – Grade 12 Physics Study Companion');
    document.title = matchedTitle;

    const origin = window.location.origin;
    const canonicalUrl = `${origin}${pathname}`;
    const basePath = import.meta.env.BASE_URL || '/';
    const cleanBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
    const imageUrl = `${origin}${cleanBase}isipagham-icon-512.png`;

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    upsertMetaTag('property', 'og:title', matchedTitle);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', imageUrl);
    upsertMetaTag('name', 'twitter:title', matchedTitle);
    upsertMetaTag('name', 'twitter:image', imageUrl);

    const ldScript = document.getElementById('isipagham-ld-json');
    if (ldScript && ldScript.textContent) {
      try {
        const parsed = JSON.parse(ldScript.textContent) as {
          '@context'?: string;
          '@graph'?: Array<Record<string, unknown>>;
        };
        if (Array.isArray(parsed['@graph'])) {
          parsed['@graph'] = parsed['@graph'].map((node) => ({
            ...node,
            url: `${origin}${cleanBase}`,
            image: imageUrl,
          }));
          ldScript.textContent = JSON.stringify(parsed);
        }
      } catch {
        // ignore JSON-LD parse issues
      }
    }
  }, [pathname]);

  return null;
};

export default function App() {
  useGlobalClickSound();
  useIosInteractiveEffects();

  useEffect(() => {
    // Warm all route chunks shortly after mount so clicking any nav icon is instant
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      const timer = window.setTimeout(() => {
        prefetchAllRoutes();
      }, 300);
      return () => window.clearTimeout(timer);
    }
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <CalculatorProvider>
            <InteractiveCursor />
            <IosLaunchEffect />
            <IosAuthTransition />
            <IosDynamicIsland />
            <BrowserRouter basename={import.meta.env.BASE_URL}>
              <RouteSeoSync />
              <AppRoutes />
            </BrowserRouter>
            <PhysicsCalculatorModal />
          </CalculatorProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
