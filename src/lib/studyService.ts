import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Query,
  type DocumentData,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isOfflineOrTransientFirestoreError,
  OperationType,
} from './firebase';
import {
  enqueueOfflineProgressMutation,
  isNavigatorOnline,
  queueOfflineStudySetFlashcards,
} from './offlineProgressSync';
import type {
  AiChatSession,
  AiMessage,
  FlashcardItem,
  LeaderboardEntry,
  MaterialSourceType,
  PhysicsCourse,
  QuizAttempt,
  QuizQuestion,
  SM2Rating,
  StudyMaterial,
  StudySession,
  StudySet,
  VisualizerScenario,
} from '../types';

export function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeFirestoreId(raw: string | undefined | null, fallback = 'item'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCourse(raw: string | undefined | null): PhysicsCourse {
  if (raw === 'Physics 1' || raw === 'Physics 2' || raw === 'Physics 3') {
    return raw;
  }
  return 'Physics 1';
}

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return tb - ta;
  });
}

function reportSnapshotError(
  error: unknown,
  operationType: OperationType,
  path: string
) {
  if (!auth.currentUser || isOfflineOrTransientFirestoreError(error)) return;
  const code = (error as { code?: string })?.code ?? '';
  if (code === 'permission-denied') {
    console.warn(`Firestore listener permission notice (${operationType} ${path}):`, code);
    return;
  }
  console.warn(`Firestore listener warning (${operationType} ${path}):`, error);
}

interface MultiplexedChannel<T> {
  listeners: Set<(items: T[]) => void>;
  unsubFirestore: () => void;
  hasData: boolean;
  lastData: T[];
}

const activeChannels = new Map<string, MultiplexedChannel<unknown>>();

function subscribeMultiplexedUserCollection<T>(
  cacheKey: string,
  q: Query<DocumentData>,
  opPath: string,
  mapDocs: (snapDocs: Array<{ data: () => DocumentData }>) => T[],
  onData: (items: T[]) => void
): () => void {
  let channel = activeChannels.get(cacheKey) as MultiplexedChannel<T> | undefined;

  if (!channel) {
    const listeners = new Set<(items: T[]) => void>();
    const createdChannel: MultiplexedChannel<T> = {
      listeners,
      hasData: false,
      lastData: [],
      unsubFirestore: () => {},
    };
    activeChannels.set(cacheKey, createdChannel as MultiplexedChannel<unknown>);

    createdChannel.unsubFirestore = onSnapshot(
      q,
      (snap) => {
        const items = mapDocs(snap.docs);
        createdChannel.hasData = true;
        createdChannel.lastData = items;
        createdChannel.listeners.forEach((cb) => cb(items));
      },
      (error) => {
        reportSnapshotError(error, OperationType.LIST, opPath);
      }
    );
    channel = createdChannel;
  }

  channel.listeners.add(onData);
  if (channel.hasData) {
    onData(channel.lastData);
  }

  return () => {
    const existing = activeChannels.get(cacheKey) as MultiplexedChannel<T> | undefined;
    if (!existing) return;
    existing.listeners.delete(onData);
    if (existing.listeners.size === 0) {
      existing.unsubFirestore();
      activeChannels.delete(cacheKey);
    }
  };
}

export function subscribeMaterials(
  userId: string,
  onData: (items: StudyMaterial[]) => void
) {
  const q = query(
    collection(db, 'materials'),
    where('userId', '==', userId),
    limit(150)
  );
  return subscribeMultiplexedUserCollection(
    `materials:${userId}`,
    q,
    'materials',
    (docs) => sortByCreatedDesc(docs.map((d) => d.data() as StudyMaterial)),
    onData
  );
}

export function subscribeStudySets(
  userId: string,
  onData: (items: StudySet[]) => void
) {
  const q = query(
    collection(db, 'studySets'),
    where('userId', '==', userId),
    limit(150)
  );
  return subscribeMultiplexedUserCollection(
    `studySets:${userId}`,
    q,
    'studySets',
    (docs) => sortByCreatedDesc(docs.map((d) => d.data() as StudySet)),
    onData
  );
}

