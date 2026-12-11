import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import { isStrugglingCard, sortFlashcardsBySM2Priority } from '../../lib/studyService';
import type { FlashcardItem, PhysicsCourse, StudySet } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { MathInline } from '../ui/MathText';

interface ScheduledCardEntry {
  key: string;
  setId: string;
  setTitle: string;
  course: PhysicsCourse;
  card: FlashcardItem;
  bucket: IntervalBucketKey;
  daysUntilDue: number;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  struggling: boolean;
}

type IntervalBucketKey =
  | 'all'
  | 'due_now'
  | 'tomorrow'
  | 'days_2_6'
  | 'days_7_14'
  | 'mature_15_plus'
  | 'unseen';

interface Sm2ScheduleSummaryProps {
  studySets: StudySet[];
  activeSetId?: string | null;
  onStartDueQueue?: (setId?: string) => void;
  onOpenCard?: (setId: string, cardId: string) => void;
  onGoToMaterials?: () => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDayMs(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function classifyCardBucket(
  card: FlashcardItem,
  now: number,
  endOfTodayMs: number,
  endOfTomorrowMs: number
): IntervalBucketKey {
  if (!card.lastReviewedAt && card.nextReviewAt <= endOfTodayMs && (card.repetitions ?? 0) === 0) {
    return 'unseen';
  }
  if (card.nextReviewAt <= now || isStrugglingCard(card) || card.nextReviewAt <= endOfTodayMs) {
    return 'due_now';
  }
  if (card.nextReviewAt <= endOfTomorrowMs) {
    return 'tomorrow';
  }
  const daysOut = (card.nextReviewAt - now) / DAY_MS;
  if (daysOut <= 6.5) return 'days_2_6';
  if (daysOut <= 14.5) return 'days_7_14';
  return 'mature_15_plus';
}

function formatDueTiming(card: FlashcardItem, bucket: IntervalBucketKey, now: number): string {
  if (bucket === 'unseen') return 'New · Ready to learn';
  const diffMs = card.nextReviewAt - now;
  if (diffMs <= 0) {
    const overdueHours = Math.max(1, Math.round(Math.abs(diffMs) / 3_600_000));
    if (overdueHours < 24) return `Overdue ${overdueHours}h`;
    return `Overdue ${Math.round(overdueHours / 24)}d`;
  }
  const hours = Math.round(diffMs / 3_600_000);
  if (hours < 24) return `Due in ${Math.max(1, hours)}h`;
  const days = Math.round(diffMs / DAY_MS);
  const dateLabel = new Date(card.nextReviewAt).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `In ${days}d (${dateLabel})`;
}

function formatIntervalSpan(intervalDays?: number): string {
  const val = typeof intervalDays === 'number' ? intervalDays : 0;
  if (val <= 0) return '0d';
  if (val < 1) return `${Math.max(1, Math.round(val * 24))}h`;
  return `${Math.round(val)}d`;
}

export const Sm2ScheduleSummary: React.FC<Sm2ScheduleSummaryProps> = ({
  studySets,
  activeSetId = null,
  onStartDueQueue,
  onOpenCard,
  onGoToMaterials,
}) => {
  const [scope, setScope] = useState<'all' | 'active'>(
    activeSetId && studySets.some((s) => s.id === activeSetId) ? 'all' : 'all'
  );
  const [selectedBucket, setSelectedBucket] = useState<IntervalBucketKey>('all');
  const [selectedDayOffset, setSelectedDayOffset] = useState<number | null>(null);

  const now = Date.now();
  const todayStart = useMemo(() => startOfDayMs(now), [now]);
  const endOfTodayMs = todayStart + DAY_MS - 1;
  const endOfTomorrowMs = todayStart + 2 * DAY_MS - 1;

  const scopedSets = useMemo(() => {
    if (scope === 'active' && activeSetId) {
      const match = studySets.find((s) => s.id === activeSetId);
      return match ? [match] : studySets;
    }
    return studySets;
  }, [studySets, scope, activeSetId]);

  const entries = useMemo<ScheduledCardEntry[]>(() => {
    const raw: ScheduledCardEntry[] = [];
    for (const set of scopedSets) {
      for (const card of set.flashcards) {
        const bucket = classifyCardBucket(card, now, endOfTodayMs, endOfTomorrowMs);
        const daysUntilDue = (card.nextReviewAt - now) / DAY_MS;
        raw.push({
          key: `${set.id}::${card.id}`,
          setId: set.id,
          setTitle: set.title,
          course: set.course,
          card,
          bucket,
          daysUntilDue,
          intervalDays: typeof card.intervalDays === 'number' ? card.intervalDays : 0,
          easeFactor:
            typeof card.easeFactor === 'number' && card.easeFactor >= 1.3 ? card.easeFactor : 2.5,
          repetitions:
            typeof card.repetitions === 'number'
              ? card.repetitions
              : Math.max(0, (card.box || 1) - 1),
          lapses: card.lapses ?? 0,
          struggling: isStrugglingCard(card),
        });
      }
    }

    const prioritized = sortFlashcardsBySM2Priority(raw, now, endOfTodayMs);
    // Keep future cards naturally ordered chronologically after priority items
    return prioritized.sort((a, b) => {
      const aDueOrStruggling = a.bucket === 'due_now' || a.bucket === 'unseen' || a.struggling;
      const bDueOrStruggling = b.bucket === 'due_now' || b.bucket === 'unseen' || b.struggling;
      if (aDueOrStruggling && !bDueOrStruggling) return -1;
      if (!aDueOrStruggling && bDueOrStruggling) return 1;
      if (!aDueOrStruggling && !bDueOrStruggling) {
        return a.card.nextReviewAt - b.card.nextReviewAt;
      }
      return 0;
    });
  }, [scopedSets, now, endOfTodayMs, endOfTomorrowMs]);

  const bucketCounts = useMemo(() => {
    const counts: Record<IntervalBucketKey, number> = {
      all: entries.length,
      due_now: 0,
      tomorrow: 0,
      days_2_6: 0,
      days_7_14: 0,
      mature_15_plus: 0,
      unseen: 0,
    };
    for (const e of entries) {
      counts[e.bucket] += 1;
    }
    return counts;
  }, [entries]);

  const metrics = useMemo(() => {
    let easeSum = 0;
    let reviewedCount = 0;
    let within7Days = 0;
    let strugglingCount = 0;

    for (const e of entries) {
      if (e.card.lastReviewedAt || e.repetitions > 0) {
        easeSum += e.easeFactor;
        reviewedCount += 1;
      }
      if (e.card.nextReviewAt <= todayStart + 7 * DAY_MS - 1) {
        within7Days += 1;
      }
      if (e.struggling) strugglingCount += 1;
    }

    const avgEase = reviewedCount > 0 ? easeSum / reviewedCount : 2.5;
    return {
      total: entries.length,
      dueAndUnseen: bucketCounts.due_now + bucketCounts.unseen,
      within7Days,
      mature: bucketCounts.mature_15_plus,
      strugglingCount,
      avgEase,
    };
  }, [entries, bucketCounts, todayStart]);

  // 7-Day SM-2 Forecast Bar Data
  const sevenDayForecast = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, offset) => {
      const start = todayStart + offset * DAY_MS;
      const end = start + DAY_MS - 1;
      const d = new Date(start);
      const label =
        offset === 0
          ? 'Today'
          : offset === 1
          ? 'Tomorrow'
          : d.toLocaleDateString([], { weekday: 'short' });
      const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      let count = 0;
      let struggling = 0;
      for (const e of entries) {
        const matchesToday =
          offset === 0
            ? e.card.nextReviewAt <= end || e.bucket === 'due_now' || e.bucket === 'unseen'
            : e.card.nextReviewAt >= start &&
              e.card.nextReviewAt <= end &&
              e.bucket !== 'due_now' &&
              e.bucket !== 'unseen';
        if (matchesToday) {
          count += 1;
          if (e.struggling) struggling += 1;
        }
      }
      return { offset, label, dateStr, count, struggling, start, end };
    });
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return { days, maxCount };
  }, [entries, todayStart]);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (selectedDayOffset !== null) {
        const day = sevenDayForecast.days[selectedDayOffset];
        if (!day) return true;
        if (selectedDayOffset === 0) {
          return e.card.nextReviewAt <= day.end || e.bucket === 'due_now' || e.bucket === 'unseen';
        }
        return (
          e.card.nextReviewAt >= day.start &&
          e.card.nextReviewAt <= day.end &&
          e.bucket !== 'due_now' &&
          e.bucket !== 'unseen'
        );
      }
      if (selectedBucket !== 'all' && e.bucket !== selectedBucket) return false;
      return true;
    });
  }, [entries, selectedBucket, selectedDayOffset, sevenDayForecast.days]);

  if (studySets.length === 0) {
    return (
      <Card className="p-6 sm:p-8 text-center space-y-3">
        <CalendarClock className="h-9 w-9 text-[#007AFF] dark:text-sky-400 mx-auto" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
          No SM-2 Flashcard Schedule Yet
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Create or upload a study deck first. As you rate flashcards with Again, Hard, Good, or Easy, your upcoming spaced-repetition schedule appears here.
        </p>
        {onGoToMaterials && (
          <div className="pt-1">
            <Button size="sm" onClick={onGoToMaterials}>
              Add Material &amp; Build Deck
            </Button>
          </div>
        )}
      </Card>
    );
  }

  const bucketOptions: Array<{ key: IntervalBucketKey; label: string; count: number }> = [
    { key: 'all', label: 'All Cards', count: bucketCounts.all },
    { key: 'due_now', label: 'Due & Priority', count: bucketCounts.due_now },
    { key: 'unseen', label: 'New', count: bucketCounts.unseen },
    { key: 'tomorrow', label: 'Tomorrow', count: bucketCounts.tomorrow },
    { key: 'days_2_6', label: '2–6 Days', count: bucketCounts.days_2_6 },
    { key: 'days_7_14', label: '7–14 Days', count: bucketCounts.days_7_14 },
    { key: 'mature_15_plus', label: '15+ Days', count: bucketCounts.mature_15_plus },
  ];

  const activeSetObj = activeSetId ? studySets.find((s) => s.id === activeSetId) : null;

  return (
    <div className="space-y-5">
      {/* Scope & Quick Action Header */}
      <Card className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#007AFF] dark:text-sky-400">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>SM-2 Spaced Repetition Schedule</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white">
            Upcoming Review Horizon
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {metrics.dueAndUnseen} ready today · {metrics.within7Days} due within 7 days ·{' '}
            {metrics.mature} mature (15d+) · Avg Ease {metrics.avgEase.toFixed(2)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
          {activeSetObj && (
            <div className="inline-flex items-center p-1 rounded-full bg-stone-100 dark:bg-neutral-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setScope('all');
                  setSelectedDayOffset(null);
                }}
                className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white dark:bg-neutral-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Decks ({studySets.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('active');
                  setSelectedDayOffset(null);
                }}
                className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer max-w-[160px] truncate ${
                  scope === 'active'
                    ? 'bg-white dark:bg-neutral-900 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {activeSetObj.title}
              </button>
            </div>
          )}

          {onStartDueQueue && metrics.dueAndUnseen > 0 && (
            <Button
              size="sm"
              icon={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onStartDueQueue(scope === 'active' ? activeSetObj?.id : undefined)}
            >
              Study Due Now ({metrics.dueAndUnseen})
            </Button>
          )}
        </div>
      </Card>

      {/* 7-Day Interactive Review Forecast */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              7-Day SM-2 Workload Forecast
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any day bar to inspect the exact cards scheduled by SM-2 intervals
            </p>
          </div>
          {selectedDayOffset !== null && (
            <button
              type="button"
              onClick={() => setSelectedDayOffset(null)}
              className="text-xs font-semibold text-[#007AFF] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Show all dates
            </button>
          )}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2 pt-2 items-end">
          {sevenDayForecast.days.map((day) => {
            const heightPct = day.count > 0 ? Math.max(16, Math.round((day.count / sevenDayForecast.maxCount) * 100)) : 6;
            const isSelected = selectedDayOffset === day.offset;
            const compactLabel = day.offset === 1 ? 'Tmrw' : day.label;
            return (
              <button
                key={day.offset}
                type="button"
                onClick={() =>
                  setSelectedDayOffset((prev) => (prev === day.offset ? null : day.offset))
                }
                className={`group flex flex-col items-center gap-1 sm:gap-1.5 rounded-xl sm:rounded-2xl p-1 sm:p-2 transition-colors cursor-pointer min-w-0 ${
                  isSelected
                    ? 'bg-blue-50/90 dark:bg-blue-950/50 ring-1 ring-[#007AFF]/40'
                    : 'hover:bg-stone-100/70 dark:hover:bg-white/5'
                }`}
              >
                <span className="text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {day.count}
                </span>
                <div className="w-full max-w-[34px] h-20 sm:h-24 rounded-lg sm:rounded-xl bg-stone-100 dark:bg-neutral-800/80 p-0.5 sm:p-1 flex items-end justify-center">
                  <div
                    className={`w-full rounded-md sm:rounded-lg transition-all duration-300 ${
                      day.count === 0
                        ? 'bg-stone-300/60 dark:bg-neutral-700'
                        : day.offset === 0
                        ? 'bg-[#007AFF] dark:bg-sky-400'
                        : day.struggling > 0
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : 'bg-sky-500/85 dark:bg-sky-500'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <div className="text-center min-w-0 max-w-full">
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-800 dark:text-slate-200 leading-tight truncate">
                    <span className="sm:hidden">{compactLabel}</span>
                    <span className="hidden sm:inline">{day.label}</span>
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums hidden sm:block">
                    {day.dateStr}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Interval Horizon Filter + Upcoming Card List */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-stone-200/80 dark:border-neutral-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Scheduled Flashcards ({filteredEntries.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Sorted by SM-2 priority &amp; next review date
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {bucketOptions.map((opt) => {
              const active = selectedDayOffset === null && selectedBucket === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSelectedDayOffset(null);
                    setSelectedBucket(opt.key);
                  }}
                  className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#007AFF] text-white'
                      : 'bg-stone-100 dark:bg-neutral-800 text-slate-700 dark:text-slate-300 hover:bg-stone-200/80 dark:hover:bg-neutral-700'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <CheckCircle2 className="h-7 w-7 text-emerald-500 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No flashcards fall into this SM-2 interval window
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select &ldquo;All Cards&rdquo; or another day bar above to see other upcoming cards.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-200/75 dark:divide-neutral-800 max-h-[520px] overflow-y-auto">
            {filteredEntries.slice(0, 80).map((entry) => {
              const dueLabel = formatDueTiming(entry.card, entry.bucket, now);
              return (
                <div
                  key={entry.key}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/40 dark:hover:bg-white/4 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                      <span
                        className={`font-bold inline-flex items-center gap-1 ${
                          entry.struggling
                            ? 'text-amber-700 dark:text-amber-300'
                            : entry.bucket === 'due_now'
                            ? 'text-[#007AFF] dark:text-sky-300'
                            : entry.bucket === 'unseen'
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {entry.struggling ? (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : entry.bucket === 'due_now' ? (
                          <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : entry.bucket === 'unseen' ? (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {dueLabel}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                        {entry.setTitle}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{entry.course}</span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                      <MathInline text={entry.card.front} />
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Interval {formatIntervalSpan(entry.intervalDays)} · Ease{' '}
                      {entry.easeFactor.toFixed(2)} · Reps {entry.repetitions}
                      {entry.lapses > 0 ? ` · Lapses ${entry.lapses}` : ''}
                    </p>
                  </div>

                  {onOpenCard && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0 self-start sm:self-center"
                      icon={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => onOpenCard(entry.setId, entry.card.id)}
                    >
                      Study Card
                    </Button>
                  )}
                </div>
              );
            })}
            {filteredEntries.length > 80 && (
              <div className="px-4 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                Showing top 80 of {filteredEntries.length} matching flashcards. Filter by interval or day above to narrow down.
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
