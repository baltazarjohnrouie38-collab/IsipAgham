import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CornerDownLeft,
  Search,
  Sigma,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ALL_LESSONS, COURSES_META, getLessonsByCourse } from '../data/lessons';
import type { PhysicsCourse } from '../types';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CourseDropdown, type CourseDropdownOption } from '../components/ui/CourseDropdown';
import { PageHeader } from '../components/ui/PageHeader';
import { MathInline } from '../components/ui/MathText';

export const LessonsPage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [selectedCourse, setSelectedCourse] = useState<'all' | PhysicsCourse>('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const completedSet = useMemo(
    () => new Set(profile?.lessonsCompleted || []),
    [profile?.lessonsCompleted]
  );

  const nextUnfinishedLesson = useMemo(
    () => ALL_LESSONS.find((l) => !completedSet.has(l.id)) || ALL_LESSONS[0],
    [completedSet]
  );

  const totalCompleted = ALL_LESSONS.filter((l) => completedSet.has(l.id)).length;
  const totalPct = Math.round((totalCompleted / ALL_LESSONS.length) * 100);

  const courseOptions = useMemo<CourseDropdownOption<'all' | PhysicsCourse>[]>(
    () => [
      {
        value: 'all',
        label: 'All Courses',
        count: ALL_LESSONS.length,
        subtitle: 'Physics 1, Physics 2, and Physics 3',
      },
      ...COURSES_META.map((meta) => ({
        value: meta.course as 'all' | PhysicsCourse,
        label: meta.course,
        count: getLessonsByCourse(meta.course).length,
        subtitle: meta.fullTitle.replace(`${meta.course}: `, ''),
      })),
    ],
    []
  );

  const visibleCourses = useMemo(
    () =>
      selectedCourse === 'all'
        ? COURSES_META
        : COURSES_META.filter((c) => c.course === selectedCourse),
    [selectedCourse]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!normalizedQuery) return [];
    const pool =
      selectedCourse === 'all' ? ALL_LESSONS : getLessonsByCourse(selectedCourse);
    return pool
      .filter(
        (l) =>
          l.title.toLowerCase().includes(normalizedQuery) ||
          l.code.toLowerCase().includes(normalizedQuery) ||
          l.objective.toLowerCase().includes(normalizedQuery) ||
          l.keyFormula.toLowerCase().includes(normalizedQuery) ||
          l.course.toLowerCase().includes(normalizedQuery)
      )
      .slice(0, 8);
  }, [normalizedQuery, selectedCourse]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [normalizedQuery, selectedCourse]);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Built-in Physics Lessons"
        subtitle={`${ALL_LESSONS.length} step-by-step Grade 12 Academic Track lessons across Physics 1, Physics 2, and Physics 3`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
              {totalCompleted} / {ALL_LESSONS.length} completed ({totalPct}%)
            </div>
            <Link to="/formulas">
              <Button variant="outline" size="sm" icon={<Sigma className="h-4 w-4" />}>
                Quick Formulas
              </Button>
            </Link>
          </div>
        }
      />

      {/* Continue Next Unfinished Lesson Banner */}
      {nextUnfinishedLesson && (
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-blue-200/80 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/20">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              {totalCompleted === ALL_LESSONS.length
                ? `All ${ALL_LESSONS.length} Lessons Completed — Kaya mo talaga!`
                : 'Up Next in Your Curriculum'}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-neutral-100 truncate">
              {nextUnfinishedLesson.code} {nextUnfinishedLesson.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-neutral-300 line-clamp-1">
              {nextUnfinishedLesson.objective}
            </p>
          </div>
          <Link to={`/lessons/${nextUnfinishedLesson.id}`} className="shrink-0">
            <Button icon={<ArrowRight className="h-4 w-4" />}>
              {totalCompleted === 0 ? 'Start Lesson 1.1' : 'Open Lesson'}
            </Button>
          </Link>
        </Card>
      )}

      {/* Course Dropdown & Live Search Dropdown */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <CourseDropdown
          value={selectedCourse}
          options={courseOptions}
          onChange={setSelectedCourse}
          prefixLabel="Course"
          ariaLabel="Filter lessons by Physics course"
          className="md:w-72"
        />

        <div ref={searchBoxRef} className="relative w-full md:w-88">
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
            placeholder="Search lesson or formula to jump..."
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
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Try another keyword, code (like 1.8), or switch course above.
                  </p>
                </div>
              ) : (
                <>
                  <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>Quick Jump ({searchMatches.length} matches)</span>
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
                          data-cursor="Open"
                          onMouseEnter={() => setActiveMatchIdx(idx)}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/lessons/${lesson.id}`);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-[14px] transition-colors duration-75 cursor-pointer flex items-start justify-between gap-2.5 ${
                            isActive
                              ? 'bg-[#007AFF]/12 dark:bg-sky-400/18'
                              : 'hover:bg-white/70 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/80 dark:bg-white/10 text-[#007AFF] dark:text-sky-300 tabular-nums">
                                {lesson.code}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white truncate">
                                {lesson.title}
                              </span>
                              {isDone && (
                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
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
      </div>

      {/* Physics 1, 2, and 3 Sections */}
      <div className="space-y-8">
        {visibleCourses.map((courseMeta) => {
          const allInCourse = getLessonsByCourse(courseMeta.course);
          const doneInCourse = allInCourse.filter((l) => completedSet.has(l.id)).length;
          const pctCourse = Math.round((doneInCourse / allInCourse.length) * 100);

          return (
            <section key={courseMeta.course} className="space-y-3">
              {/* Course Progress Header */}
              <Card className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      {courseMeta.course}
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-neutral-100">
                      {courseMeta.fullTitle}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-neutral-400">
                      {courseMeta.description}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0 tabular-nums">
                    <p className="text-lg font-bold text-slate-950 dark:text-neutral-100">
                      {doneInCourse} / {allInCourse.length}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">{pctCourse}% complete</p>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-stone-200 dark:bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                    style={{ width: `${pctCourse}%` }}
                  />
                </div>
              </Card>

              {/* Lesson Rows — Clean clickable rows without outer check buttons */}
              <Card padding="none" className="divide-y divide-stone-200/80 dark:divide-neutral-800 overflow-hidden">
                {allInCourse.map((lesson) => {
                  const isDone = completedSet.has(lesson.id);
                  return (
                    <Link
                      key={lesson.id}
                      to={`/lessons/${lesson.id}`}
                      data-cursor="Study"
                      className="group flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-blue-50/50 dark:hover:bg-neutral-800/45 transition-colors duration-100 cursor-pointer"
                    >
                      <div className="flex-1 min-w-0 py-0.5">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 tabular-nums">
                            {lesson.code}
                          </span>
                          <span
                            className={`text-base font-semibold group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors ${
                              isDone
                                ? 'text-slate-600 dark:text-neutral-400'
                                : 'text-slate-900 dark:text-neutral-100'
                            }`}
                          >
                            {lesson.title}
                          </span>
                          {isDone && (
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              · Completed
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-600 dark:text-neutral-400 mt-1 line-clamp-1">
                          {lesson.objective}
                        </p>
                        <div className="text-xs text-blue-800 dark:text-blue-300 mt-1 max-w-full overflow-x-auto no-scrollbar">
                          <MathInline text={lesson.keyFormula} />
                        </div>
                      </div>

                      <span className="shrink-0 min-h-[38px] px-3.5 rounded-full border border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-slate-700 dark:text-neutral-200 group-hover:border-blue-600 group-hover:text-blue-700 dark:group-hover:text-blue-400 inline-flex items-center gap-1.5 transition-colors">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Study</span>
                      </span>
                    </Link>
                  );
                })}
              </Card>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default LessonsPage;
