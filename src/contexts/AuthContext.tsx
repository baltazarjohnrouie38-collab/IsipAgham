import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { evaluatePasswordStrength, validateEmail, validateUsername } from '../lib/authValidation';
import { isValidAvatarUrl } from '../lib/avatar';
import {
  auth,
  db,
  handleFirestoreError,
  isOfflineOrTransientFirestoreError,
  OperationType,
} from '../lib/firebase';
import { triggerIosAuthTransition, triggerIosIsland } from '../lib/iosEffects';
import {
  applyPendingMutationsToProfile,
  cacheUserProgressSnapshot,
  clearOfflineProgressForUser,
  enqueueOfflineProgressMutation,
  flushOfflineProgressQueue,
  getCachedUserProgress,
  initOfflineProgressSyncService,
  isNavigatorOnline,
  refreshPendingSyncCount,
  registerOfflineFlushHandler,
  syncAuthContextWithWorker,
  type OfflineProgressMutation,
} from '../lib/offlineProgressSync';
import { evaluateNewAchievements, type AchievementDefinition } from '../data/achievements';
import { playUiSound } from '../lib/sound';
import { invalidateLeaderboardCache, resetLeaderboardCache } from '../lib/studyService';
import type { ChecklistKey, PhysicsCourse, QuizAttempt, UserProfile } from '../types';
import { useTheme } from './ThemeContext';

