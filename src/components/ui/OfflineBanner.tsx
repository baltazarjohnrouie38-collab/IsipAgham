import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  HardDriveDownload,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import {
  downloadAllLessonsForOffline,
  formatCachedBytes,
  formatCachedTimestamp,
  formatDownloadSpeed,
  subscribeOfflineCacheStatus,
  type OfflineCacheSnapshot,
} from '../../lib/offlineLessonsCache';
import {
  subscribeOfflineSyncStatus,
  type OfflineSyncStatus,
} from '../../lib/offlineProgressSync';
import { ALL_LESSONS } from '../../data/lessons';
import { PHYSICS_CONSTANTS } from '../../data/formulas';
import { Button } from './Button';

interface OfflineBannerProps {
  className?: string;
  onBrowseOffline?: () => void;
  variant?: 'bar' | 'card';
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  className = '',
  onBrowseOffline,
  variant = 'bar',
}) => {
  const isOnline = useOnlineStatus();
  const [syncStatus, setSyncStatus] = useState<OfflineSyncStatus>({
    pendingCount: 0,
    syncing: false,
    lastSyncedAtMs: null,
  });
  const [cacheSnapshot, setCacheSnapshot] = useState<OfflineCacheSnapshot | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    const unsubSync = subscribeOfflineSyncStatus(setSyncStatus);
    const unsubCache = subscribeOfflineCacheStatus(setCacheSnapshot);
    return () => {
      unsubSync();
      unsubCache();
    };
  }, []);

  const summary = cacheSnapshot?.summary;
  const progress = cacheSnapshot?.progress;
  const cachedCount = summary?.cachedLessonsCount ?? 0;
  const totalCount = summary?.totalLessonsCount ?? ALL_LESSONS.length;
  const packComplete = Boolean(summary?.packComplete);
  const isDownloading = Boolean(progress?.downloading);

  const handleDownloadAll = () => {
    void downloadAllLessonsForOffline();
  };

  if (variant === 'card') {
    const breakdownText = summary
      ? summary.courseBreakdown.map((c) => `${c.course}: ${c.cached}/${c.total}`).join(' · ')
      : `Physics 1–3: 0/${totalCount}`;

    return (
      <section
        aria-label="Offline lessons cache status"
        className={`apple-surface rounded-[22px] p-4 sm:p-5 space-y-3.5 ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                !isOnline
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : packComplete
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-blue-50 text-[#007AFF] dark:bg-blue-950/60 dark:text-sky-300'
              }`}
              aria-hidden="true"
            >
              {!isOnline ? (
                <WifiOff className="h-5 w-5" />
              ) : packComplete ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <HardDriveDownload className="h-5 w-5" />
              )}
            </span>

            <div className="min-w-0 space-y-0.5 text-left">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                  {!isOnline
                    ? 'Offline Mode — Cached Study Content'
                    : packComplete
                      ? 'Offline Study Pack Ready'
                      : 'Prepare for Low-Connectivity Study'}
                </h2>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {cachedCount}/{totalCount} lessons
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                {packComplete
                  ? `All ${totalCount} Physics 1–3 lessons, ${summary?.formulasCount ?? 66} formulas & routes saved locally (${formatCachedBytes(summary?.estimatedBytes ?? 0)} · ${formatCachedTimestamp(summary?.lastDownloadedAtMs ?? null)}).`
                  : 'Download all 66 lessons, formula sheets, and offline routes now so you can study smoothly anywhere without signal.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant={packComplete ? 'outline' : 'primary'}
              loading={isDownloading}
              icon={
                packComplete ? (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
              onClick={handleDownloadAll}
            >
              {isDownloading
                ? `Downloading ${progress?.downloadedCount ?? 0}/${totalCount}`
                : packComplete
                  ? 'Update Offline Pack'
                  : 'Download All Lessons'}
            </Button>
          </div>
        </div>

        {isDownloading && (
          <div className="space-y-1.5 animate-enter" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span>
                Saving {progress?.currentCourse || 'Physics'} lessons locally…
              </span>
              <span className="inline-flex items-center gap-2">
                {progress?.bytesPerSec ? (
                  <span className="text-[#007AFF] dark:text-sky-400">
                    {formatDownloadSpeed(progress.bytesPerSec)}
                  </span>
                ) : null}
                <span>
                  {progress?.downloadedCount ?? 0}/{totalCount} ({progress?.percent ?? 0}%)
                </span>
              </span>
            </div>
            <div className="liquid-progress-track h-2 w-full overflow-hidden">
              <div
                className="liquid-progress-fill liquid-progress-animated h-full w-full transition-transform duration-200 ease-out origin-left"
                style={{ transform: `scaleX(${Math.max(0.03, (progress?.percent ?? 0) / 100)})` }}
              />
            </div>
          </div>
        )}

        {progress?.error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {progress.error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2.5 border-t border-slate-900/10 dark:border-white/10 text-xs text-left">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Curriculum Coverage
            </p>
            <p className="text-slate-600 dark:text-slate-400 tabular-nums">
              {breakdownText}
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Equations &amp; Tools
            </p>
            <p className="text-slate-600 dark:text-slate-400 tabular-nums">
              {summary?.formulasCount ?? ALL_LESSONS.length} formulas · {summary?.constantsCount ?? PHYSICS_CONSTANTS.length} constants · Calculator
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Sync &amp; Storage
            </p>
            <p className="text-slate-600 dark:text-slate-400 tabular-nums">
              {syncStatus.pendingCount > 0
                ? `${syncStatus.pendingCount} progress update${syncStatus.pendingCount === 1 ? '' : 's'} queued`
                : 'Cloud progress synced'}
              {' · '}
              {summary?.estimatedBytes
                ? formatCachedBytes(summary.estimatedBytes)
                : 'Not saved yet'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Top bar variant (`variant="bar"`): shown when offline, syncing/queued, or actively downloading
  if (isOnline && !syncStatus.syncing && syncStatus.pendingCount === 0 && !isDownloading) {
    return null;
  }

  if (isOnline && !isDownloading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`relative z-40 w-full bg-blue-600 dark:bg-blue-700 text-white px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-sm ${className}`}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-center tabular-nums">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>
            Connection restored — Syncing {syncStatus.pendingCount} cached progress update
            {syncStatus.pendingCount === 1 ? '' : 's'} to cloud…
          </span>
        </div>
      </div>
    );
  }

  const courseSummaryLine = summary
    ? summary.courseBreakdown.map((c) => `${c.course}: ${c.cached}/${c.total}`).join(' · ')
    : `0/${totalCount}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative z-40 w-full ${
        isOnline && isDownloading
          ? 'bg-blue-600 dark:bg-blue-700'
          : 'bg-amber-600 dark:bg-amber-700'
      } text-white px-3.5 sm:px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-sm ${className}`}
    >
      <div className="max-w-5xl mx-auto space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
          <div className="inline-flex items-center gap-2 min-w-0 flex-1 text-left">
            {isDownloading ? (
              <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate tabular-nums">
              {isDownloading
                ? `Downloading offline lessons… ${progress?.downloadedCount ?? 0}/${totalCount} (${progress?.percent ?? 0}%)${
                    progress?.bytesPerSec ? ` · ${formatDownloadSpeed(progress.bytesPerSec)}` : ''
                  }`
                : packComplete
                  ? `Offline Mode · All ${totalCount} lessons & formulas cached${
                      syncStatus.pendingCount > 0
                        ? ` · ${syncStatus.pendingCount} queued to sync`
                        : ''
                    }`
                  : `Offline Mode · ${cachedCount}/${totalCount} lessons saved${
                      syncStatus.pendingCount > 0
                        ? ` · ${syncStatus.pendingCount} queued`
                        : ''
                    }`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {!packComplete && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={handleDownloadAll}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-amber-950 px-3 py-1 text-xs font-bold shadow-xs hover:bg-amber-50 disabled:opacity-70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isDownloading
                    ? `Saving ${progress?.downloadedCount ?? 0}/${totalCount}`
                    : 'Download All Lessons'}
                </span>
              </button>
            )}

            {onBrowseOffline && (
              <button
                type="button"
                onClick={onBrowseOffline}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/95 text-amber-950 px-3 py-1 text-xs font-bold shadow-xs hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Open Cached Lessons</span>
                <span className="sm:hidden">Lessons</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              aria-expanded={detailsOpen}
              className="inline-flex items-center gap-1 rounded-full bg-black/15 hover:bg-black/25 px-2.5 py-1 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{detailsOpen ? 'Hide Cache' : 'Cache Status'}</span>
              {detailsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {isDownloading && (
          <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full w-full bg-white transition-transform duration-200 ease-out origin-left rounded-full liquid-progress-animated"
              style={{ transform: `scaleX(${Math.max(0.03, (progress?.percent ?? 0) / 100)})` }}
            />
          </div>
        )}

        {detailsOpen && (
          <div className="animate-enter rounded-2xl bg-black/15 border border-white/15 px-3.5 py-2.5 text-xs grid grid-cols-1 sm:grid-cols-3 gap-2 text-left">
            <div className="space-y-0.5">
              <p className="font-bold text-white/95">
                Lessons Cached ({cachedCount}/{totalCount})
              </p>
              <p className="text-white/85 tabular-nums">{courseSummaryLine}</p>
            </div>
            <div className="space-y-0.5">
              <p className="font-bold text-white/95">Equations &amp; App Shell</p>
              <p className="text-white/85 tabular-nums">
                {summary?.formulasCount ?? ALL_LESSONS.length} formulas · {summary?.constantsCount ?? PHYSICS_CONSTANTS.length} constants ·{' '}
                {summary?.routesWarmed ? 'Offline routes ready' : 'Core shell cached'}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block space-y-0.5">
              <div>
                <p className="font-bold text-white/95">Local Storage &amp; Sync</p>
                <p className="text-white/85 tabular-nums">
                  {formatCachedBytes(summary?.estimatedBytes ?? 0)} · {syncStatus.pendingCount}{' '}
                  pending · {formatCachedTimestamp(summary?.lastDownloadedAtMs ?? null)}
                </p>
              </div>
              {packComplete && (
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={handleDownloadAll}
                  className="sm:mt-1 inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-2.5 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Re-verify All 66</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
