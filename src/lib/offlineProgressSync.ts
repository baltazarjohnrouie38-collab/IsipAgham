import type { User } from 'firebase/auth';
import { Timestamp } from 'firebase/firestore';
import { firebaseConfig } from './firebase';
import type { ChecklistKey, FlashcardItem, PhysicsCourse, UserProfile } from '../types';

export const OFFLINE_SYNC_DB_NAME = 'isipagham-offline-sync';
export const OFFLINE_SYNC_DB_VERSION = 1;
export const PROGRESS_SYNC_TAG = 'isipagham-progress-sync';

const STORE_SNAPSHOTS = 'progressSnapshots';
const STORE_QUEUE = 'progressQueue';
const STORE_CONFIG = 'syncConfig';

export type OfflineProgressMutationKind =
  | 'xp_award'
  | 'lesson_toggle'
  | 'checklist_toggle'
  | 'course_visited'
  | 'profile_patch'
  | 'quiz_attempt'
  | 'study_session'
  | 'flashcard_review';

export interface OfflineProgressMutation {
  id: string;
  uid: string;
  kind: OfflineProgressMutationKind;
  payload: Record<string, unknown>;
  createdAtMs: number;
}

export interface CachedProgressSnapshot {
  uid: string;
  username: string;
  email: string;
  nickname: string;
  avatarUrl: string;
  course: PhysicsCourse;
  darkMode: boolean;
  pomodoroWorkMin: number;
  pomodoroBreakMin: number;
  dailyGoalMinutes: number;
  notificationsEnabled: boolean;
  notificationTime: string;
  fcmToken?: string;
  xp: number;
  weeklyXp: number;
  weekKey: string;
  streakDays: number;
  lastStudyDate: string;
  todayStudyDate: string;
  todayStudySeconds: number;
  totalStudySeconds: number;
  cardsReviewedCount: number;
  aiQuestionsAsked: number;
  lessonsCompleted: string[];
  visitedCourses: PhysicsCourse[];
  checklist: Partial<Record<ChecklistKey, boolean>>;
  achievements?: Partial<Record<import('../types').AchievementId, number>>;
  perfectQuizCount?: number;
  highScoreQuizCount?: number;
  leaderboardJoined: boolean;
  updatedAtMs: number;
}

export interface OfflineSyncStatus {
  pendingCount: number;
  syncing: boolean;
  lastSyncedAtMs: number | null;
}

type FlushCallback = (mutations: OfflineProgressMutation[]) => Promise<string[]>;

let flushCallback: FlushCallback | null = null;
let flushInFlight: Promise<number> | null = null;
let workerReadyPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let listenersInitialized = false;
const statusListeners = new Set<(status: OfflineSyncStatus) => void>();
let currentStatus: OfflineSyncStatus = {
  pendingCount: 0,
  syncing: false,
  lastSyncedAtMs: null,
};

function emitStatus(partial: Partial<OfflineSyncStatus>) {
  currentStatus = { ...currentStatus, ...partial };
  statusListeners.forEach((cb) => cb(currentStatus));
}