export interface DeleteAccountProgress {
  step: 'collections' | 'profile' | 'auth' | 'done';
  percent: number;
  label: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  accountDeletedNotice: string | null;
  clearAuthError: () => void;
  clearAccountDeletedNotice: () => void;
  signUpWithAccount: (params: {
    username: string;
    email: string;
    password: string;
    course?: PhysicsCourse;
  }) => Promise<void>;
  signInWithAccount: (params: { identifier: string; password: string }) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  awardXp: (
    deltaXp: number,
    extraCounters?: {
      studySeconds?: number;
      cardsReviewed?: number;
      aiQuestions?: number;
      lessonsCompleted?: string[];
      quizPercentage?: number;
    }
  ) => Promise<void>;
  toggleLessonCompleted: (lessonId: string, done?: boolean) => Promise<void>;
  markCourseVisited: (course: PhysicsCourse) => Promise<void>;
  toggleChecklistItem: (key: ChecklistKey, done?: boolean) => Promise<void>;
  syncAchievements: (attempts?: QuizAttempt[]) => Promise<void>;
  joinGlobalLeaderboard: (nicknameOverride?: string) => Promise<void>;
  leaveGlobalLeaderboard: () => Promise<void>;
  deleteAccountAndData: (options?: {
    onProgress?: (progress: DeleteAccountProgress) => void;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function getCurrentWeekKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function sanitizeUsername(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) return 'Student';
  return trimmed.slice(0, 24);
}

function usernameToAuthEmail(username: string): string {
  const slug = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const safeSlug = slug.length >= 2 ? slug : 'student_user';
  return `${safeSlug}@users.isipagham.app`;
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable Email/Password under Authentication -> Sign-in method, or use Google Sign-In.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'That email address is already registered. Try signing in instead.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Verification popup was blocked by your browser. Please allow popups and try again.';
  }
  if (code === 'auth/user-mismatch') {
    return 'Selected Google account does not match your signed-in account. Please select the same account.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many verification attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please verify your sign-in again to delete your account.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

function clearUserLocalStorage(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    const exactKeys = [
      `isipagham_notif_read_${uid}`,
      `isipagham_notif_events_${uid}`,
      `isipagham_visualizer_scenarios_${uid}`,
    ];
    exactKeys.forEach((k) => window.localStorage.removeItem(k));
    const notifyPrefix = `isipagham_notified_${uid}_`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(notifyPrefix)) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore storage access issues
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accountDeletedNotice, setAccountDeletedNotice] = useState<string | null>(null);
  const { darkMode, setDarkMode } = useTheme();
  const signingOutRef = useRef(false);
  const deletingAccountRef = useRef(false);
  const profileUnsubRef = useRef<(() => void) | null>(null);
  const ensureInFlightRef = useRef<Map<string, Promise<void>>>(new Map());
  const syncedLbUidsRef = useRef<Set<string>>(new Set());
  const userRef = useRef<User | null>(null);
  const lastAuthUidRef = useRef<string | null>(null);
  const pendingMutationsRef = useRef<OfflineProgressMutation[]>([]);
  const achievementSyncInFlightRef = useRef(false);

  userRef.current = user;

  const clearAuthError = () => setAuthError(null);
  const clearAccountDeletedNotice = () => setAccountDeletedNotice(null);

  const ensureUserDocuments = async (
    firebaseUser: User,
    options?: { username?: string; email?: string; course?: PhysicsCourse }
  ) => {
    if (deletingAccountRef.current) return;
    const existingTask = ensureInFlightRef.current.get(firebaseUser.uid);
    if (existingTask && !options) {
      return existingTask;
    }

    const run = async () => {
      if (deletingAccountRef.current) return;
      const userRef = doc(db, 'users', firebaseUser.uid);
      const lbRef = doc(db, 'leaderboard', firebaseUser.uid);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      if (isOfflineOrTransientFirestoreError(error)) return;
      handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
    }

    if (!snap.exists()) {
      const username = sanitizeUsername(
        options?.username ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'PhysicsLearner'
      );
      const isSynthetic = (firebaseUser.email || '').endsWith('@users.isipagham.app');
      const storedEmail = options?.email?.trim()
        ? options.email.trim().slice(0, 254)
        : !isSynthetic && firebaseUser.email
        ? firebaseUser.email.slice(0, 254)
        : '';

      const today = getLocalDateKey();
      const weekKey = getCurrentWeekKey();

      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: firebaseUser.uid,
        username,
        nickname: username,
        avatarUrl: '',
        email: storedEmail,
        course: options?.course || 'Physics 1',
        darkMode,
        pomodoroWorkMin: 25,
        pomodoroBreakMin: 5,
        dailyGoalMinutes: 15,
        notificationsEnabled: false,
        notificationTime: '19:00',
        xp: 0,
        weeklyXp: 0,
        weekKey,
        streakDays: 0,
        lastStudyDate: '',
        todayStudyDate: today,
        todayStudySeconds: 0,
        totalStudySeconds: 0,
        cardsReviewedCount: 0,
        aiQuestionsAsked: 0,
        lessonsCompleted: [],
        visitedCourses: [],
        checklist: {},
        achievements: {},
        perfectQuizCount: 0,
        highScoreQuizCount: 0,
        leaderboardJoined: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        if (isOfflineOrTransientFirestoreError(error)) return;
        handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
      }
    } else {
      const existingData = snap.data() as Partial<UserProfile>;
      if (existingData.leaderboardJoined === undefined) {
        try {
          const migrateBatch = writeBatch(db);
          migrateBatch.update(userRef, {
            leaderboardJoined: false,
            updatedAt: serverTimestamp(),
          });
          migrateBatch.delete(lbRef);
          await migrateBatch.commit();
        } catch {
          // Non-fatal fallback if leaderboard doc was already absent
          await updateDoc(userRef, {
            leaderboardJoined: false,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
          await deleteDoc(lbRef).catch(() => undefined);
        }
      } else if (existingData.leaderboardJoined === false) {
        // Ensure unjoined users never keep an orphaned entry in /leaderboard (checked once per session)
        if (!syncedLbUidsRef.current.has(firebaseUser.uid)) {
          syncedLbUidsRef.current.add(firebaseUser.uid);
          await deleteDoc(lbRef).catch(() => undefined);
        }
      } else if (existingData.leaderboardJoined === true && !syncedLbUidsRef.current.has(firebaseUser.uid)) {
        // Ensure joined users carry explicit joined: true on their public leaderboard doc (checked once per session)
        syncedLbUidsRef.current.add(firebaseUser.uid);
        const lbSnap = await getDoc(lbRef).catch(() => null);
        if (!lbSnap || !lbSnap.exists() || lbSnap.data()?.joined !== true) {
          const currentWeek = getCurrentWeekKey();
          await setDoc(
            lbRef,
            {
              uid: firebaseUser.uid,
              nickname: sanitizeUsername(existingData.nickname || existingData.username || 'Student'),
              avatarUrl: isValidAvatarUrl(existingData.avatarUrl) ? existingData.avatarUrl : '',
              xp: Math.round(Math.max(0, Number(existingData.xp) || 0)),
              weeklyXp: Math.round(
                Math.max(
                  0,
                  Number(existingData.weekKey === currentWeek ? existingData.weeklyXp || 0 : 0) || 0
                )
              ),
              weekKey: currentWeek,
              joined: true,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => undefined);
        }
      }
    }
    };

    const task = run().finally(() => {
      if (ensureInFlightRef.current.get(firebaseUser.uid) === task) {
        ensureInFlightRef.current.delete(firebaseUser.uid);
      }
    });
    ensureInFlightRef.current.set(firebaseUser.uid, task);
    return task;
  };

  useEffect(() => {
    const unregisterFlush = registerOfflineFlushHandler(async (mutations) => {
      const currentUser = auth.currentUser;
      if (!currentUser || deletingAccountRef.current) return [];
      const uid = currentUser.uid;
      const owned = mutations.filter((m) => m.uid === uid);
      if (owned.length === 0) return [];

      const syncedIds: string[] = [];
      const userMutations = owned.filter(
        (m) =>
          m.kind === 'xp_award' ||
          m.kind === 'lesson_toggle' ||
          m.kind === 'checklist_toggle' ||
          m.kind === 'course_visited' ||
          m.kind === 'profile_patch'
      );
      const docMutations = owned.filter(
        (m) =>
          m.kind === 'quiz_attempt' ||
          m.kind === 'study_session' ||
          m.kind === 'flashcard_review'
      );

      if (userMutations.length > 0) {
        const uRef = doc(db, 'users', uid);
        const lbRef = doc(db, 'leaderboard', uid);
        const snap = await getDoc(uRef);
        if (snap.exists()) {
          const serverData = snap.data() as Partial<UserProfile>;
          const merged = applyPendingMutationsToProfile(
            {
              uid,
              username: serverData.username || serverData.nickname || 'Student',
              email: serverData.email || '',
              nickname: serverData.nickname || serverData.username || 'Student',
              avatarUrl: isValidAvatarUrl(serverData.avatarUrl) ? serverData.avatarUrl : '',
              course: serverData.course || 'Physics 1',
              darkMode: Boolean(serverData.darkMode),
              pomodoroWorkMin: serverData.pomodoroWorkMin || 25,
              pomodoroBreakMin: serverData.pomodoroBreakMin || 5,
              dailyGoalMinutes: serverData.dailyGoalMinutes || 15,
              notificationsEnabled: Boolean(serverData.notificationsEnabled),
              notificationTime: serverData.notificationTime || '19:00',
              fcmToken: serverData.fcmToken,
              xp: serverData.xp ?? 0,
              weeklyXp: serverData.weeklyXp ?? 0,
              weekKey: serverData.weekKey || getCurrentWeekKey(),
              streakDays: serverData.streakDays ?? 0,
              lastStudyDate: serverData.lastStudyDate || '',
              todayStudyDate: serverData.todayStudyDate || getLocalDateKey(),
              todayStudySeconds: serverData.todayStudySeconds ?? 0,
              totalStudySeconds: serverData.totalStudySeconds ?? 0,
              cardsReviewedCount: serverData.cardsReviewedCount ?? 0,
              aiQuestionsAsked: serverData.aiQuestionsAsked ?? 0,
              lessonsCompleted: Array.isArray(serverData.lessonsCompleted)
                ? serverData.lessonsCompleted
                : [],
              visitedCourses: Array.isArray(serverData.visitedCourses)
                ? serverData.visitedCourses
                : [],
              checklist: serverData.checklist || {},
              achievements: serverData.achievements || {},
              perfectQuizCount: serverData.perfectQuizCount ?? 0,
              highScoreQuizCount: serverData.highScoreQuizCount ?? 0,
              leaderboardJoined: Boolean(serverData.leaderboardJoined),
              createdAt: serverData.createdAt,
              updatedAt: serverData.updatedAt,
            },
            userMutations
          );

          const batch = writeBatch(db);
          batch.update(uRef, {
            username: merged.username,
            nickname: merged.nickname,
            avatarUrl: merged.avatarUrl,
            course: merged.course,
            darkMode: merged.darkMode,
            pomodoroWorkMin: merged.pomodoroWorkMin,
            pomodoroBreakMin: merged.pomodoroBreakMin,
            dailyGoalMinutes: merged.dailyGoalMinutes,
            notificationsEnabled: merged.notificationsEnabled,
            notificationTime: merged.notificationTime,
            xp: merged.xp,
            weeklyXp: merged.weeklyXp,
            weekKey: merged.weekKey,
            streakDays: merged.streakDays,
            lastStudyDate: merged.lastStudyDate,
            todayStudyDate: merged.todayStudyDate,
            todayStudySeconds: merged.todayStudySeconds,
            totalStudySeconds: merged.totalStudySeconds,
            cardsReviewedCount: merged.cardsReviewedCount,
            aiQuestionsAsked: merged.aiQuestionsAsked,
            lessonsCompleted: merged.lessonsCompleted,
            visitedCourses: merged.visitedCourses,
            checklist: merged.checklist,
            achievements: merged.achievements || {},
            perfectQuizCount: merged.perfectQuizCount ?? 0,
            highScoreQuizCount: merged.highScoreQuizCount ?? 0,
            updatedAt: serverTimestamp(),
          });

          if (merged.leaderboardJoined) {
            const currentWeek = getCurrentWeekKey();
            batch.set(
              lbRef,
              {
                uid,
                nickname: sanitizeUsername(merged.nickname || merged.username || 'Student'),
                avatarUrl: isValidAvatarUrl(merged.avatarUrl) ? merged.avatarUrl : '',
                xp: Math.round(Math.max(0, Number(merged.xp) || 0)),
                weeklyXp: Math.round(
                  Math.max(0, Number(merged.weekKey === currentWeek ? merged.weeklyXp || 0 : 0) || 0)
                ),
                weekKey: currentWeek,
                joined: true,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }

          await batch.commit();
          userMutations.forEach((m) => syncedIds.push(m.id));
          pendingMutationsRef.current = pendingMutationsRef.current.filter(
            (m) => !syncedIds.includes(m.id)
          );
          await cacheUserProgressSnapshot(merged);
          if (merged.leaderboardJoined) {
            invalidateLeaderboardCache();
          }
        }
      }

      for (const mut of docMutations) {
        const p = mut.payload;
        try {
          if (mut.kind === 'quiz_attempt' && typeof p.docId === 'string') {
            await setDoc(doc(db, 'quizAttempts', p.docId), {
              id: p.docId,
              userId: uid,
              studySetId: String(p.studySetId || ''),
              studySetTitle: String(p.studySetTitle || '').slice(0, 160),
              course: p.course as PhysicsCourse,
              score: Math.max(0, Math.round(Number(p.score) || 0)),
              totalQuestions: Math.max(1, Math.round(Number(p.totalQuestions) || 1)),
              percentage: Math.max(0, Math.min(100, Math.round(Number(p.percentage) || 0))),
              xpEarned: Math.max(0, Math.round(Number(p.xpEarned) || 0)),
              createdAt: serverTimestamp(),
            });
            syncedIds.push(mut.id);
          } else if (mut.kind === 'study_session' && typeof p.docId === 'string') {
            await setDoc(doc(db, 'studySessions', p.docId), {
              id: p.docId,
              userId: uid,
              type: p.type === 'pomodoro' ? 'pomodoro' : 'flashcard_review',
              durationSeconds: Math.max(0, Math.round(Number(p.durationSeconds) || 0)),
              cardsReviewed: Math.max(0, Math.round(Number(p.cardsReviewed) || 0)),
              xpEarned: Math.max(0, Math.round(Number(p.xpEarned) || 0)),
              createdAt: serverTimestamp(),
            });
            syncedIds.push(mut.id);
          } else if (
            mut.kind === 'flashcard_review' &&
            typeof p.setId === 'string' &&
            Array.isArray(p.flashcards)
          ) {
            await updateDoc(doc(db, 'studySets', p.setId), {
              flashcards: p.flashcards.slice(0, 50),
              updatedAt: serverTimestamp(),
            });
            syncedIds.push(mut.id);
          }
        } catch (err) {
          if (isOfflineOrTransientFirestoreError(err)) {
            break;
          }
          // Skip permanently invalid doc mutation rather than blocking queue forever
          syncedIds.push(mut.id);
        }
      }

      pendingMutationsRef.current = pendingMutationsRef.current.filter(
        (m) => !syncedIds.includes(m.id)
      );
      return syncedIds;
    });

    const stopSyncService = initOfflineProgressSyncService(() => userRef.current?.uid || null);
    return () => {
      unregisterFlush();
      stopSyncService();
    };
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }

      if (deletingAccountRef.current) {
        return;
      }

      const nextUid = firebaseUser?.uid || null;
      if (lastAuthUidRef.current !== nextUid) {
        resetLeaderboardCache();
        lastAuthUidRef.current = nextUid;
      }

      setUser(firebaseUser);
      void syncAuthContextWithWorker(firebaseUser);

      if (!firebaseUser) {
        pendingMutationsRef.current = [];
        void refreshPendingSyncCount(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      // Immediately hydrate cached offline progress from Firebase worker IndexedDB
      const cached = await getCachedUserProgress(firebaseUser.uid).catch(() => ({
        snapshot: null,
        pendingMutations: [] as OfflineProgressMutation[],
      }));
      pendingMutationsRef.current = cached.pendingMutations;
      if (cached.snapshot) {
        setProfile(cached.snapshot);
        setDarkMode(cached.snapshot.darkMode);
        if (!isNavigatorOnline()) {
          setLoading(false);
        }
      }

      if (isNavigatorOnline()) {
        try {
          await ensureUserDocuments(firebaseUser);
        } catch (err) {
          if (!isOfflineOrTransientFirestoreError(err)) {
            console.error(err);
          }
        }
        void flushOfflineProgressQueue(firebaseUser.uid);
      }

      if (deletingAccountRef.current) {
        return;
      }

      const uRef = doc(db, 'users', firebaseUser.uid);
      profileUnsubRef.current = onSnapshot(
        uRef,
        (snapshot) => {
          if (deletingAccountRef.current) return;
          if (snapshot.exists()) {
            const raw = snapshot.data() as Partial<UserProfile>;
            setProfile((prev) => {
              const normalized: UserProfile = {
                uid: raw.uid || firebaseUser.uid,
                username: raw.username || raw.nickname || 'Student',
                email: raw.email || '',
                nickname: raw.nickname || raw.username || 'Student',
                avatarUrl: isValidAvatarUrl(raw.avatarUrl) ? raw.avatarUrl : '',
                course: raw.course || 'Physics 1',
                darkMode: Boolean(raw.darkMode),
                pomodoroWorkMin: raw.pomodoroWorkMin || 25,
                pomodoroBreakMin: raw.pomodoroBreakMin || 5,
                dailyGoalMinutes: raw.dailyGoalMinutes || 15,
                notificationsEnabled: Boolean(raw.notificationsEnabled),
                notificationTime: raw.notificationTime || '19:00',
                fcmToken: raw.fcmToken,
                xp: raw.xp ?? 0,
                weeklyXp: raw.weeklyXp ?? 0,
                weekKey: raw.weekKey || getCurrentWeekKey(),
                streakDays: raw.streakDays ?? 0,
                lastStudyDate: raw.lastStudyDate || '',
                todayStudyDate: raw.todayStudyDate || getLocalDateKey(),
                todayStudySeconds: raw.todayStudySeconds ?? 0,
                totalStudySeconds: raw.totalStudySeconds ?? 0,
                cardsReviewedCount: raw.cardsReviewedCount ?? 0,
                aiQuestionsAsked: raw.aiQuestionsAsked ?? 0,
                lessonsCompleted: Array.isArray(raw.lessonsCompleted) ? raw.lessonsCompleted : [],
                visitedCourses: Array.isArray(raw.visitedCourses) ? raw.visitedCourses : [],
                checklist: raw.checklist || {},
                achievements: raw.achievements || {},
                perfectQuizCount: raw.perfectQuizCount ?? 0,
                highScoreQuizCount: raw.highScoreQuizCount ?? 0,
                leaderboardJoined:
                  Boolean(raw.leaderboardJoined) &&
                  (!snapshot.metadata.hasPendingWrites || Boolean(prev?.leaderboardJoined)),
                createdAt: raw.createdAt,
                updatedAt: raw.updatedAt,
              };
              const merged =
                pendingMutationsRef.current.length > 0
                  ? applyPendingMutationsToProfile(normalized, pendingMutationsRef.current)
                  : normalized;
              setDarkMode(merged.darkMode);
              void cacheUserProgressSnapshot(merged);
              return merged;
            });
          }
          setLoading(false);
        },
        (error) => {
          setLoading(false);
          if (
            deletingAccountRef.current ||
            !auth.currentUser ||
            isOfflineOrTransientFirestoreError(error)
          ) {
            return;
          }
          console.warn(`Profile snapshot listener notice (users/${firebaseUser.uid}):`, error);
        }
      );
    });

    const unsubToken = onIdTokenChanged(auth, (firebaseUser) => {
      if (!deletingAccountRef.current) {
        void syncAuthContextWithWorker(firebaseUser);
      }
    });

    return () => {
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }
      unsubToken();
      unsubAuth();
    };
  }, []);

  const signUpWithAccount = async (params: {
    username: string;
    email: string;
    password: string;
    course?: PhysicsCourse;
  }) => {
    setAuthError(null);
    setAccountDeletedNotice(null);

    const usernameCheck = validateUsername(params.username);
    if (!usernameCheck.valid) {
      const msg = usernameCheck.error || 'Please choose a valid username.';
      setAuthError(msg);
      throw new Error(msg);
    }

    const emailCheck = validateEmail(params.email);
    if (!emailCheck.valid) {
      const msg = emailCheck.error || 'Please enter a valid email address.';
      setAuthError(msg);
      throw new Error(msg);
    }

    const passwordCheck = evaluatePasswordStrength(params.password, {
      username: usernameCheck.clean,
      email: emailCheck.normalized,
    });
    if (!passwordCheck.valid) {
      const msg = passwordCheck.errors[0] || 'Please choose a stronger, authentic password.';
      setAuthError(msg);
      throw new Error(msg);
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, emailCheck.normalized, params.password);
      await updateProfile(cred.user, { displayName: usernameCheck.clean }).catch(() => undefined);
      await ensureUserDocuments(cred.user, {
        username: usernameCheck.clean,
        email: emailCheck.normalized,
        course: params.course || 'Physics 1',
      });
      triggerIosAuthTransition({ mode: 'signup', username: usernameCheck.clean });
      playUiSound('login', true);
      triggerIosIsland({
        title: 'Account Created',
        subtitle: `Welcome, ${usernameCheck.clean}`,
        tone: 'emerald',
      });
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signInWithAccount = async (params: { identifier: string; password: string }) => {
    setAuthError(null);
    setAccountDeletedNotice(null);
    const raw = params.identifier.trim();
    const authEmail = raw.includes('@') ? raw : usernameToAuthEmail(raw);

    try {
      const cred = await signInWithEmailAndPassword(auth, authEmail, params.password);
      await ensureUserDocuments(cred.user, {
        username: raw.includes('@') ? raw.split('@')[0] : raw,
      });
      const displayLabel = sanitizeUsername(
        cred.user.displayName || (raw.includes('@') ? raw.split('@')[0] : raw)
      );
      triggerIosAuthTransition({ mode: 'login', username: displayLabel });
      playUiSound('login', true);
      triggerIosIsland({
        title: 'Signed In',
        subtitle: `Welcome back, ${displayLabel}`,
        tone: 'emerald',
      });
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAccountDeletedNotice(null);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await ensureUserDocuments(cred.user);
      const rawLabel = cred.user.displayName || cred.user.email?.split('@')[0] || '';
      const displayLabel = rawLabel ? sanitizeUsername(rawLabel) : undefined;
      triggerIosAuthTransition({ mode: 'login', username: displayLabel });
      playUiSound('login', true);
      triggerIosIsland({
        title: 'Signed In',
        subtitle: displayLabel ? `Welcome back, ${displayLabel}` : 'Google account connected',
        tone: 'emerald',
      });
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signOutUser = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    try {
      const currentName = profile?.nickname || profile?.username || user?.displayName || undefined;
      triggerIosAuthTransition({ mode: 'logout', username: currentName });
      playUiSound('lock', true);
      triggerIosIsland({
        title: 'Signed Out',
        subtitle: 'Session secured',
        tone: 'neutral',
      });
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 460);
      });
      if (user?.uid) {
        syncedLbUidsRef.current.delete(user.uid);
        void clearOfflineProgressForUser(user.uid, { clearPersisted: false });
      }
      resetLeaderboardCache();
      await signOut(auth);
    } finally {
      signingOutRef.current = false;
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!user || !profile) return;
    const userRef = doc(db, 'users', user.uid);
    const lbRef = doc(db, 'leaderboard', user.uid);

    const allowedKeys: (keyof UserProfile)[] = [
      'username',
      'nickname',
      'avatarUrl',
      'course',
      'darkMode',
      'pomodoroWorkMin',
      'pomodoroBreakMin',
      'dailyGoalMinutes',
      'notificationsEnabled',
      'notificationTime',
      'fcmToken',
      'xp',
      'weeklyXp',
      'weekKey',
      'streakDays',
      'lastStudyDate',
      'todayStudyDate',
      'todayStudySeconds',
      'totalStudySeconds',
      'cardsReviewedCount',
      'aiQuestionsAsked',
      'lessonsCompleted',
      'visitedCourses',
      'checklist',
      'achievements',
      'perfectQuizCount',
      'highScoreQuizCount',
      'leaderboardJoined',
    ];

    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    for (const key of allowedKeys) {
      if (updates[key] !== undefined) {
        if ((key === 'nickname' || key === 'username') && typeof updates[key] === 'string') {
          const clean = sanitizeUsername(updates[key] as string);
          sanitized.nickname = clean;
          sanitized.username = clean;
        } else if (key === 'avatarUrl') {
          if (!isValidAvatarUrl(updates.avatarUrl)) {
            throw new Error('Invalid profile picture format or size.');
          }
          sanitized.avatarUrl = updates.avatarUrl;
        } else {
          sanitized[key] = updates[key];
        }
      }
    }

    const batch = writeBatch(db);
    batch.update(userRef, sanitized);

    const effectiveJoined =
      sanitized.leaderboardJoined !== undefined
        ? Boolean(sanitized.leaderboardJoined)
        : Boolean(profile.leaderboardJoined);

    const shouldSyncLb =
      effectiveJoined &&
      (sanitized.nickname !== undefined ||
        sanitized.avatarUrl !== undefined ||
        sanitized.xp !== undefined ||
        sanitized.weeklyXp !== undefined ||
        sanitized.weekKey !== undefined ||
        sanitized.leaderboardJoined === true);

    if (sanitized.leaderboardJoined === false) {
      batch.delete(lbRef);
    } else if (shouldSyncLb) {
      const currentWeek = getCurrentWeekKey();
      const rawLbWeeklyXp =
        sanitized.weeklyXp !== undefined
          ? (sanitized.weeklyXp as number)
          : profile.weekKey === currentWeek
          ? profile.weeklyXp
          : 0;
      const lbXp = Math.round(
        Math.max(0, Number((sanitized.xp as number) ?? profile.xp) || 0)
      );
      const lbWeeklyXp = Math.round(Math.max(0, Number(rawLbWeeklyXp) || 0));
      batch.set(
        lbRef,
        {
          uid: user.uid,
          nickname: (sanitized.nickname as string) ?? profile.nickname,
          avatarUrl:
            (sanitized.avatarUrl as string) ??
            (isValidAvatarUrl(profile.avatarUrl) ? profile.avatarUrl : ''),
          xp: lbXp,
          weeklyXp: lbWeeklyXp,
          weekKey: (sanitized.weekKey as string) ?? currentWeek,
          joined: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const commitOfflineFallback = async (skipQueue = false) => {
      const localUpdates: Partial<UserProfile> = {};
      for (const key of allowedKeys) {
        if (sanitized[key] !== undefined) {
          (localUpdates as Record<string, unknown>)[key] = sanitized[key];
        }
      }
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...localUpdates };
        void cacheUserProgressSnapshot(next);
        return next;
      });
      if (!skipQueue) {
        const mut = await enqueueOfflineProgressMutation({
          uid: user.uid,
          kind: 'profile_patch',
          payload: { updates: localUpdates },
        });
        pendingMutationsRef.current = [...pendingMutationsRef.current, mut];
      }
    };

    if (!isNavigatorOnline()) {
      await commitOfflineFallback(false);
      return;
    }

    try {
      await batch.commit();
      if (shouldSyncLb || sanitized.leaderboardJoined === false) {
        invalidateLeaderboardCache();
      }
      if (typeof sanitized.nickname === 'string' && sanitized.nickname !== profile.nickname) {
        await updateProfile(user, { displayName: sanitized.nickname }).catch(() => undefined);
        playUiSound('success', true);
        triggerIosIsland({
          title: 'Username Updated',
          subtitle: `Now shown as ${sanitized.nickname}`,
          tone: 'emerald',
        });
      }
    } catch (error) {
      if (!auth.currentUser || deletingAccountRef.current) {
        return;
      }
      if (isOfflineOrTransientFirestoreError(error)) {
        await commitOfflineFallback(false);
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const notifyUnlockedAchievements = (
    unlocked: AchievementDefinition[],
    bonusXp: number
  ) => {
    if (unlocked.length === 0) return;
    playUiSound('celebrate', true);
    const first = unlocked[0];
    triggerIosIsland({
      title: unlocked.length === 1 ? 'Badge Unlocked!' : `${unlocked.length} Badges Unlocked!`,
      subtitle:
        unlocked.length === 1
          ? `${first.title}${bonusXp > 0 ? ` · +${bonusXp} XP` : ''}`
          : `${first.title} & ${unlocked.length - 1} more · +${bonusXp} XP`,
      tone: 'emerald',
    });
  };

  const evaluateWithBonusCascade = (
    candidate: UserProfile,
    attempts: QuizAttempt[] = []
  ) => {
    const firstPass = evaluateNewAchievements(candidate, attempts);
    let allUnlocked = [...firstPass.newlyUnlocked];
    let totalBonusXp = firstPass.bonusXp;
    let finalAchievements = firstPass.nextAchievements;

    if (totalBonusXp > 0) {
      const cascaded: UserProfile = {
        ...candidate,
        xp: Math.min(1000000, (candidate.xp || 0) + totalBonusXp),
        weeklyXp: Math.min(1000000, (candidate.weeklyXp || 0) + totalBonusXp),
        achievements: finalAchievements,
      };
      const secondPass = evaluateNewAchievements(cascaded, attempts);
      if (secondPass.newlyUnlocked.length > 0) {
        allUnlocked = [...allUnlocked, ...secondPass.newlyUnlocked];
        totalBonusXp += secondPass.bonusXp;
        finalAchievements = secondPass.nextAchievements;
      }
    }

    const achievementsPatch: Record<string, number> = {};
    for (const def of allUnlocked) {
      const ts = finalAchievements[def.id];
      if (typeof ts === 'number') {
        achievementsPatch[def.id] = ts;
      }
    }

    return {
      newlyUnlocked: allUnlocked,
      totalBonusXp,
      finalAchievements,
      achievementsPatch,
    };
  };

  const awardXpInternal = async (
    deltaXp: number,
    extraCounters?: {
      studySeconds?: number;
      cardsReviewed?: number;
      aiQuestions?: number;
      lessonsCompleted?: string[];
      quizPercentage?: number;
    }
  ): Promise<AchievementDefinition[]> => {
    if (!user || !profile) return [];
    const addedXp = Math.max(0, Math.round(deltaXp));
    const baseXp = Math.min(1000000, Math.max(0, (profile.xp || 0) + addedXp));

    const currentWeek = getCurrentWeekKey();
    const baseWeekly = profile.weekKey === currentWeek ? profile.weeklyXp || 0 : 0;
    const baseNextWeeklyXp = Math.min(1000000, baseWeekly + addedXp);

    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();
    let nextStreak = profile.streakDays || 0;
    if (profile.lastStudyDate === today) {
      nextStreak = Math.max(1, nextStreak);
    } else if (profile.lastStudyDate === yesterday) {
      nextStreak = nextStreak + 1;
    } else {
      nextStreak = 1;
    }

    const baseTodaySec = profile.todayStudyDate === today ? profile.todayStudySeconds || 0 : 0;
    const addedStudySec = extraCounters?.studySeconds ?? 0;

    const existingLessonSet = new Set(profile.lessonsCompleted || []);
    const lessonsCompletedToAdd = (extraCounters?.lessonsCompleted || []).filter(
      (id) => !existingLessonSet.has(id)
    );

    const perfectQuizDelta =
      extraCounters?.quizPercentage !== undefined && extraCounters.quizPercentage >= 100 ? 1 : 0;
    const highScoreQuizDelta =
      extraCounters?.quizPercentage !== undefined && extraCounters.quizPercentage >= 80 ? 1 : 0;

    const candidateProfile: UserProfile = {
      ...profile,
      xp: baseXp,
      weeklyXp: baseNextWeeklyXp,
      weekKey: currentWeek,
      streakDays: nextStreak,
      lastStudyDate: today,
      todayStudyDate: today,
      todayStudySeconds: baseTodaySec + addedStudySec,
      totalStudySeconds:
        addedStudySec > 0 ? (profile.totalStudySeconds || 0) + addedStudySec : profile.totalStudySeconds,
      cardsReviewedCount: extraCounters?.cardsReviewed
        ? (profile.cardsReviewedCount || 0) + extraCounters.cardsReviewed
        : profile.cardsReviewedCount,
      aiQuestionsAsked: extraCounters?.aiQuestions
        ? (profile.aiQuestionsAsked || 0) + extraCounters.aiQuestions
        : profile.aiQuestionsAsked,
      lessonsCompleted: extraCounters?.lessonsCompleted || profile.lessonsCompleted,
      perfectQuizCount: Math.min(10000, (profile.perfectQuizCount || 0) + perfectQuizDelta),
      highScoreQuizCount: Math.min(10000, (profile.highScoreQuizCount || 0) + highScoreQuizDelta),
    };

    const { newlyUnlocked, totalBonusXp, finalAchievements, achievementsPatch } =
      evaluateWithBonusCascade(candidateProfile);

    const nextXp = Math.min(1000000, baseXp + totalBonusXp);
    const nextWeeklyXp = Math.min(1000000, baseNextWeeklyXp + totalBonusXp);

    const updates: Partial<UserProfile> = {
      xp: nextXp,
      weeklyXp: nextWeeklyXp,
      weekKey: currentWeek,
      streakDays: nextStreak,
      lastStudyDate: today,
      todayStudyDate: today,
      todayStudySeconds: baseTodaySec + addedStudySec,
    };

    if (addedStudySec > 0) {
      updates.totalStudySeconds = (profile.totalStudySeconds || 0) + addedStudySec;
    }
    if (extraCounters?.cardsReviewed) {
      updates.cardsReviewedCount = (profile.cardsReviewedCount || 0) + extraCounters.cardsReviewed;
    }
    if (extraCounters?.aiQuestions) {
      updates.aiQuestionsAsked = (profile.aiQuestionsAsked || 0) + extraCounters.aiQuestions;
    }
    if (extraCounters?.lessonsCompleted) {
      updates.lessonsCompleted = extraCounters.lessonsCompleted;
    }
    if (perfectQuizDelta > 0) {
      updates.perfectQuizCount = candidateProfile.perfectQuizCount;
    }
    if (highScoreQuizDelta > 0) {
      updates.highScoreQuizCount = candidateProfile.highScoreQuizCount;
    }
    if (newlyUnlocked.length > 0) {
      updates.achievements = finalAchievements;
    }

    const queueXpDeltaOffline = async () => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = { ...prev, ...updates };
        void cacheUserProgressSnapshot(next);
        return next;
      });
      const mut = await enqueueOfflineProgressMutation({
        uid: user.uid,
        kind: 'xp_award',
        payload: {
          deltaXp: addedXp + totalBonusXp,
          studySeconds: addedStudySec,
          cardsReviewed: extraCounters?.cardsReviewed || 0,
          aiQuestions: extraCounters?.aiQuestions || 0,
          lessonsCompletedToAdd,
          perfectQuizDelta,
          highScoreQuizDelta,
          ...(newlyUnlocked.length > 0 ? { achievementsPatch } : {}),
          localDateKey: today,
          yesterdayDateKey: yesterday,
          weekKey: currentWeek,
        },
      });
      pendingMutationsRef.current = [...pendingMutationsRef.current, mut];
    };

    if (!isNavigatorOnline()) {
      await queueXpDeltaOffline();
      notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
      return newlyUnlocked;
    }

    try {
      const uRef = doc(db, 'users', user.uid);
      const lbRef = doc(db, 'leaderboard', user.uid);
      const batch = writeBatch(db);
      batch.update(uRef, { ...updates, updatedAt: serverTimestamp() });
      if (profile.leaderboardJoined) {
        batch.set(
          lbRef,
          {
            uid: user.uid,
            nickname: profile.nickname,
            avatarUrl: isValidAvatarUrl(profile.avatarUrl) ? profile.avatarUrl : '',
            xp: Math.round(Math.max(0, nextXp)),
            weeklyXp: Math.round(Math.max(0, nextWeeklyXp)),
            weekKey: currentWeek,
            joined: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await batch.commit();
      if (profile.leaderboardJoined) {
        invalidateLeaderboardCache();
      }
      notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
    } catch (error) {
      if (!auth.currentUser || deletingAccountRef.current) return [];
      if (isOfflineOrTransientFirestoreError(error)) {
        await queueXpDeltaOffline();
        notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
        return newlyUnlocked;
      }
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
    return newlyUnlocked;
  };

  const awardXp = async (
    deltaXp: number,
    extraCounters?: {
      studySeconds?: number;
      cardsReviewed?: number;
      aiQuestions?: number;
      lessonsCompleted?: string[];
      quizPercentage?: number;
    }
  ) => {
    await awardXpInternal(deltaXp, extraCounters);
  };

  const toggleLessonCompleted = async (lessonId: string, done?: boolean) => {
    if (!user || !profile) return;
    const current = profile.lessonsCompleted || [];
    const already = current.includes(lessonId);
    const shouldBeDone = done !== undefined ? done : !already;

    if (shouldBeDone === already) return;

    const nextList = shouldBeDone
      ? [...current, lessonId].slice(0, 100)
      : current.filter((id) => id !== lessonId);

    if (shouldBeDone) {
      const unlocked = await awardXpInternal(15, {
        studySeconds: 180,
        lessonsCompleted: nextList,
      });
      if (unlocked.length === 0) {
        triggerIosIsland({
          title: 'Lesson Completed',
          subtitle: '+15 XP earned',
          tone: 'emerald',
        });
      }
    } else if (!isNavigatorOnline()) {
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, lessonsCompleted: nextList };
        void cacheUserProgressSnapshot(next);
        return next;
      });
      const mut = await enqueueOfflineProgressMutation({
        uid: user.uid,
        kind: 'lesson_toggle',
        payload: { lessonId, done: false },
      });
      pendingMutationsRef.current = [...pendingMutationsRef.current, mut];
    } else {
      await updateUserProfile({ lessonsCompleted: nextList });
    }
  };

  const markCourseVisited = async (course: PhysicsCourse) => {
    if (!user || !profile) return;
    const existing = profile.visitedCourses || [];
    if (existing.includes(course)) return;
    const next = [...existing, course].slice(0, 3);
    const nextChecklist = { ...(profile.checklist || {}) };
    if (next.length === 3) {
      nextChecklist.open_3d_all_courses = true;
    }

    const currentWeek = getCurrentWeekKey();
    const baseWeekly = profile.weekKey === currentWeek ? profile.weeklyXp || 0 : 0;
    const candidateProfile: UserProfile = {
      ...profile,
      visitedCourses: next,
      checklist: nextChecklist,
      weekKey: currentWeek,
      weeklyXp: baseWeekly,
    };
    const { newlyUnlocked, totalBonusXp, finalAchievements } =
      evaluateWithBonusCascade(candidateProfile);

    if (!isNavigatorOnline()) {
      const nextXp = Math.min(1000000, (profile.xp || 0) + totalBonusXp);
      const nextWeeklyXp = Math.min(1000000, baseWeekly + totalBonusXp);
      setProfile((prev) => {
        if (!prev) return prev;
        const updated: UserProfile = {
          ...prev,
          visitedCourses: next,
          checklist: nextChecklist,
          ...(newlyUnlocked.length > 0
            ? {
                achievements: finalAchievements,
                xp: nextXp,
                weeklyXp: nextWeeklyXp,
                weekKey: currentWeek,
              }
            : {}),
        };
        void cacheUserProgressSnapshot(updated);
        return updated;
      });
      const mut = await enqueueOfflineProgressMutation({
        uid: user.uid,
        kind: 'course_visited',
        payload: { course },
      });
      pendingMutationsRef.current = [...pendingMutationsRef.current, mut];
      notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
      return;
    }

    const patch: Partial<UserProfile> = { visitedCourses: next, checklist: nextChecklist };
    if (newlyUnlocked.length > 0) {
      patch.achievements = finalAchievements;
      patch.xp = Math.min(1000000, (profile.xp || 0) + totalBonusXp);
      patch.weeklyXp = Math.min(1000000, baseWeekly + totalBonusXp);
      patch.weekKey = currentWeek;
    }
    await updateUserProfile(patch);
    notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
  };

  const toggleChecklistItem = async (key: ChecklistKey, done?: boolean) => {
    if (!user || !profile) return;
    const current = Boolean(profile.checklist?.[key]);
    const nextValue = done !== undefined ? done : !current;
    const nextChecklist = { ...(profile.checklist || {}), [key]: nextValue };

    const currentWeek = getCurrentWeekKey();
    const baseWeekly = profile.weekKey === currentWeek ? profile.weeklyXp || 0 : 0;
    const candidateProfile: UserProfile = {
      ...profile,
      checklist: nextChecklist,
      weekKey: currentWeek,
      weeklyXp: baseWeekly,
    };
    const { newlyUnlocked, totalBonusXp, finalAchievements } = nextValue
      ? evaluateWithBonusCascade(candidateProfile)
      : { newlyUnlocked: [], totalBonusXp: 0, finalAchievements: profile.achievements || {} };

    const queueChecklistOffline = async () => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = {
          ...prev,
          checklist: nextChecklist,
          ...(newlyUnlocked.length > 0
            ? {
                achievements: finalAchievements,
                xp: Math.min(1000000, (prev.xp || 0) + totalBonusXp),
                weeklyXp: Math.min(1000000, baseWeekly + totalBonusXp),
                weekKey: currentWeek,
              }
            : {}),
        };
        void cacheUserProgressSnapshot(next);
        return next;
      });
      const mut = await enqueueOfflineProgressMutation({
        uid: user.uid,
        kind: 'checklist_toggle',
        payload: { key, done: nextValue },
      });
      pendingMutationsRef.current = [...pendingMutationsRef.current, mut];
    };

