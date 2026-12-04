import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  CornerDownLeft,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ALL_LESSONS, COURSES_META, getLessonsByCourse } from '../data/lessons';
import type { PhysicsCourse } from '../types';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MathInline } from '../components/ui/MathText';
import { QuickFormulasView } from '../components/study/QuickFormulasView';
import { COURSE_DOT_BG, DeckCard } from '../components/study/DeckCard';
import { SteppedPath, type PathNodeItem } from '../components/study/SteppedPath';

type LearnViewMode = 'path' | 'list' | 'formulas';

export const LessonsPage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCourseParam = searchParams.get('course') as PhysicsCourse | null;
  const initialTabParam = searchParams.get('tab');

  const [activeCourse, setActiveCourse] = useState<PhysicsCourse | null>(
    initialCourseParam && COURSES_META.some((c) => c.course === initialCourseParam)
      ? initialCourseParam
      : null
  );
  const [viewMode, setViewMode] = useState<LearnViewMode>(
    initialTabParam === 'formulas'
      ? 'formulas'
      : initialTabParam === 'list'
      ? 'list'
      : 'path'
  );
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cParam = searchParams.get('course') as PhysicsCourse | null;
    const tParam = searchParams.get('tab');
    if (cParam && COURSES_META.some((c) => c.course === cParam)) {
      setActiveCourse(cParam);
    } else if (!cParam && tParam !== 'formulas' && tParam !== 'list') {
      setActiveCourse(null);
    }
    if (tParam === 'formulas') setViewMode('formulas');
    else if (tParam === 'list') setViewMode('list');
    else setViewMode('path');
  }, [searchParams]);

  const completedSet = useMemo(
    () => new Set(profile?.lessonsCompleted || []),
    [profile?.lessonsCompleted]
  );

  const totalCompleted = ALL_LESSONS.filter((l) => completedSet.has(l.id)).length;

  const selectedCourseMeta = useMemo(
    () => COURSES_META.find((c) => c.course === activeCourse) || COURSES_META[0],
    [activeCourse]
  );

  const openCourse = (course: PhysicsCourse) => {
    setActiveCourse(course);
    setViewMode('path');
    setSearchParams({ course });
  };

  const backToCourseGrid = () => {
    setActiveCourse(null);
    setViewMode('path');
    setSearchParams({});
  };

  const switchMode = (mode: LearnViewMode) => {
    setViewMode(mode);
    const next: Record<string, string> = {};
    if (activeCourse && mode !== 'formulas') next.course = activeCourse;
    if (mode !== 'path') next.tab = mode;
    setSearchParams(next);
  };

  const normalizedQuery = query.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!normalizedQuery) return [];
    const pool = activeCourse ? getLessonsByCourse(activeCourse) : ALL_LESSONS;
    return pool
      .filter(
        (l) =>
          l.title.toLowerCase().includes(normalizedQuery) ||
          l.code.toLowerCase().includes(normalizedQuery) ||
          l.objective.toLowerCase().includes(normalizedQuery) ||
          l.keyFormula.toLowerCase().includes(normalizedQuery) ||
          l.course.toLowerCase().includes(normalizedQuery) ||
          (l.depedAlignment?.competencyCode || '').toLowerCase().includes(normalizedQuery) ||
          (l.depedAlignment?.learningCompetency || '').toLowerCase().includes(normalizedQuery)
      )
      .slice(0, 8);
  }, [normalizedQuery, activeCourse]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [normalizedQuery, activeCourse]);

  useEffect(() => {
    if (!searchOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [searchOpen]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchMatches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchOpen(true);
      setActiveMatchIdx((prev) => (prev + 1) % searchMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchOpen(true);
      setActiveMatchIdx((prev) => (prev <= 0 ? searchMatches.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && searchOpen) {
      e.preventDefault();
      const target = searchMatches[activeMatchIdx] ?? searchMatches[0];
      if (target) {
        setSearchOpen(false);
        navigate(`/lessons/${target.id}`);
      }
    } else if (e.key === 'Escape') {
      setSearchOpen(false);
    }
  };

  const courseLessons = useMemo(
    () => getLessonsByCourse(selectedCourseMeta.course),
    [selectedCourseMeta.course]
  );

  const coursePathNodes = useMemo<PathNodeItem[]>(() => {
    let assignedCurrent = false;
    return courseLessons.map((lesson) => {
      const done = completedSet.has(lesson.id);
      let status: PathNodeItem['status'] = 'upcoming';
      if (done) {
        status = 'completed';
      } else if (!assignedCurrent) {
        status = 'current';
        assignedCurrent = true;
      }
      return {
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        subtitle: `${lesson.depedAlignment?.competencyCode ? `${lesson.depedAlignment.competencyCode} · ` : ''}${lesson.objective}`,
        status,
        onClick: () => navigate(`/lessons/${lesson.id}`),
      };
    });
  }, [courseLessons, completedSet, navigate]);

  const nextInCourse = useMemo(
    () => courseLessons.find((l) => !completedSet.has(l.id)) || courseLessons[0],
    [courseLessons, completedSet]
  );

  // OVERVIEW MODE: 3 Physics Course Decks + Live Search + Quick Formula Sheet Link
  if (!activeCourse && viewMode !== 'formulas' && viewMode !== 'list') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Physics Courses
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {totalCompleted}/{ALL_LESSONS.length} DepEd Grade 12 lessons completed
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => switchMode('formulas')}>
              Formula Sheet
            </Button>
            <Button variant="outline" size="sm" onClick={() => switchMode('list')}>
              All {ALL_LESSONS.length} Topics
            </Button>
          </div>
        </div>

        {/* Live Search Combobox */}
        <div ref={searchBoxRef} className="relative w-full">
          <Search
            className="h-4 w-4 text-slate-400 dark:text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            role="combobox"
            aria-expanded={searchOpen && Boolean(normalizedQuery)}
            aria-autocomplete="list"
            value={query}
            onFocus={() => {
              if (query.trim()) setSearchOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(Boolean(e.target.value.trim()));
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Jump to any lesson, DepEd code (e.g. STEM_GP12KIN), or formula..."
            aria-label="Search lessons"
            className="w-full h-11 pl-10 pr-10 rounded-full liquid-glass text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              aria-label="Clear lesson search"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          {searchOpen && normalizedQuery && (
            <div
              role="listbox"
              aria-label="Matching lessons"
              className="animate-pop origin-top absolute left-0 right-0 mt-1.5 rounded-[22px] liquid-glass-strong p-1.5 z-40 shadow-2xl max-h-80 overflow-y-auto"
            >
              {searchMatches.length === 0 ? (
                <div className="px-3.5 py-4 text-center space-y-1">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    No lessons match &ldquo;{query.trim()}&rdquo;
                  </p>
                </div>
              ) : (
                <>
                  <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>Quick Jump ({searchMatches.length})</span>
                    <span className="hidden sm:inline-flex items-center gap-1">
                      <CornerDownLeft className="h-3 w-3" aria-hidden="true" /> Enter to open
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {searchMatches.map((lesson, idx) => {
                      const isActive = idx === activeMatchIdx;
                      const isDone = completedSet.has(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveMatchIdx(idx)}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/lessons/${lesson.id}`);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-[14px] transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                            isActive
                              ? 'bg-[#007AFF]/12 dark:bg-sky-400/18'
                              : 'hover:bg-white/70 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-[#007AFF] dark:text-sky-300 tabular-nums">
                                {lesson.code}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white truncate">
                                {lesson.title}
                              </span>
                              {isDone && (
                                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  · Done
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {lesson.course} · {lesson.objective}
                            </p>
                          </div>
                          <ArrowRight
                            className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0 mt-1"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* 3 Visual Course Decks (Physics 1, Physics 2, Physics 3) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {COURSES_META.map((meta) => {
            const allInCourse = getLessonsByCourse(meta.course);
            const doneInCourse = allInCourse.filter((l) => completedSet.has(l.id)).length;
            const pctCourse = Math.round((doneInCourse / allInCourse.length) * 100);

            return (
              <DeckCard
                key={meta.course}
                title={meta.course}
                subtitle={`${allInCourse.length} lessons · ${doneInCourse} completed`}
                course={meta.course}
                progressPct={pctCourse}
                completed={doneInCourse === allInCourse.length}
                onClick={() => openCourse(meta.course)}
              />
            );
          })}
        </div>

        {/* Featured Course Winding Path Preview */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white">
                {selectedCourseMeta.fullTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any milestone node to study step-by-step DepEd definitions, examples, and quizzes
              </p>
            </div>
            <Link to={`/lessons/${nextInCourse.id}`}>
              <Button size="sm" icon={<ArrowRight className="h-4 w-4" />}>
                Open {nextInCourse.code}
              </Button>
            </Link>
          </div>

          <SteppedPath nodes={coursePathNodes} />
        </Card>
      </div>
    );
  }

  // COURSE DETAIL / FORMULA SHEET / ALL TOPICS VIEW (Screenshot 2 Underline Header)
  const visibleCourseSections = activeCourse
    ? COURSES_META.filter((c) => c.course === activeCourse)
    : COURSES_META;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={backToCourseGrid}
              aria-label="Back to Physics Courses"
              className="h-9 w-9 rounded-full liquid-glass inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:-translate-x-0.5 transition-all shrink-0 cursor-pointer"
            >
              <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {activeCourse && (
                  <span
                    className={`h-4 w-4 rounded-[5px] shrink-0 ${
                      COURSE_DOT_BG[activeCourse] || 'bg-[#007AFF]'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white truncate">
                  {viewMode === 'formulas'
                    ? 'Formula Sheet'
                    : activeCourse
                    ? selectedCourseMeta.fullTitle
                    : 'All DepEd Physics Lessons'}
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {viewMode === 'formulas'
                  ? `${ALL_LESSONS.length} Grade 12 equations & SI constants`
                  : `${courseLessons.filter((l) => completedSet.has(l.id)).length}/${
                      courseLessons.length
                    } completed`}
              </p>
            </div>
          </div>

          {nextInCourse && viewMode !== 'formulas' && (
            <Link to={`/lessons/${nextInCourse.id}`} className="shrink-0">
              <Button size="sm" icon={<ArrowRight className="h-4 w-4" />}>
                Study {nextInCourse.code}
              </Button>
            </Link>
          )}
        </div>

        {/* Underline Tabs: Path | Topics List | Formula Sheet */}
        <div className="flex items-center gap-6 border-b border-slate-200/80 dark:border-white/10">
          {activeCourse && (
            <button
              type="button"
              data-sound="tab"
              onClick={() => switchMode('path')}
              className={`pb-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                viewMode === 'path'
                  ? 'border-[#007AFF] text-slate-950 dark:text-white dark:border-sky-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Path
            </button>
          )}
          <button
            type="button"
            data-sound="tab"
            onClick={() => switchMode('list')}
            className={`pb-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'border-[#007AFF] text-slate-950 dark:text-white dark:border-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Lessons ({activeCourse ? courseLessons.length : ALL_LESSONS.length})
          </button>
          <button
            type="button"
            data-sound="tab"
            onClick={() => switchMode('formulas')}
            className={`pb-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              viewMode === 'formulas'
                ? 'border-[#007AFF] text-slate-950 dark:text-white dark:border-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Formulas
          </button>
        </div>
      </div>

      {viewMode === 'formulas' ? (
        <QuickFormulasView initialCourse={activeCourse || 'all'} />
      ) : viewMode === 'path' ? (
        <Card className="p-4 sm:p-6">
          <SteppedPath nodes={coursePathNodes} />
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleCourseSections.map((courseMeta) => {
            const allInCourse = getLessonsByCourse(courseMeta.course);
            const doneInCourse = allInCourse.filter((l) => completedSet.has(l.id)).length;
            const pctCourse = Math.round((doneInCourse / allInCourse.length) * 100);

            return (
              <section key={courseMeta.course} className="space-y-3">
                <Card className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
                        {courseMeta.fullTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
                        {courseMeta.description}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-slate-950 dark:text-neutral-100 tabular-nums shrink-0">
                      {doneInCourse}/{allInCourse.length} ({pctCourse}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-stone-200 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                      style={{ width: `${pctCourse}%` }}
                    />
                  </div>
                </Card>

                <Card padding="none" className="divide-y divide-stone-200/80 dark:divide-neutral-800 overflow-hidden">
                  {allInCourse.map((lesson) => {
                    const isDone = completedSet.has(lesson.id);
                    return (
                      <Link
                        key={lesson.id}
                        to={`/lessons/${lesson.id}`}
                        className="group flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-blue-50/50 dark:hover:bg-neutral-800/45 transition-colors cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 py-0.5">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-xs font-bold text-[#007AFF] dark:text-sky-400 tabular-nums">
                              {lesson.code}
                            </span>
                            <span
                              className={`text-sm sm:text-base font-semibold group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors ${
                                isDone
                                  ? 'text-slate-600 dark:text-neutral-400'
                                  : 'text-slate-900 dark:text-neutral-100'
                              }`}
                            >
                              {lesson.title}
                            </span>
                            {lesson.depedAlignment?.competencyCode && (
                              <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                                · {lesson.depedAlignment.competencyCode}
                              </span>
                            )}
                            {isDone && (
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                · Done
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 mt-0.5 line-clamp-1">
                            {lesson.depedAlignment?.learningCompetency || lesson.objective}
                          </p>
                          <div className="text-xs text-blue-800 dark:text-blue-300 mt-1 max-w-full overflow-x-auto no-scrollbar">
                            <MathInline text={lesson.keyFormula} />
                          </div>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 text-slate-400 group-hover:text-[#007AFF] shrink-0"
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LessonsPage;
