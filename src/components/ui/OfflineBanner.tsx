import React, { useEffect, useState } from 'react';
import { BookOpen, RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import {
  subscribeOfflineSyncStatus,
  type OfflineSyncStatus,
} from '../../lib/offlineProgressSync';

interface OfflineBannerProps {
  className?: string;
  onBrowseOffline?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  className = '',
  onBrowseOffline,
}) => {
  const isOnline = useOnlineStatus();
  const [syncStatus, setSyncStatus] = useState<OfflineSyncStatus>({
    pendingCount: 0,
    syncing: false,
    lastSyncedAtMs: null,
  });

  useEffect(() => {
    return subscribeOfflineSyncStatus(setSyncStatus);
  }, []);

  if (isOnline && !syncStatus.syncing && syncStatus.pendingCount === 0) {
    return null;
  }

  if (isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`relative z-40 w-full bg-blue-600 dark:bg-blue-700 text-white px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-sm ${className}`}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-center">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>
            Connection restored — Syncing {syncStatus.pendingCount} cached progress update
            {syncStatus.pendingCount === 1 ? '' : 's'} to cloud…
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative z-40 w-full bg-amber-600 dark:bg-amber-700 text-white px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] shadow-sm ${className}`}
    >
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs sm:text-sm font-semibold text-center">
        <div className="inline-flex items-center gap-2 min-w-0">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {syncStatus.pendingCount > 0
              ? `Offline Mode — ${syncStatus.pendingCount} progress update${
                  syncStatus.pendingCount === 1 ? '' : 's'
                } cached locally and will sync automatically when online.`
              : 'Offline Mode — All 66 Physics lessons are cached. Study progress is cached locally and syncs automatically once you reconnect.'}
          </span>
        </div>
        {onBrowseOffline && (
          <button
            type="button"
            onClick={onBrowseOffline}
            className="inline-flex items-center gap-1.5 rounded-full bg-white text-amber-900 px-3 py-1 text-xs font-bold shadow-xs hover:bg-amber-50 transition-colors cursor-pointer shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Cached Lessons</span>
          </button>
        )}
      </div>
    </div>
  );
};