export async function saveStudyMaterial(params: {
  userId: string;
  title: string;
  course: PhysicsCourse;
  sourceType: MaterialSourceType;
  extractedText: string;
  previewImageUrl?: string;
}): Promise<string> {
  const id = makeDocId('mat');
  const cleanTitle = params.title.trim().slice(0, 160) || 'Untitled Material';
  const cleanText = params.extractedText.trim().slice(0, 95000) || 'Study notes';
  const cleanCourse = sanitizeCourse(params.course);
  const cleanPreview =
    typeof params.previewImageUrl === 'string' &&
    params.previewImageUrl.length <= 120000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(params.previewImageUrl)
      ? params.previewImageUrl
      : undefined;

  try {
    await setDoc(doc(db, 'materials', id), {
      id,
      userId: params.userId,
      title: cleanTitle,
      course: cleanCourse,
      sourceType: params.sourceType,
      extractedText: cleanText,
      ...(cleanPreview ? { previewImageUrl: cleanPreview } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `materials/${id}`);
  }
}

export async function deleteStudyMaterial(materialId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'materials', materialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `materials/${materialId}`);
  }
}

export async function saveStudySet(params: {
  userId: string;
  materialId: string;
  lessonId?: string;
  title: string;
  course: PhysicsCourse;
  reviewerSummary: string;
  flashcards: Array<{ front: string; back: string }>;
  quizQuestions: Array<{
    type?: 'mcq' | 'true_false' | 'short_answer';
    question: string;
    choices: string[];
    correctIndex: number;
    acceptableAnswers?: string[];
    explanation: string;
  }>;
}): Promise<string> {
  const id = makeDocId('set');
  const now = Date.now();
  const safeMaterialId = sanitizeFirestoreId(params.materialId, 'custom_material');
  const safeLessonId = params.lessonId ? String(params.lessonId).trim().slice(0, 40) : '';
  const safeTitle = String(params.title || '').trim().slice(0, 160) || 'Physics Study Set';
  const safeCourse = sanitizeCourse(params.course);
  const safeSummary =
    String(params.reviewerSummary || '').trim().slice(0, 28000) ||
    'Reviewer summary unavailable.';

  const formattedCards: FlashcardItem[] = (Array.isArray(params.flashcards) ? params.flashcards : [])
    .filter((c) => c && (String(c.front || '').trim() || String(c.back || '').trim()))
    .slice(0, 50)
    .map((c, idx) => ({
      id: `card_${idx}_${now}`,
      front: String(c.front || '').trim().slice(0, 500) || 'Physics Concept',
      back: String(c.back || '').trim().slice(0, 1000) || 'Review notes',
      box: 1,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    }));

  const formattedQuestions: QuizQuestion[] = (
    Array.isArray(params.quizQuestions) ? params.quizQuestions : []
  )
    .filter((q) => q && String(q.question || '').trim())
    .slice(0, 50)
    .map((q, idx) => {
      const choices = Array.isArray(q.choices)
        ? q.choices.map((ch) => String(ch || '').trim().slice(0, 300)).slice(0, 4)
        : [];
      const maxIdx = Math.max(0, choices.length - 1);
      const rawIdx = typeof q.correctIndex === 'number' && Number.isFinite(q.correctIndex)
        ? Math.round(q.correctIndex)
        : 0;
      const safeIdx = Math.max(0, Math.min(maxIdx, rawIdx));
      const acceptable = Array.isArray(q.acceptableAnswers)
        ? q.acceptableAnswers.map((a) => String(a || '').trim().slice(0, 120)).filter(Boolean).slice(0, 5)
        : [];

      return {
        id: `q_${idx}_${now}`,
        type: q.type || 'mcq',
        question: String(q.question || '').trim().slice(0, 500),
        choices,
        correctIndex: safeIdx,
        ...(acceptable.length > 0 ? { acceptableAnswers: acceptable } : {}),
        explanation:
          String(q.explanation || '').trim().slice(0, 600) ||
          'Review the formula and units in your study notes.',
      };
    });

  try {
    await setDoc(doc(db, 'studySets', id), {
      id,
      userId: params.userId,
      materialId: safeMaterialId,
      ...(safeLessonId ? { lessonId: safeLessonId } : {}),
      title: safeTitle,
      course: safeCourse,
      reviewerSummary: safeSummary,
      flashcards: formattedCards,
      quizQuestions: formattedQuestions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `studySets/${id}`);
  }
}

export async function renameStudySet(setId: string, newTitle: string): Promise<void> {
  const cleanTitle = newTitle.trim().slice(0, 160);
  if (!cleanTitle) return;
  try {
    await updateDoc(doc(db, 'studySets', setId), {
      title: cleanTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `studySets/${setId}`);
  }
}

export async function updateStudySetReviewerSummary(
  setId: string,
  reviewerSummary: string
): Promise<void> {
  const cleanSummary = reviewerSummary.trim().slice(0, 28000);
  if (!cleanSummary) return;
  if (!isNavigatorOnline()) {
    throw new Error('You appear to be offline. Reconnect to save the rebuilt reviewer.');
  }
  try {
    await updateDoc(doc(db, 'studySets', setId), {
      reviewerSummary: cleanSummary,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `studySets/${setId}`);
  }
}

export async function updateStudySetFlashcards(
  setId: string,
  flashcards: FlashcardItem[]
): Promise<void> {
  const cleanCards = flashcards.slice(0, 50);
  const uid = auth.currentUser?.uid;
  if (!isNavigatorOnline() && uid) {
    await queueOfflineStudySetFlashcards(uid, setId, cleanCards);
    return;
  }
  try {
    await updateDoc(doc(db, 'studySets', setId), {
      flashcards: cleanCards,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (uid && isOfflineOrTransientFirestoreError(error)) {
      await queueOfflineStudySetFlashcards(uid, setId, cleanCards);
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, `studySets/${setId}`);
  }
}

export async function updateStudySetQuizQuestions(
  setId: string,
  quizQuestions: QuizQuestion[]
): Promise<void> {
  const cleanQuestions = quizQuestions.slice(0, 50);
  try {
    await updateDoc(doc(db, 'studySets', setId), {
      quizQuestions: cleanQuestions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `studySets/${setId}`);
  }
}

export async function deleteStudySet(setId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'studySets', setId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `studySets/${setId}`);
  }
}

export async function saveQuizAttempt(params: {
  userId: string;
  studySetId: string;
  studySetTitle: string;
  course: PhysicsCourse;
  score: number;
  totalQuestions: number;
  xpEarned: number;
}): Promise<void> {
  const id = makeDocId('quiz');
  const safeSetId = sanitizeFirestoreId(params.studySetId, 'study_set');
  const safeTitle = String(params.studySetTitle || '').trim().slice(0, 160) || 'Physics Quiz';
  const safeCourse = sanitizeCourse(params.course);
  const safeTotal = Math.max(1, Math.min(100, Math.round(params.totalQuestions || 1)));
  const safeScore = Math.max(0, Math.min(100, Math.round(params.score || 0)));
  const safeXp = Math.max(0, Math.min(5000, Math.round(params.xpEarned || 0)));
  const percentage = Math.max(0, Math.min(100, Math.round((safeScore / safeTotal) * 100)));
  const payload = {
    docId: id,
    userId: params.userId,
    studySetId: safeSetId,
    studySetTitle: safeTitle,
    course: safeCourse,
    score: safeScore,
    totalQuestions: safeTotal,
    percentage,
    xpEarned: safeXp,
  };
  if (!isNavigatorOnline()) {
    await enqueueOfflineProgressMutation({
      id: `quiz_${id}`,
      uid: params.userId,
      kind: 'quiz_attempt',
      payload,
    });
    return;
  }
  try {
    await setDoc(doc(db, 'quizAttempts', id), {
      id,
      userId: params.userId,
      studySetId: safeSetId,
      studySetTitle: payload.studySetTitle,
      course: safeCourse,
      score: safeScore,
      totalQuestions: safeTotal,
      percentage,
      xpEarned: safeXp,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (isOfflineOrTransientFirestoreError(error)) {
      await enqueueOfflineProgressMutation({
        id: `quiz_${id}`,
        uid: params.userId,
        kind: 'quiz_attempt',
        payload,
      });
      return;
    }
    handleFirestoreError(error, OperationType.CREATE, `quizAttempts/${id}`);
  }
}

export async function saveStudySession(params: {
  userId: string;
  type: 'pomodoro' | 'flashcard_review';
  durationSeconds: number;
  cardsReviewed: number;
  xpEarned: number;
}): Promise<void> {
  const id = makeDocId('sess');
  const cleanDuration = Math.max(0, Math.min(86400, Math.round(params.durationSeconds || 0)));
  const cleanCards = Math.max(0, Math.min(1000, Math.round(params.cardsReviewed || 0)));
  const cleanXp = Math.max(0, Math.min(5000, Math.round(params.xpEarned || 0)));
  const payload = {
    docId: id,
    userId: params.userId,
    type: params.type,
    durationSeconds: cleanDuration,
    cardsReviewed: cleanCards,
    xpEarned: cleanXp,
  };
  if (!isNavigatorOnline()) {
    await enqueueOfflineProgressMutation({
      id: `sess_${id}`,
      uid: params.userId,
      kind: 'study_session',
      payload,
    });
    return;
  }
  try {
    await setDoc(doc(db, 'studySessions', id), {
      id,
      userId: params.userId,
      type: params.type,
      durationSeconds: cleanDuration,
      cardsReviewed: cleanCards,
      xpEarned: cleanXp,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (isOfflineOrTransientFirestoreError(error)) {
      await enqueueOfflineProgressMutation({
        id: `sess_${id}`,
        uid: params.userId,
        kind: 'study_session',
        payload,
      });
      return;
    }
    handleFirestoreError(error, OperationType.CREATE, `studySessions/${id}`);
  }
}

export function subscribeQuizAttempts(
  userId: string,
  onData: (items: QuizAttempt[]) => void
) {
  const q = query(
    collection(db, 'quizAttempts'),
    where('userId', '==', userId),
    limit(200)
  );
  return subscribeMultiplexedUserCollection(
    `quizAttempts:${userId}`,
    q,
    'quizAttempts',
    (docs) => sortByCreatedDesc(docs.map((d) => d.data() as QuizAttempt)),
    onData
  );
}

export function subscribeStudySessions(
  userId: string,
  onData: (items: StudySession[]) => void
) {
  const q = query(
    collection(db, 'studySessions'),
    where('userId', '==', userId),
    limit(200)
  );
  return subscribeMultiplexedUserCollection(
    `studySessions:${userId}`,
    q,
    'studySessions',
    (docs) => sortByCreatedDesc(docs.map((d) => d.data() as StudySession)),
    onData
  );
}

/** SM-2 spaced-repetition calculation with 4 buttons: Again / Hard / Good / Easy */
export function computeNextSM2Review(
  card: Pick<FlashcardItem, 'box' | 'easeFactor' | 'intervalDays' | 'repetitions' | 'lapses'>,
  rating: SM2Rating
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastRating: SM2Rating;
  nextBox: number;
  nextReviewAt: number;
} {
  const now = Date.now();
  const prevEf = typeof card.easeFactor === 'number' && card.easeFactor >= 1.3 ? card.easeFactor : 2.5;
  const prevInterval = typeof card.intervalDays === 'number' && card.intervalDays > 0 ? card.intervalDays : 0;
  const prevReps = typeof card.repetitions === 'number' ? card.repetitions : Math.max(0, (card.box || 1) - 1);
  const prevLapses = typeof card.lapses === 'number' && card.lapses >= 0 ? card.lapses : 0;

  if (rating === 'again') {
    return {
      easeFactor: Number(Math.max(1.3, prevEf - 0.2).toFixed(2)),
      intervalDays: 0,
      repetitions: 0,
      lapses: prevLapses + 1,
      lastRating: 'again',
      nextBox: 1,
      nextReviewAt: now + 5 * 60 * 1000, // 5 minutes re-learn interval
    };
  }

  let easeFactor = prevEf;
  let intervalDays = 1;
  const repetitions = prevReps + 1;

  if (rating === 'hard') {
    easeFactor = Math.max(1.3, prevEf - 0.14);
    intervalDays =
      repetitions === 1 ? 0.5 : Math.max(1, Math.round(Math.max(1, prevInterval) * 1.2 * 10) / 10);
  } else if (rating === 'good') {
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 6;
    else intervalDays = Math.max(1, Math.round(Math.max(1, prevInterval) * easeFactor));
  } else {
    // easy
    easeFactor = Math.min(3.2, prevEf + 0.15);
    if (repetitions === 1) intervalDays = 4;
    else if (repetitions === 2) intervalDays = 8;
    else intervalDays = Math.max(4, Math.round(Math.max(1, prevInterval) * easeFactor * 1.3));
  }

  const nextBox =
    intervalDays >= 14 ? 5 : intervalDays >= 6 ? 4 : intervalDays >= 3 ? 3 : intervalDays >= 1 ? 2 : 1;

  return {
    easeFactor: Number(easeFactor.toFixed(2)),
    intervalDays,
    repetitions,
    lapses: prevLapses,
    lastRating: rating,
    nextBox,
    nextReviewAt: now + Math.round(intervalDays * 24 * 60 * 60 * 1000),
  };
}

export function formatSM2IntervalLabel(
  card: Pick<FlashcardItem, 'box' | 'easeFactor' | 'intervalDays' | 'repetitions' | 'lapses'>,
  rating: SM2Rating
): string {
  if (rating === 'again') return '5m';
  const { intervalDays } = computeNextSM2Review(card, rating);
  if (intervalDays < 1) {
    return `${Math.max(1, Math.round(intervalDays * 24))}h`;
  }
  return `${Math.round(intervalDays)}d`;
}

/** Identifies flashcards the learner is currently struggling with via SM-2 signals */
export function isStrugglingCard(card: FlashcardItem): boolean {
  const ef = typeof card.easeFactor === 'number' ? card.easeFactor : 2.5;
  const lapses = card.lapses ?? 0;
  const reps = card.repetitions ?? Math.max(0, (card.box || 1) - 1);
  if (card.lastRating === 'again') return true;
  if (card.lastRating === 'hard' && reps < 3) return true;
  if (lapses > 0 && reps < 2) return true;
  return ef <= 2.25;
}

/** Higher priority score means the card should be surfaced earlier in the SM-2 study queue */
export function getCardSM2PriorityScore(
  card: FlashcardItem,
  now = Date.now(),
  endOfTodayMs = now
): number {
  const ef = typeof card.easeFactor === 'number' ? card.easeFactor : 2.5;
  const lapses = card.lapses ?? 0;
  const reps = card.repetitions ?? Math.max(0, (card.box || 1) - 1);

  let score = 0;
  // Immediate re-learn / failed cards come first
  if (card.lastRating === 'again') score += 10000;
  // Cards rated Hard or recently lapsed
  if (card.lastRating === 'hard') score += 5000;
  if (lapses > 0) score += Math.min(3000, lapses * 900) - Math.min(800, reps * 250);

  // Low ease factor strongly boosts priority
  score += Math.round((2.6 - Math.min(2.6, ef)) * 1200);

  // Overdue or due right now
  if (card.nextReviewAt <= now) {
    const overdueHours = Math.max(0, (now - card.nextReviewAt) / 3600000);
    score += 1800 + Math.min(800, overdueHours * 12);
  } else if (card.nextReviewAt <= endOfTodayMs) {
    score += 700;
  } else {
    // Future card: push well below due/struggling cards, earliest due first
    const daysOut = Math.max(0, (card.nextReviewAt - now) / 86400000);
    score -= Math.min(1500, daysOut * 20);
  }

  // Unseen cards slightly ahead of well-mastered future cards
  if (!card.lastReviewedAt) score += 250;
  score -= Math.min(400, reps * 45);

  return score;
}

export function sortFlashcardsBySM2Priority<T extends { card: FlashcardItem }>(
  items: T[],
  now = Date.now(),
  endOfTodayMs = now
): T[] {
  return [...items].sort(
    (a, b) =>
      getCardSM2PriorityScore(b.card, now, endOfTodayMs) -
      getCardSM2PriorityScore(a.card, now, endOfTodayMs)
  );
}

const REMOVED_LEADERBOARD_ACCOUNTS = new Set(['prodlax6uzhb', 'prode1lxavy3']);
const LEADERBOARD_CACHE_TTL_MS = 45_000;
const LEADERBOARD_FETCH_LIMIT = 50;

let leaderboardCache: { entries: LeaderboardEntry[]; fetchedAt: number; uid: string } | null = null;
let leaderboardInFlight: Promise<LeaderboardEntry[]> | null = null;
const leaderboardSubscribers = new Set<(entries: LeaderboardEntry[]) => void>();
let leaderboardPollTimer: number | null = null;

export function resetLeaderboardCache(): void {
  leaderboardCache = null;
  leaderboardInFlight = null;
  if (!auth.currentUser && leaderboardSubscribers.size > 0) {
    leaderboardSubscribers.forEach((cb) => cb([]));
  }
}

export function invalidateLeaderboardCache(): void {
  leaderboardCache = null;
  if (leaderboardSubscribers.size > 0) {
    void refreshLeaderboard(true);
  }
}

async function fetchTopLeaderboardOnce(force = false): Promise<LeaderboardEntry[]> {
  const currentUid = auth.currentUser?.uid || null;
  if (!currentUid) {
    return [];
  }

  if (
    !force &&
    leaderboardCache &&
    leaderboardCache.uid === currentUid &&
    Date.now() - leaderboardCache.fetchedAt < LEADERBOARD_CACHE_TTL_MS
  ) {
    return leaderboardCache.entries;
  }
  if (leaderboardInFlight) {
    return leaderboardInFlight;
  }

  leaderboardInFlight = (async () => {
    try {
      const allTimeQuery = query(
        collection(db, 'leaderboard'),
        where('xp', '>=', 0),
        orderBy('xp', 'desc'),
        limit(LEADERBOARD_FETCH_LIMIT)
      );
      const weeklyQuery = query(
        collection(db, 'leaderboard'),
        where('weeklyXp', '>=', 0),
        orderBy('weeklyXp', 'desc'),
        limit(LEADERBOARD_FETCH_LIMIT)
      );

      const [allTimeSnap, weeklySnap] = await Promise.all([
        getDocs(allTimeQuery),
        getDocs(weeklyQuery).catch(() => null),
      ]);

      const merged = new Map<string, LeaderboardEntry>();
      const absorb = (docs: Array<{ data: () => DocumentData }>) => {
        for (const d of docs) {
          const entry = d.data() as LeaderboardEntry;
          if (
            entry.joined === true &&
            !REMOVED_LEADERBOARD_ACCOUNTS.has((entry.nickname || '').trim().toLowerCase())
          ) {
            merged.set(entry.uid, entry);
          }
        }
      };

      absorb(allTimeSnap.docs);
      if (weeklySnap) {
        absorb(weeklySnap.docs);
      }

      const list = Array.from(merged.values()).sort((a, b) => (b.xp || 0) - (a.xp || 0));
      if (auth.currentUser?.uid === currentUid) {
        leaderboardCache = { entries: list, fetchedAt: Date.now(), uid: currentUid };
      }
      return list;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        // Do not poison the cache for 45s across account switches or rule propagation
        leaderboardCache = null;
        return [];
      }
      reportSnapshotError(error, OperationType.LIST, 'leaderboard');
      return leaderboardCache?.uid === currentUid ? leaderboardCache.entries : [];
    } finally {
      leaderboardInFlight = null;
    }
  })();

  return leaderboardInFlight;
}

async function refreshLeaderboard(force = false): Promise<void> {
  const entries = await fetchTopLeaderboardOnce(force);
  leaderboardSubscribers.forEach((cb) => cb(entries));
}

export function subscribeLeaderboard(onData: (entries: LeaderboardEntry[]) => void) {
  leaderboardSubscribers.add(onData);
  const currentUid = auth.currentUser?.uid || null;
  if (leaderboardCache && leaderboardCache.uid === currentUid) {
    onData(leaderboardCache.entries);
  }
  void refreshLeaderboard(false);

  if (leaderboardPollTimer === null && typeof window !== 'undefined') {
    leaderboardPollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refreshLeaderboard(true);
    }, 60_000);
  }

  return () => {
    leaderboardSubscribers.delete(onData);
    if (leaderboardSubscribers.size === 0 && leaderboardPollTimer !== null) {
      window.clearInterval(leaderboardPollTimer);
      leaderboardPollTimer = null;
    }
  };
}

export function subscribeAiChatSessions(
  userId: string,
  onData: (sessions: AiChatSession[]) => void
) {
  const q = query(
    collection(db, 'aiChatSessions'),
    where('userId', '==', userId),
    limit(100)
  );
  return subscribeMultiplexedUserCollection(
    `aiChatSessions:${userId}`,
    q,
    'aiChatSessions',
    (docs) =>
      docs
        .map((d) => d.data() as AiChatSession)
        .sort((a, b) => {
          const ta = a.updatedAt?.toMillis
            ? a.updatedAt.toMillis()
            : a.createdAt?.toMillis
            ? a.createdAt.toMillis()
            : 0;
          const tb = b.updatedAt?.toMillis
            ? b.updatedAt.toMillis()
            : b.createdAt?.toMillis
            ? b.createdAt.toMillis()
            : 0;
          return tb - ta;
        }),
    onData
  );
}

export async function createAiChatSession(params: {
  userId: string;
  title: string;
  course?: PhysicsCourse;
  contextKey?: string;
  contextLabel?: string;
  lastMessagePreview?: string;
  messageCount?: number;
}): Promise<string> {
  const id = makeDocId('chat');
  const cleanTitle = params.title.trim().replace(/\s+/g, ' ').slice(0, 120) || 'Physics Study Chat';
  const cleanPreview = (params.lastMessagePreview || '').trim().replace(/\s+/g, ' ').slice(0, 240);
  try {
    await setDoc(doc(db, 'aiChatSessions', id), {
      id,
      userId: params.userId,
      title: cleanTitle,
      ...(params.course ? { course: params.course } : {}),
      ...(params.contextKey ? { contextKey: params.contextKey.slice(0, 120) } : {}),
      ...(params.contextLabel ? { contextLabel: params.contextLabel.slice(0, 160) } : {}),
      ...(cleanPreview ? { lastMessagePreview: cleanPreview } : {}),
      messageCount: Math.max(0, Math.min(5000, Math.round(params.messageCount ?? 0))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aiChatSessions/${id}`);
  }
}

export async function updateAiChatSession(
  sessionId: string,
  updates: {
    title?: string;
    course?: PhysicsCourse;
    contextKey?: string;
    contextLabel?: string;
    lastMessagePreview?: string;
    messageCount?: number;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.title === 'string') {
    const clean = updates.title.trim().replace(/\s+/g, ' ').slice(0, 120);
    if (clean) payload.title = clean;
  }
  if (updates.course) payload.course = updates.course;
  if (typeof updates.contextKey === 'string') payload.contextKey = updates.contextKey.slice(0, 120);
  if (typeof updates.contextLabel === 'string') {
    payload.contextLabel = updates.contextLabel.slice(0, 160);
  }
  if (typeof updates.lastMessagePreview === 'string') {
    payload.lastMessagePreview = updates.lastMessagePreview.trim().replace(/\s+/g, ' ').slice(0, 240);
  }
  if (typeof updates.messageCount === 'number' && Number.isFinite(updates.messageCount)) {
    payload.messageCount = Math.max(0, Math.min(5000, Math.round(updates.messageCount)));
  }
  try {
    await updateDoc(doc(db, 'aiChatSessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `aiChatSessions/${sessionId}`);
  }
}

export async function deleteAiChatSession(userId: string, sessionId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'aiMessages'), where('userId', '==', userId))
    );
    const matchingMsgs = snap.docs.filter((d) => {
      const data = d.data() as AiMessage;
      return sessionId === '__legacy__' ? !data.sessionId : data.sessionId === sessionId;
    });

    const BATCH_LIMIT = 450;
    const refs = [
      ...matchingMsgs.map((d) => d.ref),
      ...(sessionId !== '__legacy__' ? [doc(db, 'aiChatSessions', sessionId)] : []),
    ];

    const commits: Promise<void>[] = [];
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
      const chunk = refs.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      chunk.forEach((r) => batch.delete(r));
      commits.push(batch.commit());
    }
    await Promise.all(commits);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aiChatSessions/${sessionId}`);
  }
}

export function subscribeAiMessages(
  userId: string,
  onData: (messages: AiMessage[]) => void
) {
  const q = query(
    collection(db, 'aiMessages'),
    where('userId', '==', userId),
    limit(400)
  );
  return subscribeMultiplexedUserCollection(
    `aiMessages:${userId}`,
    q,
    'aiMessages',
    (docs) =>
      docs
        .map((d) => d.data() as AiMessage)
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
          return ta - tb;
        }),
    onData
  );
}

export async function saveAiMessage(params: {
  userId: string;
  sessionId?: string;
  role: 'user' | 'assistant';
  content: string;
  materialTitle?: string;
}): Promise<void> {
  const id = makeDocId('msg');
  const safeContent = String(params.content || '').trim().slice(0, 19500) || '...';
  const safeSessionId = params.sessionId ? sanitizeFirestoreId(params.sessionId) : '';
  try {
    await setDoc(doc(db, 'aiMessages', id), {
      id,
      userId: params.userId,
      ...(safeSessionId ? { sessionId: safeSessionId } : {}),
      role: params.role,
      content: safeContent,
      ...(params.materialTitle ? { materialTitle: params.materialTitle.slice(0, 160) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aiMessages/${id}`);
  }
}

export async function clearAiMessages(userId: string): Promise<void> {
  try {
    const [msgSnap, sessSnap] = await Promise.all([
      getDocs(query(collection(db, 'aiMessages'), where('userId', '==', userId))),
      getDocs(query(collection(db, 'aiChatSessions'), where('userId', '==', userId))),
    ]);
    const refs = [
      ...msgSnap.docs.map((d) => d.ref),
      ...sessSnap.docs.map((d) => d.ref),
    ];
    if (refs.length === 0) return;
    const BATCH_LIMIT = 450;
    const commits: Promise<void>[] = [];
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
      const chunk = refs.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      chunk.forEach((r) => batch.delete(r));
      commits.push(batch.commit());
    }
    await Promise.all(commits);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'aiMessages');
  }
}

function sanitizeScenarioParams(
  params: Record<string, number | string>
): Record<string, number | string> {
  const clean: Record<string, number | string> = {};
  const entries = Object.entries(params).slice(0, 10);
  for (const [rawKey, rawVal] of entries) {
    const key = String(rawKey).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
    if (!key) continue;
    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      clean[key] = Number(rawVal.toFixed(4));
    } else if (typeof rawVal === 'string') {
      clean[key] = rawVal.trim().slice(0, 40);
    }
  }
  return clean;
}

export function subscribeVisualizerScenarios(
  userId: string,
  onData: (items: VisualizerScenario[]) => void
) {
  const q = query(
    collection(db, 'visualizerScenarios'),
    where('userId', '==', userId),
    limit(100)
  );
  return subscribeMultiplexedUserCollection(
    `visualizerScenarios:${userId}`,
    q,
    'visualizerScenarios',
    (docs) => sortByCreatedDesc(docs.map((d) => d.data() as VisualizerScenario)),
    onData
  );
}

export async function saveVisualizerScenario(params: {
  userId: string;
  sceneId: string;
  course: PhysicsCourse;
  title: string;
  notes?: string;
  params: Record<string, number | string>;
}): Promise<string> {
  const id = makeDocId('scen');
  const cleanSceneId = params.sceneId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'p1-projectile';
  const cleanTitle = params.title.trim().slice(0, 120) || 'My Custom Scenario';
  const cleanNotes = (params.notes || '').trim().slice(0, 600);
  const cleanParams = sanitizeScenarioParams(params.params);

  try {
    await setDoc(doc(db, 'visualizerScenarios', id), {
      id,
      userId: params.userId,
      sceneId: cleanSceneId,
      course: params.course,
      title: cleanTitle,
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      params: cleanParams,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `visualizerScenarios/${id}`);
  }
}

export async function updateVisualizerScenario(
  scenarioId: string,
  updates: {
    title: string;
    notes?: string;
    params: Record<string, number | string>;
  }
): Promise<void> {
  const cleanTitle = updates.title.trim().slice(0, 120) || 'My Custom Scenario';
  const cleanNotes = (updates.notes || '').trim().slice(0, 600);
  const cleanParams = sanitizeScenarioParams(updates.params);

  try {
    await updateDoc(doc(db, 'visualizerScenarios', scenarioId), {
      title: cleanTitle,
      notes: cleanNotes,
      params: cleanParams,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `visualizerScenarios/${scenarioId}`);
  }
}

export async function deleteVisualizerScenario(scenarioId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'visualizerScenarios', scenarioId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `visualizerScenarios/${scenarioId}`);
  }
}

