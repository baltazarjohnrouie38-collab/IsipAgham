import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CornerDownLeft,
  Search,
  Sigma,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ALL_LESSONS, COURSES_META, getLessonsByCourse } from '../data/lessons';
import type { PhysicsCourse } from '../types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import {
  CourseDropdown,
  type CourseDropdownOption,
} from '../components/ui/CourseDropdown';
import { MathInline } from '../components/ui/MathText';
import { OfflineBanner } from '../components/ui/OfflineBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { QuickFormulasView } from '../components/study/QuickFormulasView';

type LearnHubTab = 'lessons' | 'formulas';
type CourseFilter = 'All' | PhysicsCourse;

const COURSE_BAR_COLOR: Record<PhysicsCourse, string> = {
  'Physics 1': 'bg-[#007AFF] dark:bg-sky-400',
  'Physics 2': 'bg-amber-500 dark:bg-amber-400',
  'Physics 3': 'bg-emerald-600 dark:bg-emerald-400',
};

export const LessonsPage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCourseParam = searchParams.get('course') as PhysicsCourse | null;
  const initialTabParam = searchParams.get('tab');

  const [hubTab, setHubTab] = useState<LearnHubTab>(
    initialTabParam === 'formulas' ? 'formulas' : 'lessons'
  );
  const [courseFilter, setCourseFilter] = useState<CourseFilter>(
    initialCourseParam && COURSES_META.some((c) => c.course === initialCourseParam)
      ? initialCourseParam
      : 'All'
  );
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [searchMenuCoords, setSearchMenuCoords] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cParam = searchParams.get('course') as PhysicsCourse | null;
    const tParam = searchParams.get('tab');

    setHubTab(tParam === 'formulas' ? 'formulas' : 'lessons');
    if (cParam && COURSES_META.some((c) => c.course === cParam)) {
      setCourseFilter(cParam);
    } else if (!cParam) {
      setCourseFilter('All');
    }
  }, [searchParams]);

  const completedSet = useMemo(
    () => new Set(profile?.lessonsCompleted || []),
    [profile?.lessonsCompleted]
  );

  const totalCompleted = useMemo(
    () => ALL_LESSONS.filter((l) => completedSet.has(l.id)).length,
    [completedSet]
  );

  const lessonCourseOptions = useMemo<CourseDropdownOption<CourseFilter>[]>(() => {
    const courseSubtitles: Record<PhysicsCourse, string> = {
      'Physics 1': 'Kinematics, Dynamics & SHM',
      'Physics 2': 'Gravity, Fluids & Thermodynamics',
      'Physics 3': 'Electricity & Electromagnetism',
    };
    return [
      {
        value: 'All',
        label: 'All Courses',
        subtitle: 'Physics 1, 2, and 3 lessons',
        count: ALL_LESSONS.length,
      },
      ...COURSES_META.map((c) => ({
        value: c.course as CourseFilter,
        label: c.course,
        subtitle: courseSubtitles[c.course],
        count: getLessonsByCourse(c.course).length,
      })),
    ];
  }, []);

  const nextLesson = useMemo(() => {
    const pool =
      courseFilter === 'All' ? ALL_LESSONS : getLessonsByCourse(courseFilter);
    return pool.find((l) => !completedSet.has(l.id)) || pool[0];
  }, [courseFilter, completedSet]);

  const selectCourse = (nextCourse: CourseFilter) => {
    setCourseFilter(nextCourse);
    const params: Record<string, string> = {};
    if (nextCourse !== 'All') params.course = nextCourse;
    if (hubTab === 'formulas') params.tab = 'formulas';
    setSearchParams(params);
  };

  const switchHubTab = (nextTab: LearnHubTab) => {
    setHubTab(nextTab);
    const params: Record<string, string> = {};
    if (courseFilter !== 'All') params.course = courseFilter;
    if (nextTab === 'formulas') params.tab = 'formulas';
    setSearchParams(params);
  };

  const normalizedQuery = query.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!normalizedQuery) return [];
    const pool =
      courseFilter === 'All' ? ALL_LESSONS : getLessonsByCourse(courseFilter);
    return pool
      .filter(
        (l) =>
          l.title.toLowerCase().includes(normalizedQuery) ||
          l.code.toLowerCase().includes(normalizedQuery) ||
          l.objective.toLowerCase().includes(normalizedQuery) ||
          l.keyFormula.toLowerCase().includes(normalizedQuery) ||
          l.course.toLowerCase().includes(normalizedQuery) ||
          (l.depedAlignment?.competencyCode || '')
            .toLowerCase()
            .includes(normalizedQuery) ||
          (l.depedAlignment?.learningCompetency || '')
            .toLowerCase()
            .includes(normalizedQuery)
      )
      .slice(0, 8);
  }, [normalizedQuery, courseFilter]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [normalizedQuery, courseFilter]);

  const updateSearchMenuPosition = useCallback(() => {
    const trigger = searchBoxRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const margin = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 240), vw - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, vw - width - margin));
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const preferTop = spaceBelow < 180 && spaceAbove > spaceBelow;

    if (preferTop) {
      setSearchMenuCoords({
        left,
        width,
        bottom: vh - rect.top + 6,
        maxHeight: Math.max(140, Math.min(340, spaceAbove - 6)),
        placement: 'top',
      });
    } else {
      setSearchMenuCoords({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.max(140, Math.min(340, spaceBelow - 6)),
        placement: 'bottom',
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!searchOpen || !normalizedQuery) return;
    updateSearchMenuPosition();
  }, [searchOpen, normalizedQuery, searchMatches.length, updateSearchMenuPosition]);

  useEffect(() => {
    if (!searchOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !searchBoxRef.current?.contains(target) &&
        !searchMenuRef.current?.contains(target)
      ) {
        setSearchOpen(false);
      }
    };
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && searchMenuRef.current?.contains(e.target as Node)) {
        return;
      }
      updateSearchMenuPosition();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
    };
  }, [searchOpen, updateSearchMenuPosition]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchMatches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchOpen(true);
      setActiveMatchIdx((prev) => (prev + 1) % searchMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchOpen(true);
      setActiveMatchIdx((prev) =>
        prev <= 0 ? searchMatches.length - 1 : prev - 1
      );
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

  const visibleCourseSections = useMemo(
    () =>
      courseFilter === 'All'
        ? COURSES_META
        : COURSES_META.filter((c) => c.course === courseFilter),
    [courseFilter]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="DepEd Physics Curriculum"
        subtitle={`${totalCompleted}/${ALL_LESSONS.length} Grade 12 modules completed across Physics 1, Physics 2, and Physics 3`}
        action={
          nextLesson ? (
            <Link to={`/lessons/${nextLesson.id}`}>
              <Button size="sm" icon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}>
                Continue {nextLesson.code}
              </Button>
            </Link>
          ) : undefined
        }
      />

      {/* Top Controls: Learn Switcher + Course Select */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Learn section switcher"
          className="inline-flex items-center gap-1 p-1.5 rounded-full liquid-glass w-fit"
        >
          <button
            type="button"
            role="tab"
            data-sound="tab"
            aria-selected={hubTab === 'lessons'}
            onClick={() => switchHubTab('lessons')}
            className={`px-4 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hubTab === 'lessons'
                ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Lessons ({ALL_LESSONS.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            data-sound="tab"
            aria-selected={hubTab === 'formulas'}
            onClick={() => switchHubTab('formulas')}
            className={`px-4 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              hubTab === 'formulas'
                ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Sigma className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Formula Sheet</span>
          </button>
        </div>

        {hubTab === 'lessons' && (
          <CourseDropdown
            value={courseFilter}
            options={lessonCourseOptions}
            onChange={(val) => selectCourse(val)}
            prefixLabel="Course"
            ariaLabel="Filter lessons by course"
            className="sm:w-72"
          />
        )}
      </div>

      {hubTab === 'formulas' ? (
        <div key="formulas-tab" className="animate-enter">
          <QuickFormulasView
            initialCourse={courseFilter === 'All' ? 'all' : courseFilter}
          />
        </div>
      ) : (
        <div key="lessons-tab" className="space-y-6 animate-enter">
          {/* Quick-Jump Search Combobox */}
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
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {searchOpen &&
              normalizedQuery &&
              searchMenuCoords &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={searchMenuRef}
                  role="listbox"
                  aria-label="Matching lessons"
                  style={{
                    position: 'fixed',
                    left: `${searchMenuCoords.left}px`,
                    width: `${searchMenuCoords.width}px`,
                    top: searchMenuCoords.top !== undefined ? `${searchMenuCoords.top}px` : undefined,
                    bottom:
                      searchMenuCoords.bottom !== undefined ? `${searchMenuCoords.bottom}px` : undefined,
                    maxHeight: `${searchMenuCoords.maxHeight}px`,
                    zIndex: 1200,
                  }}
                  className={`animate-pop ${
                    searchMenuCoords.placement === 'top' ? 'origin-bottom' : 'origin-top'
                  } rounded-[22px] bg-white/[0.98] dark:bg-neutral-900/[0.98] backdrop-blur-xl border border-stone-200/90 dark:border-neutral-700/80 p-1.5 shadow-2xl overflow-y-auto overscroll-contain`}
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
                          <CornerDownLeft className="h-3 w-3" aria-hidden="true" />{' '}
                          Enter to open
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
                                    <MathInline text={lesson.title} />
                                  </span>
                                  {isDone && (
                                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      · Done
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {lesson.course} · <MathInline text={lesson.objective} />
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
                </div>,
                document.body
              )}
          </div>

          <OfflineBanner variant="card" />

          {/* 3 Clean IsipAgham Course Mastery Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {COURSES_META.map((meta, idx) => {
              const allInCourse = getLessonsByCourse(meta.course);
              const doneInCourse = allInCourse.filter((l) =>
                completedSet.has(l.id)
              ).length;
              const pctCourse = Math.round(
                (doneInCourse / allInCourse.length) * 100
              );
              const isSelected = courseFilter === meta.course;

              return (
                <button
                  key={meta.course}
                  type="button"
                  onClick={() =>
                    selectCourse(isSelected ? 'All' : meta.course)
                  }
                  style={{ '--stagger-index': idx } as React.CSSProperties}
                  className={`ios-stagger-item ios-interactive-card apple-surface rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'ring-2 ring-[#007AFF] dark:ring-sky-400 bg-white/95 dark:bg-slate-900/80'
                      : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#007AFF] dark:text-sky-400">
                        {meta.course}
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                        {doneInCourse}/{allInCourse.length} · {pctCourse}%
                      </span>
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-950 dark:text-white leading-snug">
                      {meta.fullTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {meta.description}
                    </p>
                  </div>

                  <div className="h-2 w-full rounded-full bg-stone-200/80 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className={`h-full w-full rounded-full transition-transform duration-500 ease-out origin-left ${
                        pctCourse > 0 ? 'liquid-progress-animated' : ''
                      } ${COURSE_BAR_COLOR[meta.course]}`}
                      style={{ transform: `scaleX(${pctCourse / 100})` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Grouped DepEd Lesson Lists */}
          <div className="space-y-6">
            {visibleCourseSections.map((courseMeta) => {
              const allInCourse = getLessonsByCourse(courseMeta.course);
              const doneInCourse = allInCourse.filter((l) =>
                completedSet.has(l.id)
              ).length;
              const pctCourse = Math.round(
                (doneInCourse / allInCourse.length) * 100
              );

              return (
                <section key={courseMeta.course} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white">
                        {courseMeta.fullTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        {courseMeta.description}
                      </p>
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                      {doneInCourse}/{allInCourse.length} completed ({pctCourse}%)
                    </span>
                  </div>

                  <Card
                    padding="none"
                    className="divide-y divide-stone-200/80 dark:divide-neutral-800 overflow-hidden"
                  >
                    {allInCourse.map((lesson) => {
                      const isDone = completedSet.has(lesson.id);
                      return (
                        <Link
                          key={lesson.id}
                          to={`/lessons/${lesson.id}`}
                          className="group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-blue-50/45 dark:hover:bg-white/4 transition-colors cursor-pointer"
                        >
                          <div className="flex-1 min-w-0 py-0.5">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="text-xs font-bold text-[#007AFF] dark:text-sky-400 tabular-nums">
                                {lesson.code}
                              </span>
                              <span
                                className={`text-sm sm:text-base font-semibold group-hover:text-[#007AFF] dark:group-hover:text-sky-300 transition-colors ${
                                  isDone
                                    ? 'text-slate-600 dark:text-neutral-400'
                                    : 'text-slate-950 dark:text-neutral-100'
                                }`}
                              >
                                <MathInline text={lesson.title} />
                              </span>
                              {lesson.depedAlignment?.competencyCode && (
                                <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                                  · {lesson.depedAlignment.competencyCode}
                                </span>
                              )}
                              {isDone && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                  · <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Done
                                </span>
                              )}
                            </div>

                            <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 mt-0.5 line-clamp-2 leading-snug">
                              <MathInline
                                text={
                                  lesson.depedAlignment?.learningCompetency ||
                                  lesson.objective
                                }
                              />
                            </p>

                            <div className="text-xs text-blue-800 dark:text-blue-300 mt-1 max-w-full overflow-x-auto no-scrollbar">
                              <MathInline text={lesson.keyFormula} />
                            </div>
                          </div>

                          <ArrowRight
                            className="h-4 w-4 text-slate-400 group-hover:text-[#007AFF] dark:group-hover:text-sky-400 shrink-0 transition-transform group-hover:translate-x-0.5"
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
        </div>
      )}
    </div>
  );
};

export default LessonsPage;