    if (!isNavigatorOnline()) {
      await queueChecklistOffline();
      notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
      return;
    }

    try {
      if (newlyUnlocked.length > 0) {
        await updateUserProfile({
          checklist: nextChecklist,
          achievements: finalAchievements,
          xp: Math.min(1000000, (profile.xp || 0) + totalBonusXp),
          weeklyXp: Math.min(1000000, baseWeekly + totalBonusXp),
          weekKey: currentWeek,
        });
        notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
      } else {
        await updateDoc(doc(db, 'users', user.uid), {
          checklist: nextChecklist,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (!auth.currentUser || deletingAccountRef.current) return;
      if (isOfflineOrTransientFirestoreError(error)) {
        await queueChecklistOffline();
        notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
        return;
      }
      console.warn(`Checklist sync warning (users/${user.uid}):`, error);
    }
  };

  const syncAchievements = async (attempts: QuizAttempt[] = []) => {
    if (!user || !profile || achievementSyncInFlightRef.current) return;
    const currentWeek = getCurrentWeekKey();
    const baseWeekly = profile.weekKey === currentWeek ? profile.weeklyXp || 0 : 0;
    const perfectFromAttempts = attempts.filter((a) => a.percentage >= 100).length;
    const highFromAttempts = attempts.filter((a) => a.percentage >= 80).length;
    const nextPerfectCount = Math.min(
      10000,
      Math.max(profile.perfectQuizCount || 0, perfectFromAttempts)
    );
    const nextHighScoreCount = Math.min(
      10000,
      Math.max(profile.highScoreQuizCount || 0, highFromAttempts)
    );

    const candidateProfile: UserProfile = {
      ...profile,
      weekKey: currentWeek,
      weeklyXp: baseWeekly,
      perfectQuizCount: nextPerfectCount,
      highScoreQuizCount: nextHighScoreCount,
    };

    const { newlyUnlocked, totalBonusXp, finalAchievements } = evaluateWithBonusCascade(
      candidateProfile,
      attempts
    );

    const needsCounterBackfill =
      nextPerfectCount > (profile.perfectQuizCount || 0) ||
      nextHighScoreCount > (profile.highScoreQuizCount || 0);

    if (newlyUnlocked.length === 0 && !needsCounterBackfill) return;

    achievementSyncInFlightRef.current = true;
    try {
      const patch: Partial<UserProfile> = {};
      if (needsCounterBackfill) {
        patch.perfectQuizCount = nextPerfectCount;
        patch.highScoreQuizCount = nextHighScoreCount;
      }
      if (newlyUnlocked.length > 0) {
        patch.achievements = finalAchievements;
        patch.xp = Math.min(1000000, (profile.xp || 0) + totalBonusXp);
        patch.weeklyXp = Math.min(1000000, baseWeekly + totalBonusXp);
        patch.weekKey = currentWeek;
      }
      await updateUserProfile(patch);
      notifyUnlockedAchievements(newlyUnlocked, totalBonusXp);
    } catch (err) {
      console.warn('Achievement sync warning:', err);
    } finally {
      achievementSyncInFlightRef.current = false;
    }
  };

  const joinGlobalLeaderboard = async (nicknameOverride?: string) => {
    if (!user || !profile) return;
    const rawName = nicknameOverride !== undefined ? nicknameOverride : profile.nickname || profile.username;
    const trimmed = rawName.trim();
    if (trimmed.length < 2 || trimmed.length > 24) {
      throw new Error('Leaderboard username must be between 2 and 24 characters.');
    }
    const cleanName = sanitizeUsername(trimmed);
    const currentWeek = getCurrentWeekKey();
    const lbXp = Math.round(Math.max(0, Number(profile.xp) || 0));
    const lbWeeklyXp = Math.round(
      Math.max(0, Number(profile.weekKey === currentWeek ? profile.weeklyXp || 0 : 0) || 0)
    );

    const userRef = doc(db, 'users', user.uid);
    const lbRef = doc(db, 'leaderboard', user.uid);

    const batch = writeBatch(db);
    batch.update(userRef, {
      leaderboardJoined: true,
      username: cleanName,
      nickname: cleanName,
      updatedAt: serverTimestamp(),
    });
    batch.set(lbRef, {
      uid: user.uid,
      nickname: cleanName,
      avatarUrl: isValidAvatarUrl(profile.avatarUrl) ? profile.avatarUrl : '',
      xp: lbXp,
      weeklyXp: lbWeeklyXp,
      weekKey: currentWeek,
      joined: true,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      syncedLbUidsRef.current.add(user.uid);
      invalidateLeaderboardCache();
      await updateProfile(user, { displayName: cleanName }).catch(() => undefined);
      playUiSound('celebrate', true);
      triggerIosIsland({
        title: 'Joined Leaderboard',
        subtitle: `Active as ${cleanName}`,
        tone: 'emerald',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leaderboard/${user.uid}`);
    }
  };

  const leaveGlobalLeaderboard = async () => {
    if (!user || !profile) return;
    const userRef = doc(db, 'users', user.uid);
    const lbRef = doc(db, 'leaderboard', user.uid);

    const batch = writeBatch(db);
    batch.update(userRef, {
      leaderboardJoined: false,
      updatedAt: serverTimestamp(),
    });
    batch.delete(lbRef);

    try {
      await batch.commit();
      syncedLbUidsRef.current.add(user.uid);
      invalidateLeaderboardCache();
      playUiSound('toggle', true);
      triggerIosIsland({
        title: 'Left Leaderboard',
        subtitle: 'Your XP is now private',
        tone: 'neutral',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leaderboard/${user.uid}`);
    }
  };

  const deleteAccountAndData = async (options?: {
    onProgress?: (progress: DeleteAccountProgress) => void;
  }) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) return;

    const uid = currentUser.uid;
    const report = (progress: DeleteAccountProgress) => {
      options?.onProgress?.(progress);
    };

    try {
      // 1. Prevent profile recreation & detach user snapshot listener during teardown
      deletingAccountRef.current = true;
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      // 2. Query & delete all user-owned collections in parallel batches
      report({
        step: 'collections',
        percent: 35,
        label: 'Removing study materials, flashcards & AI history…',
      });
      const userOwnedCollections = [
        'materials',
        'studySets',
        'quizAttempts',
        'studySessions',
        'aiMessages',
        'aiChatSessions',
        'visualizerScenarios',
      ];
      const snaps = await Promise.all(
        userOwnedCollections.map((colName) =>
          getDocs(query(collection(db, colName), where('userId', '==', uid)))
        )
      );

      const docRefs = snaps.flatMap((snap) => snap.docs.map((d) => d.ref));
      if (docRefs.length > 0) {
        const BATCH_LIMIT = 450;
        const batchCommits: Promise<void>[] = [];
        for (let i = 0; i < docRefs.length; i += BATCH_LIMIT) {
          const chunk = docRefs.slice(i, i + BATCH_LIMIT);
          const batch = writeBatch(db);
          chunk.forEach((ref) => batch.delete(ref));
          batchCommits.push(batch.commit());
        }
        await Promise.all(batchCommits);
      }

      // 3. Delete leaderboard & private user profile + clear user-scoped localStorage
      report({
        step: 'profile',
        percent: 70,
        label: 'Erasing profile, leaderboard & saved preferences…',
      });
      const finalBatch = writeBatch(db);
      finalBatch.delete(doc(db, 'leaderboard', uid));
      finalBatch.delete(doc(db, 'users', uid));
      await finalBatch.commit();
      syncedLbUidsRef.current.delete(uid);
      resetLeaderboardCache();
      clearUserLocalStorage(uid);
      await clearOfflineProgressForUser(uid, { clearPersisted: true });

      // 4. Delete Firebase Auth user directly (no Google popup) and sign out cleanly
      report({
        step: 'auth',
        percent: 90,
        label: 'Finalizing account removal & signing out…',
      });
      let authDeleted = false;
      try {
        await deleteUser(currentUser);
        authDeleted = true;
      } catch (authErr) {
        const code = (authErr as { code?: string })?.code ?? '';
        if (code !== 'auth/requires-recent-login') {
          throw authErr;
        }
      }

      await signOut(auth).catch(() => undefined);

      report({
        step: 'done',
        percent: 100,
        label: 'Account deleted. Returning to Sign In…',
      });

      setAccountDeletedNotice(
        authDeleted
          ? 'Your account and all study records have been permanently deleted.'
          : 'All your profile data, leaderboard entry, and study records were deleted, and you have been signed out. To also remove your login credential, sign in once more and delete right away.'
      );
      triggerIosAuthTransition({ mode: 'deleted' });
      playUiSound('lock', true);
      triggerIosIsland({
        title: 'Account Deleted',
        subtitle: 'Returning to Sign In',
        tone: 'neutral',
      });

      setAuthError(null);
      setProfile(null);
      setUser(null);
    } catch (err) {
      const msg = formatAuthError(err);
      throw new Error(msg);
    } finally {
      deletingAccountRef.current = false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        accountDeletedNotice,
        clearAuthError,
        clearAccountDeletedNotice,
        signUpWithAccount,
        signInWithAccount,
        signInWithGoogle,
        signOutUser,
        updateUserProfile,
        awardXp,
        toggleLessonCompleted,
        markCourseVisited,
        toggleChecklistItem,
        syncAchievements,
        joinGlobalLeaderboard,
        leaveGlobalLeaderboard,
        deleteAccountAndData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
