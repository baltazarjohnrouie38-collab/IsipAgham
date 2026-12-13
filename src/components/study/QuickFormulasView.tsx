import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Search,
  X,
} from 'lucide-react';
import {
  FORMULA_TOPIC_GROUPS,
  PHYSICS_CONSTANTS,
  formatFormulaForClipboard,
  type FormulaEntry,
} from '../../data/formulas';
import { ALL_LESSONS } from '../../data/lessons';
import type { PhysicsCourse } from '../../types';
import { Card } from '../ui/Card';
import { CourseDropdown, type CourseDropdownOption } from '../ui/CourseDropdown';
import { MathInline, MathText } from '../ui/MathText';

interface QuickFormulasViewProps {
  compact?: boolean;
  initialCourse?: 'all' | PhysicsCourse;
  onNavigateLesson?: () => void;
}

const COURSE_OPTIONS: CourseDropdownOption<'all' | PhysicsCourse>[] = [
  {
    value: 'all',
    label: 'All Courses',
    count: ALL_LESSONS.length,
    subtitle: 'Physics 1, 2, and 3 equations',
  },
  {
    value: 'Physics 1',
    label: 'Physics 1',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 1').length,
    subtitle: 'Kinematics, Dynamics & SHM',
  },
  {
    value: 'Physics 2',
    label: 'Physics 2',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 2').length,
    subtitle: 'Gravity, Fluids & Thermodynamics',
  },
  {
    value: 'Physics 3',
    label: 'Physics 3',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 3').length,
    subtitle: 'Electricity & Electromagnetism',
  },
];

