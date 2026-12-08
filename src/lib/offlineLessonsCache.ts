import {
  ALL_LESSONS,
  COURSES_META,
  buildLessonStudyText,
} from '../data/lessons';
import { FORMULA_TOPIC_GROUPS, PHYSICS_CONSTANTS } from '../data/formulas';
import { prefetchAllRoutes } from './routePrefetch';
import type { BuiltInLesson, PhysicsCourse } from '../types';

const OFFLINE_LESSONS_DB = 'isipagham-offline-lessons';
const OFFLINE_LESSONS_VERSION = 1;
const STORE_LESSONS = 'lessons';
const STORE_META = 'meta';
const META_KEY = 'curriculum_pack_v1';
const CACHE_STORAGE_NAME = 'isipagham-offline-curriculum-v1';
const FALLBACK_META_STORAGE_KEY = 'isipagham_offline_pack_meta_v1';

export interface CourseCacheBreakdown {
  course: PhysicsCourse;
  cached: number;
  total: number;
}

export interface OfflineCacheSummary {
  cachedLessonIds: string[];
  cachedLessonsCount: number;
  totalLessonsCount: number;
  courseBreakdown: CourseCacheBreakdown[];
  formulasCount: number;
  constantsCount: number;
  routesWarmed: boolean;
  assetsCachedCount: number;
  estimatedBytes: number;
  packComplete: boolean;
  lastDownloadedAtMs: number | null;
}

export interface OfflineDownloadProgress {
  downloading: boolean;
  downloadedCount: number;
  totalCount: number;
  percent: number;
  currentCourse: PhysicsCourse | null;
  bytesPerSec: number;
  lessonsPerSec: number;
  error: string | null;
}

export interface OfflineCacheSnapshot {
  summary: OfflineCacheSummary;
  progress: OfflineDownloadProgress;
}

interface StoredLessonRecord {
  id: string;
  course: PhysicsCourse;
  byteLength: number;
  cachedAtMs: number;
  lesson: BuiltInLesson;
  studyText: string;
}

interface StoredPackMeta {
  key: string;
  cachedLessonIds: string[];
  formulasCount: number;
  constantsCount: number;
  routesWarmed: boolean;
  assetsCachedCount: number;
  estimatedBytes: number;
  lastDownloadedAtMs: number | null;
}

const COURSE_TOTALS: Record<PhysicsCourse, number> = {
  'Physics 1': ALL_LESSONS.filter((l) => l.course === 'Physics 1').length,
  'Physics 2': ALL_LESSONS.filter((l) => l.course === 'Physics 2').length,
  'Physics 3': ALL_LESSONS.filter((l) => l.course === 'Physics 3').length,
};

const TOTAL_FORMULAS_COUNT = FORMULA_TOPIC_GROUPS.reduce(
  (acc, group) => acc + group.entries.length,
  0
);

function buildCourseBreakdown(cachedIds: Set<string>): CourseCacheBreakdown[] {
  return (['Physics 1', 'Physics 2', 'Physics 3'] as PhysicsCourse[]).map((course) => {
    const cached = ALL_LESSONS.filter(
      (lesson) => lesson.course === course && cachedIds.has(lesson.id)
    ).length;
    return {
      course,
      cached,
      total: COURSE_TOTALS[course],
    };
  });
}

function createInitialSummary(): OfflineCacheSummary {
  const meta = readFallbackMeta();
  const ids = meta?.cachedLessonIds || [];
  const cachedSet = new Set(ids);
  return {
    cachedLessonIds: ids,
    cachedLessonsCount: cachedSet.size,
    totalLessonsCount: ALL_LESSONS.length,
    courseBreakdown: buildCourseBreakdown(cachedSet),
    formulasCount: TOTAL_FORMULAS_COUNT,
    constantsCount: PHYSICS_CONSTANTS.length,
    routesWarmed: Boolean(meta?.routesWarmed),
    assetsCachedCount: meta?.assetsCachedCount || 0,
    estimatedBytes: meta?.estimatedBytes || 0,
    packComplete: cachedSet.size >= ALL_LESSONS.length,
    lastDownloadedAtMs: meta?.lastDownloadedAtMs ?? null,
  };
}

let currentSnapshot: OfflineCacheSnapshot = {
  summary: createInitialSummary(),
  progress: {
    downloading: false,
    downloadedCount: 0,
    totalCount: ALL_LESSONS.length,
    percent: 0,
    currentCourse: null,
    bytesPerSec: 0,
    lessonsPerSec: 0,
    error: null,
  },
};