export function isNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export function makeOfflineMutationId(prefix = 'sync'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function openClientSyncDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(OFFLINE_SYNC_DB_NAME, OFFLINE_SYNC_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'uid' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const queueStore = db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        queueStore.createIndex('by_uid', 'uid', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CONFIG)) {
        db.createObjectStore(STORE_CONFIG, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

async function idbReadSnapshot(uid: string): Promise<CachedProgressSnapshot | null> {
  try {
    const db = await openClientSyncDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).get(uid);
      req.onsuccess = () => resolve((req.result as CachedProgressSnapshot) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbWriteSnapshot(snapshot: CachedProgressSnapshot): Promise<void> {
  try {
    const db = await openClientSyncDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage quota errors
  }
}

async function idbReadQueue(uid: string): Promise<OfflineProgressMutation[]> {
  try {
    const db = await openClientSyncDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const store = tx.objectStore(STORE_QUEUE);
      const req = store.index('by_uid').getAll(uid);
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as OfflineProgressMutation[]) : [];
        list.sort((a, b) => a.createdAtMs - b.createdAtMs);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPutMutation(mutation: OfflineProgressMutation): Promise<void> {
  try {
    const db = await openClientSyncDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(mutation);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

async function idbDeleteMutations(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const db = await openClientSyncDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      ids.forEach((id) => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

async function idbClearUser(uid: string): Promise<void> {
  try {
    const items = await idbReadQueue(uid);
    const db = await openClientSyncDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SNAPSHOTS, STORE_QUEUE], 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).delete(uid);
      const queueStore = tx.objectStore(STORE_QUEUE);
      items.forEach((item) => queueStore.delete(item.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function ensureFirebaseSyncWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (!workerReadyPromise) {
    workerReadyPromise = (async () => {
      try {
        const existing = await navigator.serviceWorker.getRegistration('/');
        if (existing) {
          return existing;
        }
        if (!import.meta.env.PROD) {
          return await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
        }
        return await navigator.serviceWorker.ready;
      } catch {
        return null;
      }
    })();
  }
  return workerReadyPromise;
}

async function getTargetWorker(): Promise<ServiceWorker | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (navigator.serviceWorker.controller) {
    return navigator.serviceWorker.controller;
  }
  const reg = await ensureFirebaseSyncWorker();
  return reg?.active || reg?.waiting || reg?.installing || null;
}

async function postToWorker<T = unknown>(
  message: Record<string, unknown>,
  expectReply = false
): Promise<T | null> {
  const worker = await getTargetWorker();
  if (!worker) return null;

  if (!expectReply) {
    try {
      worker.postMessage(message);
    } catch {
      // ignore
    }
    return null;
  }

  return await new Promise<T | null>((resolve) => {
    try {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => resolve(null), 1500);
      channel.port1.onmessage = (evt) => {
        window.clearTimeout(timer);
        resolve((evt.data as T) ?? null);
      };
      worker.postMessage(message, [channel.port2]);
    } catch {
      resolve(null);
    }
  });
}

export function profileToSnapshot(profile: UserProfile): CachedProgressSnapshot {
  return {
    uid: profile.uid,
    username: profile.username,
    email: profile.email || '',
    nickname: profile.nickname,
    avatarUrl: profile.avatarUrl || '',
    course: profile.course,
    darkMode: Boolean(profile.darkMode),
    pomodoroWorkMin: profile.pomodoroWorkMin || 25,
    pomodoroBreakMin: profile.pomodoroBreakMin || 5,
    dailyGoalMinutes: profile.dailyGoalMinutes || 15,
    notificationsEnabled: Boolean(profile.notificationsEnabled),
    notificationTime: profile.notificationTime || '19:00',
    ...(profile.fcmToken ? { fcmToken: profile.fcmToken } : {}),
    xp: profile.xp || 0,
    weeklyXp: profile.weeklyXp || 0,
    weekKey: profile.weekKey || '',
    streakDays: profile.streakDays || 0,
    lastStudyDate: profile.lastStudyDate || '',
    todayStudyDate: profile.todayStudyDate || '',
    todayStudySeconds: profile.todayStudySeconds || 0,
    totalStudySeconds: profile.totalStudySeconds || 0,
    cardsReviewedCount: profile.cardsReviewedCount || 0,
    aiQuestionsAsked: profile.aiQuestionsAsked || 0,
    lessonsCompleted: Array.isArray(profile.lessonsCompleted) ? [...profile.lessonsCompleted] : [],
    visitedCourses: Array.isArray(profile.visitedCourses) ? [...profile.visitedCourses] : [],
    checklist: { ...(profile.checklist || {}) },
    achievements: { ...(profile.achievements || {}) },
    perfectQuizCount: profile.perfectQuizCount || 0,
    highScoreQuizCount: profile.highScoreQuizCount || 0,
    leaderboardJoined: Boolean(profile.leaderboardJoined),
    updatedAtMs: Date.now(),
  };
}

export function applyPendingMutationsToProfile(
  baseProfile: UserProfile,
  mutations: OfflineProgressMutation[]
): UserProfile {
  if (mutations.length === 0) return baseProfile;
  const next: UserProfile = {
    ...baseProfile,
    lessonsCompleted: [...(baseProfile.lessonsCompleted || [])],
    visitedCourses: [...(baseProfile.visitedCourses || [])],
    checklist: { ...(baseProfile.checklist || {}) },
    achievements: { ...(baseProfile.achievements || {}) },
    perfectQuizCount: baseProfile.perfectQuizCount || 0,
    highScoreQuizCount: baseProfile.highScoreQuizCount || 0,
  };

  for (const mut of mutations) {
    const p = mut.payload;
    if (mut.kind === 'xp_award') {
      const addedXp = Math.max(0, Math.round(Number(p.deltaXp) || 0));
      const weekKey = String(p.weekKey || next.weekKey || '');
      const today = String(p.localDateKey || next.todayStudyDate || '');
      const yesterday = String(p.yesterdayDateKey || '');

      next.xp = Math.min(1000000, Math.max(0, (next.xp || 0) + addedXp));
      const baseWeekly = next.weekKey === weekKey ? next.weeklyXp || 0 : 0;
      next.weeklyXp = Math.min(1000000, baseWeekly + addedXp);
      next.weekKey = weekKey;

      let streak = next.streakDays || 0;
      if (next.lastStudyDate === today) {
        streak = Math.max(1, streak);
      } else if (yesterday && next.lastStudyDate === yesterday) {
        streak = streak + 1;
      } else if (!next.lastStudyDate || next.lastStudyDate < today) {
        streak = 1;
      }
      next.streakDays = streak;
      next.lastStudyDate = today;

      const addedSec = Math.max(0, Math.round(Number(p.studySeconds) || 0));
      const baseTodaySec = next.todayStudyDate === today ? next.todayStudySeconds || 0 : 0;
      next.todayStudyDate = today;
      next.todayStudySeconds = baseTodaySec + addedSec;
      if (addedSec > 0) {
        next.totalStudySeconds = Math.min(100000000, (next.totalStudySeconds || 0) + addedSec);
      }
      if (p.cardsReviewed) {
        next.cardsReviewedCount = Math.min(
          10000000,
          (next.cardsReviewedCount || 0) + Math.max(0, Math.round(Number(p.cardsReviewed) || 0))
        );
      }
      if (p.aiQuestions) {
        next.aiQuestionsAsked = Math.min(
          1000000,
          (next.aiQuestionsAsked || 0) + Math.max(0, Math.round(Number(p.aiQuestions) || 0))
        );
      }
      if (Array.isArray(p.lessonsCompletedToAdd)) {
        const merged = new Set(next.lessonsCompleted);
        (p.lessonsCompletedToAdd as string[]).forEach((id) => merged.add(id));
        next.lessonsCompleted = Array.from(merged).slice(0, 100);
      }
      if (typeof p.perfectQuizDelta === 'number' && p.perfectQuizDelta > 0) {
        next.perfectQuizCount = Math.min(10000, (next.perfectQuizCount || 0) + p.perfectQuizDelta);
      }
      if (typeof p.highScoreQuizDelta === 'number' && p.highScoreQuizDelta > 0) {
        next.highScoreQuizCount = Math.min(10000, (next.highScoreQuizCount || 0) + p.highScoreQuizDelta);
      }
      if (p.achievementsPatch && typeof p.achievementsPatch === 'object') {
        next.achievements = {
          ...(next.achievements || {}),
          ...(p.achievementsPatch as Partial<Record<import('../types').AchievementId, number>>),
        };
      }
    } else if (mut.kind === 'lesson_toggle') {
      const lessonId = String(p.lessonId || '');
      if (lessonId) {
        next.lessonsCompleted = p.done
          ? Array.from(new Set([...next.lessonsCompleted, lessonId])).slice(0, 100)
          : next.lessonsCompleted.filter((id) => id !== lessonId);
      }
    } else if (mut.kind === 'checklist_toggle') {
      const key = String(p.key || '') as ChecklistKey;
      if (key) {
        next.checklist = { ...next.checklist, [key]: Boolean(p.done) };
      }
    } else if (mut.kind === 'course_visited') {
      const course = p.course as PhysicsCourse;
      if (course && !next.visitedCourses.includes(course)) {
        next.visitedCourses = [...next.visitedCourses, course].slice(0, 3);
      }
      if (next.visitedCourses.length === 3) {
        next.checklist = { ...next.checklist, open_3d_all_courses: true };
      }
    } else if (mut.kind === 'profile_patch' && p.updates && typeof p.updates === 'object') {
      Object.assign(next, p.updates as Partial<UserProfile>);
    }
  }

  return next;
}

export async function cacheUserProgressSnapshot(profile: UserProfile): Promise<void> {
  const snapshot = profileToSnapshot(profile);
  await idbWriteSnapshot(snapshot);
  await postToWorker({
    type: 'ISIPAGHAM_CACHE_USER_PROGRESS',
    snapshot,
  });
}

export async function getCachedUserProgress(uid: string): Promise<{
  snapshot: UserProfile | null;
  pendingMutations: OfflineProgressMutation[];
}> {
  const workerRes = await postToWorker<{
    ok?: boolean;
    snapshot?: CachedProgressSnapshot | null;
    pendingMutations?: OfflineProgressMutation[];
  }>(
    {
      type: 'ISIPAGHAM_GET_CACHED_PROGRESS',
      uid,
    },
    true
  );

  const snapshot = workerRes?.snapshot ?? (await idbReadSnapshot(uid));
  const pendingMutations = Array.isArray(workerRes?.pendingMutations)
    ? workerRes.pendingMutations
    : await idbReadQueue(uid);

  emitStatus({ pendingCount: pendingMutations.length });

  if (!snapshot) {
    return { snapshot: null, pendingMutations };
  }

  const ts = Timestamp.fromMillis(snapshot.updatedAtMs || Date.now());
  const baseProfile: UserProfile = {
    ...snapshot,
    createdAt: ts,
    updatedAt: ts,
  };
  return {
    snapshot: applyPendingMutationsToProfile(baseProfile, pendingMutations),
    pendingMutations,
  };
}

export async function syncAuthContextWithWorker(user: User | null): Promise<void> {
  if (!user) {
    await postToWorker({
      type: 'ISIPAGHAM_SW_SET_AUTH_CONTEXT',
      uid: null,
      idToken: null,
    });
    return;
  }

  try {
    const tokenResult = await user.getIdTokenResult();
    const expiresAtMs = Date.parse(tokenResult.expirationTime) || Date.now() + 50 * 60 * 1000;
    await postToWorker({
      type: 'ISIPAGHAM_SW_SET_AUTH_CONTEXT',
      uid: user.uid,
      idToken: tokenResult.token,
      expiresAtMs,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
    });
  } catch {
    // offline or transient token fetch failure; still ensure project/db config
    await postToWorker({
      type: 'ISIPAGHAM_SW_SET_AUTH_CONTEXT',
      uid: user.uid,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
    });
  }
}

export async function enqueueOfflineProgressMutation(params: {
  uid: string;
  kind: OfflineProgressMutationKind;
  payload: Record<string, unknown>;
  id?: string;
}): Promise<OfflineProgressMutation> {
  const mutation: OfflineProgressMutation = {
    id: params.id || makeOfflineMutationId(params.kind),
    uid: params.uid,
    kind: params.kind,
    payload: params.payload,
    createdAtMs: Date.now(),
  };

  await idbPutMutation(mutation);
  const workerRes = await postToWorker<{ pendingCount?: number }>(
    {
      type: 'ISIPAGHAM_QUEUE_PROGRESS_MUTATION',
      mutation,
    },
    Boolean(getTargetWorker)
  );

  const reg = await ensureFirebaseSyncWorker();
  const syncReg = reg as (ServiceWorkerRegistration & {
    sync?: { register: (tag: string) => Promise<void> };
  }) | null;
  if (syncReg?.sync && typeof syncReg.sync.register === 'function') {
    await syncReg.sync.register(PROGRESS_SYNC_TAG).catch(() => undefined);
  }

  const queue = await idbReadQueue(params.uid);
  emitStatus({ pendingCount: workerRes?.pendingCount ?? queue.length });
  return mutation;
}

export async function queueOfflineStudySetFlashcards(
  uid: string,
  setId: string,
  flashcards: FlashcardItem[]
): Promise<void> {
  await enqueueOfflineProgressMutation({
    id: `fc_${setId}`,
    uid,
    kind: 'flashcard_review',
    payload: {
      setId,
      flashcards: flashcards.slice(0, 50),
    },
  });
}

export function registerOfflineFlushHandler(handler: FlushCallback): () => void {
  flushCallback = handler;
  return () => {
    if (flushCallback === handler) {
      flushCallback = null;
    }
  };
}

export async function flushOfflineProgressQueue(uid: string): Promise<number> {
  if (!uid || !isNavigatorOnline() || !flushCallback) {
    return 0;
  }
  if (flushInFlight) {
    return flushInFlight;
  }

  flushInFlight = (async () => {
    const queue = await idbReadQueue(uid);
    if (queue.length === 0) {
      emitStatus({ pendingCount: 0, syncing: false });
      return 0;
    }

    emitStatus({ pendingCount: queue.length, syncing: true });
    try {
      const syncedIds = await flushCallback!(queue);
      if (syncedIds.length > 0) {
        await idbDeleteMutations(syncedIds);
        await postToWorker({
          type: 'ISIPAGHAM_MARK_MUTATIONS_SYNCED',
          uid,
          ids: syncedIds,
        });
      }
      const remaining = await idbReadQueue(uid);
      emitStatus({
        pendingCount: remaining.length,
        syncing: false,
        lastSyncedAtMs: syncedIds.length > 0 ? Date.now() : currentStatus.lastSyncedAtMs,
      });
      return syncedIds.length;
    } catch {
      const remaining = await idbReadQueue(uid);
      emitStatus({ pendingCount: remaining.length, syncing: false });
      return 0;
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
}

export function initOfflineProgressSyncService(getCurrentUid: () => string | null): () => void {
  if (typeof window === 'undefined') return () => undefined;
  void ensureFirebaseSyncWorker();

  if (listenersInitialized) {
    return () => undefined;
  }
  listenersInitialized = true;

  const triggerSync = () => {
    const uid = getCurrentUid();
    if (!uid || !isNavigatorOnline()) return;
    void flushOfflineProgressQueue(uid);
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      triggerSync();
    }
  };

  const handleWorkerMessage = (event: MessageEvent) => {
    const data = event.data || {};
    if (data.type === 'ISIPAGHAM_FLUSH_PROGRESS_QUEUE') {
      const targetUid = (data.uid as string | null) || getCurrentUid();
      const port = event.ports && event.ports[0];
      if (!targetUid || !isNavigatorOnline() || !flushCallback) {
        port?.postMessage({ handled: false });
        return;
      }
      void flushOfflineProgressQueue(targetUid)
        .then((syncedCount) => {
          port?.postMessage({ handled: true, syncedCount });
        })
        .catch(() => {
          port?.postMessage({ handled: false });
        });
    } else if (data.type === 'ISIPAGHAM_SYNC_COMPLETED') {
      const pendingCount = Number(data.pendingCount || 0);
      emitStatus({
        pendingCount,
        syncing: false,
        lastSyncedAtMs: data.syncedCount > 0 ? Date.now() : currentStatus.lastSyncedAtMs,
      });
    } else if (data.type === 'ISIPAGHAM_SYNC_STATUS') {
      emitStatus({
        pendingCount: Number(data.pendingCount || 0),
      });
    }
  };

  window.addEventListener('online', triggerSync);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  navigator.serviceWorker?.addEventListener('message', handleWorkerMessage);

  return () => {
    listenersInitialized = false;
    window.removeEventListener('online', triggerSync);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    navigator.serviceWorker?.removeEventListener('message', handleWorkerMessage);
  };
}

export function subscribeOfflineSyncStatus(
  cb: (status: OfflineSyncStatus) => void
): () => void {
  statusListeners.add(cb);
  cb(currentStatus);
  return () => {
    statusListeners.delete(cb);
  };
}

export async function refreshPendingSyncCount(uid: string | null): Promise<number> {
  if (!uid) {
    emitStatus({ pendingCount: 0, syncing: false });
    return 0;
  }
  const queue = await idbReadQueue(uid);
  emitStatus({ pendingCount: queue.length });
  return queue.length;
}

export async function clearOfflineProgressForUser(
  uid: string,
  options?: { clearPersisted?: boolean }
): Promise<void> {
  if (options?.clearPersisted) {
    await idbClearUser(uid);
    emitStatus({ pendingCount: 0, syncing: false });
  }
  await postToWorker({
    type: 'ISIPAGHAM_CLEAR_USER_SYNC',
    uid,
    clearPersisted: Boolean(options?.clearPersisted),
  });
}