export const QuickFormulasView: React.FC<QuickFormulasViewProps> = ({
  compact = false,
  initialCourse = 'all',
  onNavigateLesson,
}) => {
  const [selectedCourse, setSelectedCourse] = useState<'all' | PhysicsCourse>(initialCourse);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [showConstants, setShowConstants] = useState(!compact);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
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
  const topicScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  const courseTopics = useMemo(
    () =>
      selectedCourse === 'all'
        ? FORMULA_TOPIC_GROUPS
        : FORMULA_TOPIC_GROUPS.filter((group) => group.course === selectedCourse),
    [selectedCourse]
  );

  const visibleGroups = useMemo(
    () =>
      selectedTopicId === 'all'
        ? courseTopics
        : courseTopics.filter((group) => group.id === selectedTopicId),
    [courseTopics, selectedTopicId]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!normalizedQuery) return [];
    const results: FormulaEntry[] = [];
    for (const group of courseTopics) {
      const groupMatches =
        group.title.toLowerCase().includes(normalizedQuery) ||
        group.subtitle.toLowerCase().includes(normalizedQuery) ||
        group.course.toLowerCase().includes(normalizedQuery);

      for (const entry of group.entries) {
        if (groupMatches) {
          results.push(entry);
          continue;
        }
        const haystack = [
          entry.lesson.code,
          entry.lesson.title,
          entry.lesson.course,
          entry.lesson.objective,
          entry.lesson.keyFormula,
          entry.variables,
          entry.keywords,
          entry.topicTitle,
        ]
          .join(' ')
          .toLowerCase();
        if (haystack.includes(normalizedQuery)) {
          results.push(entry);
        }
      }
      if (results.length >= 10) break;
    }
    return results.slice(0, 10);
  }, [courseTopics, normalizedQuery]);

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

  const totalDisplayedFormulas = useMemo(
    () => visibleGroups.reduce((sum, group) => sum + group.entries.length, 0),
    [visibleGroups]
  );

  const updateTopicScrollArrows = useCallback(() => {
    const el = topicScrollRef.current;
    if (!el || topicsExpanded) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, [topicsExpanded]);

  useEffect(() => {
    updateTopicScrollArrows();
    const el = topicScrollRef.current;
    if (!el || topicsExpanded) return;
    const onResize = () => updateTopicScrollArrows();
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateTopicScrollArrows);
      ro.observe(el);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [courseTopics, topicsExpanded, updateTopicScrollArrows]);

  useEffect(() => {
    if (topicsExpanded) return;
    const el = topicScrollRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>('[data-topic-active="true"]');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [selectedTopicId, topicsExpanded]);

  const scrollTopicsBy = (direction: -1 | 1) => {
    const el = topicScrollRef.current;
    if (!el) return;
    const delta = Math.max(180, Math.round(el.clientWidth * 0.6)) * direction;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleSelectCourse = (course: 'all' | PhysicsCourse) => {
    setSelectedCourse(course);
    setSelectedTopicId('all');
  };

  const jumpToFormula = (entry: FormulaEntry) => {
    setSelectedTopicId('all');
    setSearchOpen(false);
    setHighlightedId(entry.lesson.id);

    window.requestAnimationFrame(() => {
      const targetEl = document.getElementById(`formula-card-${entry.lesson.id}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    window.setTimeout(() => {
      setHighlightedId((prev) => (prev === entry.lesson.id ? null : prev));
    }, 2200);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleCopyEntry = (entry: FormulaEntry) => {
    void handleCopyText(entry.lesson.id, formatFormulaForClipboard(entry));
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Course Dropdown & Search Dropdown */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <CourseDropdown
          value={selectedCourse}
          options={COURSE_OPTIONS}
          onChange={handleSelectCourse}
          prefixLabel="Course"
          ariaLabel="Filter formulas by physics course"
          className="lg:w-72"
        />

        <div ref={searchBoxRef} className="relative w-full lg:flex-1 lg:max-w-sm min-w-0">
          <Search
            className="h-4 w-4 text-slate-400 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            role="combobox"
            aria-expanded={searchOpen && Boolean(normalizedQuery)}
            value={query}
            onFocus={() => {
              if (query.trim()) setSearchOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(Boolean(e.target.value.trim()));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearchOpen(false);
              if (e.key === 'Enter' && searchMatches[0]) {
                e.preventDefault();
                jumpToFormula(searchMatches[0]);
              }
            }}
            placeholder="Search formula, symbol, or topic..."
            aria-label="Search formulas"
            className="w-full h-11 pl-10 pr-10 rounded-full liquid-glass text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              aria-label="Clear formula search"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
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
                aria-label="Matching formulas"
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
                      No formulas match &ldquo;{query.trim()}&rdquo;
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Try Newton, Bernoulli, Faraday, velocity, or buoyancy.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Jump to formula ({searchMatches.length} found)
                    </div>
                    <div className="space-y-0.5">
                      {searchMatches.map((entry) => (
                        <button
                          key={entry.lesson.id}
                          type="button"
                          role="option"
                          aria-selected={false}
                          data-cursor="Jump"
                          onClick={() => jumpToFormula(entry)}
                          className="w-full text-left px-3 py-2.5 rounded-[14px] hover:bg-[#007AFF]/10 dark:hover:bg-sky-400/15 transition-colors duration-75 cursor-pointer flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#007AFF] dark:text-sky-400 tabular-nums">
                                {entry.lesson.code}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white truncate">
                                <MathInline text={entry.lesson.title} />
                              </span>
                            </div>
                            <div className="text-xs text-slate-700 dark:text-slate-200 truncate">
                              <MathInline text={entry.lesson.keyFormula} />
                            </div>
                          </div>
                          <ArrowDownRight
                            className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0 mt-1"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>,
              document.body
            )}
        </div>
      </div>

      {/* Swipeable / Expandable Topic Selector Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {topicsExpanded ? `All ${courseTopics.length} Topics` : 'Swipe or drag topics horizontally'}
          </span>
          {courseTopics.length > 3 && (
            <button
              type="button"
              onClick={() => setTopicsExpanded((v) => !v)}
              className="text-[11px] font-semibold text-[#007AFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              {topicsExpanded ? 'Collapse to Swipe Bar' : `Show All (${courseTopics.length})`}
            </button>
          )}
        </div>

        {topicsExpanded ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTopicId('all')}
              className={`px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTopicId === 'all'
                  ? 'bg-[#007AFF] text-white shadow-xs'
                  : 'bg-white/65 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/15'
              }`}
            >
              All Topics ({courseTopics.length})
            </button>
            {courseTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedTopicId(topic.id)}
                className={`px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTopicId === topic.id
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'bg-white/65 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/15'
                }`}
              >
                {topic.title}
              </button>
            ))}
          </div>
        ) : (
          <div className="relative flex items-center gap-1.5 min-w-0">
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollTopicsBy(-1)}
                aria-label="Scroll topics left"
                className="h-9 w-9 rounded-full liquid-glass border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:text-[#007AFF] dark:hover:text-sky-400 flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <div className="relative flex-1 min-w-0">
              <div
                ref={topicScrollRef}
                onScroll={updateTopicScrollArrows}
                onWheel={(e) => {
                  const el = topicScrollRef.current;
                  if (!el || el.scrollWidth <= el.clientWidth) return;
                  if (e.deltaX === 0 && Math.abs(e.deltaY) > 0) {
                    el.scrollLeft += e.deltaY;
                  }
                }}
                onPointerDown={(e) => {
                  if (e.pointerType !== 'mouse') return;
                  const el = topicScrollRef.current;
                  if (!el) return;
                  dragStateRef.current = {
                    isDown: true,
                    startX: e.clientX,
                    scrollLeft: el.scrollLeft,
                    moved: false,
                  };
                }}
                onPointerMove={(e) => {
                  const st = dragStateRef.current;
                  if (!st.isDown) return;
                  const el = topicScrollRef.current;
                  if (!el) return;
                  const dx = e.clientX - st.startX;
                  if (Math.abs(dx) > 6) {
                    st.moved = true;
                  }
                  el.scrollLeft = st.scrollLeft - dx;
                }}
                onPointerUp={() => {
                  dragStateRef.current.isDown = false;
                  window.setTimeout(() => {
                    dragStateRef.current.moved = false;
                  }, 50);
                }}
                onPointerCancel={() => {
                  dragStateRef.current.isDown = false;
                  dragStateRef.current.moved = false;
                }}
                onClickCapture={(e) => {
                  if (dragStateRef.current.moved) {
                    e.preventDefault();
                    e.stopPropagation();
                    dragStateRef.current.moved = false;
                  }
                }}
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 pr-4 touch-pan-x select-none cursor-grab active:cursor-grabbing"
              >
                <button
                  type="button"
                  data-topic-active={selectedTopicId === 'all' ? 'true' : undefined}
                  onClick={() => setSelectedTopicId('all')}
                  className={`px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedTopicId === 'all'
                      ? 'bg-[#007AFF] text-white shadow-xs'
                      : 'bg-white/65 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/15'
                  }`}
                >
                  All Topics ({courseTopics.length})
                </button>
                {courseTopics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    data-topic-active={selectedTopicId === topic.id ? 'true' : undefined}
                    onClick={() => setSelectedTopicId(topic.id)}
                    className={`px-3 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedTopicId === topic.id
                        ? 'bg-[#007AFF] text-white shadow-xs'
                        : 'bg-white/65 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-white/15 border border-slate-900/10 dark:border-white/15'
                    }`}
                  >
                    {topic.title}
                  </button>
                ))}
              </div>
              {canScrollLeft && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-[#F2F2F7]/90 dark:from-[#0f172a]/90 to-transparent"
                />
              )}
              {canScrollRight && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#F2F2F7]/90 dark:from-[#0f172a]/90 to-transparent"
                />
              )}
            </div>

            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollTopicsBy(1)}
                aria-label="Scroll topics right"
                className="h-9 w-9 rounded-full liquid-glass border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:text-[#007AFF] dark:hover:text-sky-400 flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Fundamental Physics Constants Strip */}
      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setShowConstants((v) => !v)}
          aria-expanded={showConstants}
          className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/40 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-950 dark:text-white">
              Fundamental Physics Constants
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Standard SI constants for Physics 1, 2, and 3 calculations · Tap any constant to copy
            </p>
          </div>
          <span className="h-8 w-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
            {showConstants ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showConstants && (
          <div className="animate-enter border-t border-slate-900/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-slate-900/5 dark:bg-white/10">
            {PHYSICS_CONSTANTS.map((item) => {
              const constKey = `const-${item.copyText}`;
              const isCopied = copiedId === constKey;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    void handleCopyText(constKey, item.copyText);
                  }}
                  className="bg-white/80 dark:bg-slate-950/75 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 p-3 text-left transition-colors cursor-pointer flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-baseline gap-2 text-sm font-bold text-slate-950 dark:text-white">
                      <MathInline text={item.symbol} />
                      <span className="font-mono text-xs font-semibold text-[#007AFF] dark:text-sky-400 tabular-nums">
                        <MathInline text={item.valueTex} />
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      {item.name}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0 pt-0.5">
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Active Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 px-0.5 tabular-nums">
        <span>
          Showing {totalDisplayedFormulas} {totalDisplayedFormulas === 1 ? 'formula' : 'formulas'} across{' '}
          {visibleGroups.length} {visibleGroups.length === 1 ? 'topic' : 'topics'}
        </span>
        {(selectedCourse !== 'all' || selectedTopicId !== 'all' || normalizedQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedCourse('all');
              setSelectedTopicId('all');
              setQuery('');
              setSearchOpen(false);
            }}
            className="font-semibold text-[#007AFF] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Categorized Topic Sections */}
      <div className={compact ? 'space-y-5' : 'space-y-7'}>
        {visibleGroups.map((group, gIdx) => (
          <section
            key={group.id}
            style={{ '--stagger-index': gIdx } as React.CSSProperties}
            className="ios-stagger-item space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 px-0.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#007AFF] dark:text-sky-400">
                  <span>{group.course}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {group.entries.length} {group.entries.length === 1 ? 'formula' : 'formulas'}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white">
                  {group.title}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {group.subtitle}
              </p>
            </div>

            <Card
              padding="none"
              className="divide-y divide-slate-900/10 dark:divide-white/10 overflow-hidden"
            >
              {group.entries.map((entry) => {
                const isCopied = copiedId === entry.lesson.id;
                const isHighlighted = highlightedId === entry.lesson.id;
                return (
                  <article
                    key={entry.lesson.id}
                    id={`formula-card-${entry.lesson.id}`}
                    className={`p-4 sm:px-5 sm:py-4 space-y-2.5 transition-colors duration-150 ${
                      isHighlighted
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 ring-2 ring-inset ring-[#007AFF]/50'
                        : 'hover:bg-white/40 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-start justify-between gap-2.5 sm:gap-3">
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-mono text-xs font-bold text-[#007AFF] dark:text-sky-400 tabular-nums">
                            {entry.lesson.code}
                          </span>
                          <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                            <MathInline text={entry.lesson.title} />
                          </h3>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <MathInline text={entry.variables} />
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyEntry(entry)}
                          aria-label={`Copy formula for ${entry.lesson.code} ${entry.lesson.title}`}
                          className="min-h-[36px] px-2.5 rounded-full border border-slate-900/10 dark:border-white/15 bg-white/70 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#007AFF]/50 hover:text-[#007AFF] dark:hover:text-sky-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="hidden sm:inline">Copy</span>
                            </>
                          )}
                        </button>

                        <Link
                          to={`/lessons/${entry.lesson.id}`}
                          onClick={() => onNavigateLesson?.()}
                          className="min-h-[36px] px-3 rounded-full border border-slate-900/10 dark:border-white/15 bg-white/70 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#007AFF]/50 hover:text-[#007AFF] dark:hover:text-sky-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lesson</span>
                        </Link>
                      </div>
                    </div>

                    <div className="text-sm sm:text-base text-slate-950 dark:text-slate-100">
                      <MathText text={entry.lesson.keyFormula} />
                    </div>
                  </article>
                );
              })}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
};