const listeners = new Set<(snap: OfflineCacheSnapshot) => void>();
let activeDownloadPromise: Promise<OfflineCacheSummary> | null = null;
let hydratedFromStorage = false;

function emitSnapshot() {
  const next: OfflineCacheSnapshot = {
    summary: { ...currentSnapshot.summary },
    progress: { ...currentSnapshot.progress },
  };
  listeners.forEach((cb) => cb(next));
}

function readFallbackMeta(): StoredPackMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(FALLBACK_META_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPackMeta;
    if (!parsed || !Array.isArray(parsed.cachedLessonIds)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeFallbackMeta(meta: StoredPackMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FALLBACK_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function openOfflineLessonsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(OFFLINE_LESSONS_DB, OFFLINE_LESSONS_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LESSONS)) {
        db.createObjectStore(STORE_LESSONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline lessons store'));
  });
}

async function idbReadAllLessonRecords(): Promise<StoredLessonRecord[]> {
  try {
    const db = await openOfflineLessonsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readonly');
      const req = tx.objectStore(STORE_LESSONS).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbReadPackMeta(): Promise<StoredPackMeta | null> {
  try {
    const db = await openOfflineLessonsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(META_KEY);
      req.onsuccess = () => resolve((req.result as StoredPackMeta) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPutLessonBatch(records: StoredLessonRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    const db = await openOfflineLessonsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readwrite');
      const store = tx.objectStore(STORE_LESSONS);
      records.forEach((rec) => store.put(rec));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore IndexedDB quota errors; localStorage metadata still tracks availability
  }
}

async function idbPutPackMeta(meta: StoredPackMeta): Promise<void> {
  writeFallbackMeta(meta);
  try {
    const db = await openOfflineLessonsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

function measureLessonRecord(lesson: BuiltInLesson): StoredLessonRecord {
  const studyText = buildLessonStudyText(lesson);
  const serialized = JSON.stringify({ lesson, studyText });
  const byteLength =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(serialized).length
      : serialized.length * 2;
  return {
    id: lesson.id,
    course: lesson.course,
    byteLength,
    cachedAtMs: Date.now(),
    lesson,
    studyText,
  };
}

function buildSummaryFromSources(
  records: StoredLessonRecord[],
  meta: StoredPackMeta | null
): OfflineCacheSummary {
  const idSet = new Set<string>();
  let totalLessonBytes = 0;

  for (const rec of records) {
    idSet.add(rec.id);
    totalLessonBytes += rec.byteLength || 0;
  }

  if (idSet.size === 0 && meta?.cachedLessonIds?.length) {
    meta.cachedLessonIds.forEach((id) => idSet.add(id));
  }

  const estimatedBytes = Math.max(totalLessonBytes, meta?.estimatedBytes || 0);

  return {
    cachedLessonIds: Array.from(idSet),
    cachedLessonsCount: idSet.size,
    totalLessonsCount: ALL_LESSONS.length,
    courseBreakdown: buildCourseBreakdown(idSet),
    formulasCount: TOTAL_FORMULAS_COUNT,
    constantsCount: PHYSICS_CONSTANTS.length,
    routesWarmed: Boolean(meta?.routesWarmed),
    assetsCachedCount: meta?.assetsCachedCount || 0,
    estimatedBytes,
    packComplete: idSet.size >= ALL_LESSONS.length,
    lastDownloadedAtMs: meta?.lastDownloadedAtMs ?? null,
  };
}

export async function refreshOfflineCacheSummary(): Promise<OfflineCacheSummary> {
  const [records, idbMeta] = await Promise.all([
    idbReadAllLessonRecords(),
    idbReadPackMeta(),
  ]);
  const meta = idbMeta || readFallbackMeta();
  const summary = buildSummaryFromSources(records, meta);
  currentSnapshot = {
    ...currentSnapshot,
    summary,
  };
  hydratedFromStorage = true;
  emitSnapshot();
  return summary;
}

export async function cacheSingleLessonOffline(lesson: BuiltInLesson): Promise<void> {
  if (!lesson) return;
  const record = measureLessonRecord(lesson);
  await idbPutLessonBatch([record]);

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_STORAGE_NAME);
      const base = import.meta.env.BASE_URL || '/';
      const payload = JSON.stringify({ lesson: record.lesson, studyText: record.studyText });
      await cache.put(
        `${base}offline-pack/lessons/${encodeURIComponent(lesson.id)}.json`,
        new Response(payload, {
          headers: { 'Content-Type': 'application/json' },
        })
      );
    } catch {
      // ignore Cache Storage unavailability
    }
  }

  const existingIds = new Set(currentSnapshot.summary.cachedLessonIds);
  if (!existingIds.has(lesson.id)) {
    existingIds.add(lesson.id);
    const meta = (await idbReadPackMeta()) || readFallbackMeta();
    const updatedMeta: StoredPackMeta = {
      key: META_KEY,
      cachedLessonIds: Array.from(existingIds),
      formulasCount: TOTAL_FORMULAS_COUNT,
      constantsCount: PHYSICS_CONSTANTS.length,
      routesWarmed: Boolean(meta?.routesWarmed),
      assetsCachedCount: meta?.assetsCachedCount || 0,
      estimatedBytes: (meta?.estimatedBytes || 0) + record.byteLength,
      lastDownloadedAtMs: meta?.lastDownloadedAtMs ?? Date.now(),
    };
    await idbPutPackMeta(updatedMeta);
    await refreshOfflineCacheSummary();
  }
}

export async function getCachedLessonOffline(lessonId: string): Promise<BuiltInLesson | null> {
  try {
    const db = await openOfflineLessonsDb();
    const rec = await new Promise<StoredLessonRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_LESSONS, 'readonly');
      const req = tx.objectStore(STORE_LESSONS).get(lessonId);
      req.onsuccess = () => resolve((req.result as StoredLessonRecord) || null);
      req.onerror = () => reject(req.error);
    });
    if (rec?.lesson) return rec.lesson;
  } catch {
    // fallback to Cache Storage
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CACHE_STORAGE_NAME);
      const base = import.meta.env.BASE_URL || '/';
      const res = await cache.match(
        `${base}offline-pack/lessons/${encodeURIComponent(lessonId)}.json`
      );
      if (res) {
        const data = (await res.json()) as { lesson?: BuiltInLesson };
        if (data?.lesson) return data.lesson;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function downloadAllLessonsForOffline(): Promise<OfflineCacheSummary> {
  if (activeDownloadPromise) {
    return activeDownloadPromise;
  }

  activeDownloadPromise = (async () => {
    const total = ALL_LESSONS.length;
    const downloadStartedAt =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    currentSnapshot = {
      ...currentSnapshot,
      progress: {
        downloading: true,
        downloadedCount: 0,
        totalCount: total,
        percent: 0,
        currentCourse: ALL_LESSONS[0]?.course || 'Physics 1',
        bytesPerSec: 0,
        lessonsPerSec: 0,
        error: null,
      },
    };
    emitSnapshot();

    try {
      const base = import.meta.env.BASE_URL || '/';
      const cache =
        typeof window !== 'undefined' && 'caches' in window
          ? await window.caches.open(CACHE_STORAGE_NAME).catch(() => null)
          : null;

      let totalBytes = 0;
      let assetsCachedCount = 0;
      let routesWarmed = false;

      // 1. Warm lazy route chunks so Lessons, Formulas, Study, and 3D Lab load offline
      prefetchAllRoutes();
      routesWarmed = true;

      // 2. Cache formulas, constants, and course metadata payload
      const formulasPayload = JSON.stringify({
        courses: COURSES_META,
        formulas: FORMULA_TOPIC_GROUPS.map((g) => ({
          id: g.id,
          course: g.course,
          title: g.title,
          entriesCount: g.entries.length,
        })),
        constants: PHYSICS_CONSTANTS,
      });
      const formulasBytes =
        typeof TextEncoder !== 'undefined'
          ? new TextEncoder().encode(formulasPayload).length
          : formulasPayload.length * 2;
      totalBytes += formulasBytes;

      if (cache) {
        await cache
          .put(
            `${base}offline-pack/formulas.json`,
            new Response(formulasPayload, {
              headers: { 'Content-Type': 'application/json' },
            })
          )
          .catch(() => undefined);
        assetsCachedCount += 1;
      }

      // 3. When online, cache core app shell routes and icons into Cache Storage
      if (typeof navigator !== 'undefined' && navigator.onLine !== false && cache) {
        const coreUrls = [
          `${base}`,
          `${base}lessons`,
          `${base}formulas`,
          `${base}study`,
          `${base}manifest.webmanifest`,
          `${base}isipagham-icon-192.png`,
          `${base}isipagham-icon-512.png`,
        ];

        await Promise.all(
          coreUrls.map(async (url) => {
            try {
              const res = await fetch(url, { cache: 'reload' });
              if (res.ok) {
                const clone = res.clone();
                await cache.put(url, clone);
                assetsCachedCount += 1;
              }
            } catch {
              // ignore individual shell asset miss (e.g. dev mode route)
            }
          })
        );
      }

      // 4. Persist all 66 lessons in batches so UI updates live & smoothly
      const BATCH_SIZE = 11;
      const allIds: string[] = [];

      for (let i = 0; i < total; i += BATCH_SIZE) {
        const slice = ALL_LESSONS.slice(i, i + BATCH_SIZE);
        const batchRecords: StoredLessonRecord[] = [];

        for (const lesson of slice) {
          const rec = measureLessonRecord(lesson);
          batchRecords.push(rec);
          totalBytes += rec.byteLength;
          allIds.push(lesson.id);

          if (cache) {
            const payload = JSON.stringify({
              lesson: rec.lesson,
              studyText: rec.studyText,
            });
            await cache
              .put(
                `${base}offline-pack/lessons/${encodeURIComponent(lesson.id)}.json`,
                new Response(payload, {
                  headers: { 'Content-Type': 'application/json' },
                })
              )
              .catch(() => undefined);
          }
        }

        await idbPutLessonBatch(batchRecords);

        const doneCount = Math.min(total, i + slice.length);
        const lastCourse = slice[slice.length - 1]?.course || null;
        const nowMs =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        const elapsedSec = Math.max(0.05, (nowMs - downloadStartedAt) / 1000);
        currentSnapshot = {
          ...currentSnapshot,
          progress: {
            downloading: true,
            downloadedCount: doneCount,
            totalCount: total,
            percent: Math.round((doneCount / total) * 100),
            currentCourse: lastCourse,
            bytesPerSec: Math.round(totalBytes / elapsedSec),
            lessonsPerSec: Math.round(doneCount / elapsedSec),
            error: null,
          },
        };
        emitSnapshot();

        // Yield to main thread so progress & speed updates paint smoothly
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 25);
        });
      }

      const meta: StoredPackMeta = {
        key: META_KEY,
        cachedLessonIds: allIds,
        formulasCount: TOTAL_FORMULAS_COUNT,
        constantsCount: PHYSICS_CONSTANTS.length,
        routesWarmed,
        assetsCachedCount,
        estimatedBytes: totalBytes,
        lastDownloadedAtMs: Date.now(),
      };

      await idbPutPackMeta(meta);
      const summary = await refreshOfflineCacheSummary();

      currentSnapshot = {
        summary,
        progress: {
          downloading: false,
          downloadedCount: total,
          totalCount: total,
          percent: 100,
          currentCourse: null,
          bytesPerSec: 0,
          lessonsPerSec: 0,
          error: null,
        },
      };
      emitSnapshot();
      return summary;
    } catch (err) {
      currentSnapshot = {
        ...currentSnapshot,
        progress: {
          ...currentSnapshot.progress,
          downloading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Could not complete offline download. Please try again.',
        },
      };
      emitSnapshot();
      return currentSnapshot.summary;
    } finally {
      activeDownloadPromise = null;
    }
  })();

  return activeDownloadPromise;
}

export function subscribeOfflineCacheStatus(
  cb: (snapshot: OfflineCacheSnapshot) => void
): () => void {
  listeners.add(cb);
  cb({
    summary: { ...currentSnapshot.summary },
    progress: { ...currentSnapshot.progress },
  });

  if (!hydratedFromStorage && typeof window !== 'undefined') {
    void refreshOfflineCacheSummary();
  }

  return () => {
    listeners.delete(cb);
  };
}

export function formatCachedBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDownloadSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '';
  const kb = bytesPerSec / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB/s`;
  return `${(kb / 1024).toFixed(1)} MB/s`;
}

export function formatCachedTimestamp(ms: number | null): string {
  if (!ms) return 'Not downloaded yet';
  const diffMin = Math.round((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Saved just now';
  if (diffMin < 60) return `Saved ${diffMin}m ago`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `Saved ${diffHours}h ago`;
  return `Saved ${new Date(ms).toLocaleDateString()}`;
}
