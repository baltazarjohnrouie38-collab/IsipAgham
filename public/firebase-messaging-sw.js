// IsipAgham Firebase Service Worker
// Handles FCM background push notifications AND offline progress caching + automatic Background Sync to Firestore.

const SYNC_DB_NAME = 'isipagham-offline-sync';
const SYNC_DB_VERSION = 1;
const STORE_SNAPSHOTS = 'progressSnapshots';
const STORE_QUEUE = 'progressQueue';
const STORE_CONFIG = 'syncConfig';
const PROGRESS_SYNC_TAG = 'isipagham-progress-sync';

// Short-lived ID tokens live strictly in worker memory (never persisted on disk).
const authTokensByUid = new Map();
let activeSyncPromise = null;

function openSyncDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in service worker'));
      return;
    }
    const req = indexedDB.open(SYNC_DB_NAME, SYNC_DB_VERSION);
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
    req.onerror = () => reject(req.error || new Error('Failed to open sync IndexedDB'));
  });
}

async function idbGet(storeName, key) {
  const db = await openSyncDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, value) {
  const db = await openSyncDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName, key) {
  const db = await openSyncDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAllQueue(uid) {
  const db = await openSyncDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const store = tx.objectStore(STORE_QUEUE);
    const req = uid ? store.index('by_uid').getAll(uid) : store.getAll();
    req.onsuccess = () => {
      const items = Array.isArray(req.result) ? req.result : [];
      items.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

async function idbClearQueueForUid(uid) {
  const items = await idbGetAllQueue(uid);
  if (items.length === 0) return;
  const db = await openSyncDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    for (const item of items) {
      store.delete(item.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

function getCurrentWeekKey(date = new Date()) {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function applyMutationToSnapshot(snapshot, mutation) {
  if (!snapshot || !mutation) return snapshot;
  const next = { ...snapshot, updatedAtMs: Date.now() };
  const p = mutation.payload || {};

  if (mutation.kind === 'xp_award') {
    const addedXp = Math.max(0, Math.round(Number(p.deltaXp) || 0));
    const weekKey = p.weekKey || getCurrentWeekKey();
    const today = p.localDateKey || getLocalDateKey();
    const yesterday = p.yesterdayDateKey || getYesterdayDateKey();

    next.xp = Math.min(1000000, Math.max(0, (Number(next.xp) || 0) + addedXp));
    const baseWeekly = next.weekKey === weekKey ? Number(next.weeklyXp) || 0 : 0;
    next.weeklyXp = Math.min(1000000, baseWeekly + addedXp);
    next.weekKey = weekKey;

    let streak = Number(next.streakDays) || 0;
    if (next.lastStudyDate === today) {
      streak = Math.max(1, streak);
    } else if (next.lastStudyDate === yesterday) {
      streak = streak + 1;
    } else if (!next.lastStudyDate || next.lastStudyDate < today) {
      streak = 1;
    }
    next.streakDays = streak;
    next.lastStudyDate = today;

    const addedSec = Math.max(0, Math.round(Number(p.studySeconds) || 0));
    const baseTodaySec = next.todayStudyDate === today ? Number(next.todayStudySeconds) || 0 : 0;
    next.todayStudyDate = today;
    next.todayStudySeconds = baseTodaySec + addedSec;
    if (addedSec > 0) {
      next.totalStudySeconds = Math.min(100000000, (Number(next.totalStudySeconds) || 0) + addedSec);
    }
    if (p.cardsReviewed) {
      next.cardsReviewedCount = Math.min(
        10000000,
        (Number(next.cardsReviewedCount) || 0) + Math.max(0, Math.round(Number(p.cardsReviewed) || 0))
      );
    }
    if (p.aiQuestions) {
      next.aiQuestionsAsked = Math.min(
        1000000,
        (Number(next.aiQuestionsAsked) || 0) + Math.max(0, Math.round(Number(p.aiQuestions) || 0))
      );
    }
    if (Array.isArray(p.lessonsCompletedToAdd) && p.lessonsCompletedToAdd.length > 0) {
      const merged = new Set(Array.isArray(next.lessonsCompleted) ? next.lessonsCompleted : []);
      p.lessonsCompletedToAdd.forEach((id) => merged.add(id));
      next.lessonsCompleted = Array.from(merged).slice(0, 100);
    }
  } else if (mutation.kind === 'lesson_toggle') {
    const current = Array.isArray(next.lessonsCompleted) ? [...next.lessonsCompleted] : [];
    if (p.done) {
      if (!current.includes(p.lessonId)) current.push(p.lessonId);
      next.lessonsCompleted = current.slice(0, 100);
    } else {
      next.lessonsCompleted = current.filter((id) => id !== p.lessonId);
    }
  } else if (mutation.kind === 'checklist_toggle') {
    next.checklist = { ...(next.checklist || {}), [p.key]: Boolean(p.done) };
  } else if (mutation.kind === 'course_visited') {
    const existing = Array.isArray(next.visitedCourses) ? [...next.visitedCourses] : [];
    if (!existing.includes(p.course)) existing.push(p.course);
    next.visitedCourses = existing.slice(0, 3);
    if (next.visitedCourses.length === 3) {
      next.checklist = { ...(next.checklist || {}), open_3d_all_courses: true };
    }
  } else if (mutation.kind === 'profile_patch' && p.updates && typeof p.updates === 'object') {
    Object.assign(next, p.updates);
  }

  return next;
}

// --- Firestore REST Value Serialization Helpers ---
function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((v) => toFirestoreValue(v)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function fromFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const list = val.arrayValue && Array.isArray(val.arrayValue.values) ? val.arrayValue.values : [];
    return list.map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = (val.mapValue && val.mapValue.fields) || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function fromFirestoreDocument(docJson) {
  const out = {};
  const fields = (docJson && docJson.fields) || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

async function broadcastToClients(message) {
  try {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      client.postMessage(message);
    }
  } catch {
    // ignore broadcast failures
  }
}

async function tryFlushViaWindowClient(uid) {
  const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!clientList || clientList.length === 0) {
    return { handled: false };
  }

  for (const client of clientList) {
    try {
      const res = await new Promise((resolve) => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve({ handled: false }), 4500);
        channel.port1.onmessage = (evt) => {
          clearTimeout(timer);
          resolve(evt.data || { handled: true });
        };
        client.postMessage(
          { type: 'ISIPAGHAM_FLUSH_PROGRESS_QUEUE', uid },
          [channel.port2]
        );
      });
      if (res && res.handled) {
        return res;
      }
    } catch {
      // try next client or fall back to REST commit
    }
  }

  return { handled: false };
}

async function syncViaFirestoreRest(uid, items) {
  if (!items || items.length === 0) return { syncedIds: [] };
  const tokenEntry = authTokensByUid.get(uid);
  const config = await idbGet(STORE_CONFIG, 'firebase');

  if (!tokenEntry || !tokenEntry.token || !config || !config.projectId || !config.databaseId) {
    return { syncedIds: [] };
  }
  if (tokenEntry.expiresAtMs && Date.now() > tokenEntry.expiresAtMs - 15000) {
    return { syncedIds: [] };
  }

  const projectId = config.projectId;
  const databaseId = config.databaseId;
  const baseDocsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;
  const commitUrl = `${baseDocsUrl}:commit`;
  const docPrefix = `projects/${projectId}/databases/${databaseId}/documents`;

  const syncedIds = [];

  // Partition into user-doc mutations (need read-merge-write) and independent document mutations
  const userMutations = [];
  const docMutations = [];
  for (const item of items) {
    if (
      item.kind === 'xp_award' ||
      item.kind === 'lesson_toggle' ||
      item.kind === 'checklist_toggle' ||
      item.kind === 'course_visited' ||
      item.kind === 'profile_patch'
    ) {
      userMutations.push(item);
    } else {
      docMutations.push(item);
    }
  }

  // 1. Flush user profile mutations atomically against latest server profile
  if (userMutations.length > 0) {
    try {
      const userDocRes = await fetch(`${baseDocsUrl}/users/${encodeURIComponent(uid)}`, {
        headers: { Authorization: `Bearer ${tokenEntry.token}` },
      });
      if (userDocRes.ok) {
        const userDocJson = await userDocRes.json();
        const serverData = fromFirestoreDocument(userDocJson);

        const nextProfile = { ...serverData };
        const changedKeys = new Set();

        for (const mut of userMutations) {
          const p = mut.payload || {};
          if (mut.kind === 'xp_award') {
            const addedXp = Math.max(0, Math.round(Number(p.deltaXp) || 0));
            const weekKey = p.weekKey || getCurrentWeekKey();
            const today = p.localDateKey || getLocalDateKey();
            const yesterday = p.yesterdayDateKey || getYesterdayDateKey();

            nextProfile.xp = Math.min(1000000, Math.max(0, (Number(nextProfile.xp) || 0) + addedXp));
            const baseWeekly =
              nextProfile.weekKey === weekKey ? Number(nextProfile.weeklyXp) || 0 : 0;
            nextProfile.weeklyXp = Math.min(1000000, baseWeekly + addedXp);
            nextProfile.weekKey = weekKey;

            let streak = Number(nextProfile.streakDays) || 0;
            if (nextProfile.lastStudyDate === today) {
              streak = Math.max(1, streak);
            } else if (nextProfile.lastStudyDate === yesterday) {
              streak = streak + 1;
            } else if (!nextProfile.lastStudyDate || nextProfile.lastStudyDate < today) {
              streak = 1;
            }
            nextProfile.streakDays = streak;
            nextProfile.lastStudyDate = today;

            const addedSec = Math.max(0, Math.round(Number(p.studySeconds) || 0));
            const baseTodaySec =
              nextProfile.todayStudyDate === today ? Number(nextProfile.todayStudySeconds) || 0 : 0;
            nextProfile.todayStudyDate = today;
            nextProfile.todayStudySeconds = baseTodaySec + addedSec;

            [
              'xp',
              'weeklyXp',
              'weekKey',
              'streakDays',
              'lastStudyDate',
              'todayStudyDate',
              'todayStudySeconds',
            ].forEach((k) => changedKeys.add(k));

            if (addedSec > 0) {
              nextProfile.totalStudySeconds = Math.min(
                100000000,
                (Number(nextProfile.totalStudySeconds) || 0) + addedSec
              );
              changedKeys.add('totalStudySeconds');
            }
            if (p.cardsReviewed) {
              nextProfile.cardsReviewedCount = Math.min(
                10000000,
                (Number(nextProfile.cardsReviewedCount) || 0) +
                  Math.max(0, Math.round(Number(p.cardsReviewed) || 0))
              );
              changedKeys.add('cardsReviewedCount');
            }
            if (p.aiQuestions) {
              nextProfile.aiQuestionsAsked = Math.min(
                1000000,
                (Number(nextProfile.aiQuestionsAsked) || 0) +
                  Math.max(0, Math.round(Number(p.aiQuestions) || 0))
              );
              changedKeys.add('aiQuestionsAsked');
            }
            if (Array.isArray(p.lessonsCompletedToAdd) && p.lessonsCompletedToAdd.length > 0) {
              const mergedLessons = new Set(
                Array.isArray(nextProfile.lessonsCompleted) ? nextProfile.lessonsCompleted : []
              );
              p.lessonsCompletedToAdd.forEach((id) => mergedLessons.add(id));
              nextProfile.lessonsCompleted = Array.from(mergedLessons).slice(0, 100);
              changedKeys.add('lessonsCompleted');
            }
          } else if (mut.kind === 'lesson_toggle') {
            const list = Array.isArray(nextProfile.lessonsCompleted)
              ? [...nextProfile.lessonsCompleted]
              : [];
            nextProfile.lessonsCompleted = p.done
              ? Array.from(new Set([...list, p.lessonId])).slice(0, 100)
              : list.filter((id) => id !== p.lessonId);
            changedKeys.add('lessonsCompleted');
          } else if (mut.kind === 'checklist_toggle') {
            nextProfile.checklist = { ...(nextProfile.checklist || {}), [p.key]: Boolean(p.done) };
            changedKeys.add('checklist');
          } else if (mut.kind === 'course_visited') {
            const visited = Array.isArray(nextProfile.visitedCourses)
              ? [...nextProfile.visitedCourses]
              : [];
            if (!visited.includes(p.course)) visited.push(p.course);
            nextProfile.visitedCourses = visited.slice(0, 3);
            changedKeys.add('visitedCourses');
            if (nextProfile.visitedCourses.length === 3) {
              nextProfile.checklist = {
                ...(nextProfile.checklist || {}),
                open_3d_all_courses: true,
              };
              changedKeys.add('checklist');
            }
          } else if (mut.kind === 'profile_patch' && p.updates && typeof p.updates === 'object') {
            for (const [k, v] of Object.entries(p.updates)) {
              if (k !== 'createdAt' && k !== 'updatedAt' && k !== 'uid') {
                nextProfile[k] = v;
                changedKeys.add(k);
              }
            }
          }
        }

        if (changedKeys.size > 0) {
          const updatePayload = {};
          const fieldPaths = Array.from(changedKeys);
          for (const key of fieldPaths) {
            updatePayload[key] = nextProfile[key];
          }

          const writes = [
            {
              update: {
                name: `${docPrefix}/users/${uid}`,
                fields: toFirestoreFields(updatePayload),
              },
              updateMask: { fieldPaths },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
          ];

          if (nextProfile.leaderboardJoined === true) {
            const currentWeek = getCurrentWeekKey();
            const lbPayload = {
              uid,
              nickname: String(nextProfile.nickname || nextProfile.username || 'Student').slice(0, 24),
              avatarUrl: typeof nextProfile.avatarUrl === 'string' ? nextProfile.avatarUrl : '',
              xp: Math.round(Math.max(0, Number(nextProfile.xp) || 0)),
              weeklyXp: Math.round(
                Math.max(
                  0,
                  Number(nextProfile.weekKey === currentWeek ? nextProfile.weeklyXp || 0 : 0) || 0
                )
              ),
              weekKey: currentWeek,
              joined: true,
            };
            writes.push({
              update: {
                name: `${docPrefix}/leaderboard/${uid}`,
                fields: toFirestoreFields(lbPayload),
              },
              updateMask: {
                fieldPaths: ['uid', 'nickname', 'avatarUrl', 'xp', 'weeklyXp', 'weekKey', 'joined'],
              },
              updateTransforms: [
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            });
          }

          const commitRes = await fetch(commitUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenEntry.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ writes }),
          });

          if (commitRes.ok) {
            for (const mut of userMutations) {
              await idbDelete(STORE_QUEUE, mut.id);
              syncedIds.push(mut.id);
            }
            await idbPut(STORE_SNAPSHOTS, {
              ...nextProfile,
              uid,
              updatedAtMs: Date.now(),
            });
          }
        }
      }
    } catch {
      // Keep user mutations queued for next online flush
    }
  }

  // 2. Flush independent study documents (quizAttempts, studySessions, studySets flashcards)
  for (const mut of docMutations) {
    const p = mut.payload || {};
    try {
      let writeSpec = null;
      if (mut.kind === 'quiz_attempt' && p.docId) {
        const docName = `${docPrefix}/quizAttempts/${p.docId}`;
        writeSpec = {
          update: {
            name: docName,
            fields: toFirestoreFields({
              id: p.docId,
              userId: uid,
              studySetId: p.studySetId,
              studySetTitle: String(p.studySetTitle || '').slice(0, 160),
              course: p.course,
              score: Math.max(0, Math.round(Number(p.score) || 0)),
              totalQuestions: Math.max(1, Math.round(Number(p.totalQuestions) || 1)),
              percentage: Math.max(0, Math.min(100, Math.round(Number(p.percentage) || 0))),
              xpEarned: Math.max(0, Math.round(Number(p.xpEarned) || 0)),
            }),
          },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        };
      } else if (mut.kind === 'study_session' && p.docId) {
        const docName = `${docPrefix}/studySessions/${p.docId}`;
        writeSpec = {
          update: {
            name: docName,
            fields: toFirestoreFields({
              id: p.docId,
              userId: uid,
              type: p.type,
              durationSeconds: Math.max(0, Math.round(Number(p.durationSeconds) || 0)),
              cardsReviewed: Math.max(0, Math.round(Number(p.cardsReviewed) || 0)),
              xpEarned: Math.max(0, Math.round(Number(p.xpEarned) || 0)),
            }),
          },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        };
      } else if (mut.kind === 'flashcard_review' && p.setId && Array.isArray(p.flashcards)) {
        const docName = `${docPrefix}/studySets/${p.setId}`;
        writeSpec = {
          update: {
            name: docName,
            fields: toFirestoreFields({
              flashcards: p.flashcards.slice(0, 50),
            }),
          },
          updateMask: { fieldPaths: ['flashcards'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        };
      }

      if (!writeSpec) {
        await idbDelete(STORE_QUEUE, mut.id);
        syncedIds.push(mut.id);
        continue;
      }

      const commitRes = await fetch(commitUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenEntry.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ writes: [writeSpec] }),
      });

      if (commitRes.ok) {
        await idbDelete(STORE_QUEUE, mut.id);
        syncedIds.push(mut.id);
      }
    } catch {
      // Keep item queued for next sync attempt
    }
  }

  return { syncedIds };
}

async function runBackgroundSync(targetUid) {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      const queue = await idbGetAllQueue(targetUid || null);
      if (queue.length === 0) {
        await broadcastToClients({
          type: 'ISIPAGHAM_SYNC_STATUS',
          uid: targetUid || null,
          pendingCount: 0,
        });
        return { ok: true, syncedCount: 0, pendingCount: 0 };
      }

      const uids = Array.from(new Set(queue.map((item) => item.uid).filter(Boolean)));
      let totalSynced = 0;

      for (const uid of uids) {
        const clientResult = await tryFlushViaWindowClient(uid);
        if (clientResult && clientResult.handled) {
          totalSynced += Number(clientResult.syncedCount || 0);
          continue;
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          continue;
        }
        const uidItems = queue.filter((item) => item.uid === uid);
        const restResult = await syncViaFirestoreRest(uid, uidItems);
        totalSynced += restResult.syncedIds.length;
      }

      const remaining = await idbGetAllQueue(targetUid || null);
      await broadcastToClients({
        type: 'ISIPAGHAM_SYNC_COMPLETED',
        uid: targetUid || null,
        syncedCount: totalSynced,
        pendingCount: remaining.length,
      });

      return { ok: true, syncedCount: totalSynced, pendingCount: remaining.length };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('sync', (event) => {
  if (
    event.tag === PROGRESS_SYNC_TAG ||
    event.tag === 'firebase-sync-user-progress'
  ) {
    event.waitUntil(runBackgroundSync(null));
  }
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];

  const reply = (payload) => {
    if (port) {
      try {
        port.postMessage(payload);
      } catch {
        // ignore closed port
      }
    }
  };

  if (data.type === 'ISIPAGHAM_SW_SET_AUTH_CONTEXT') {
    event.waitUntil(
      (async () => {
        if (data.projectId && data.databaseId) {
          await idbPut(STORE_CONFIG, {
            key: 'firebase',
            projectId: data.projectId,
            databaseId: data.databaseId,
          }).catch(() => undefined);
        }
        if (data.uid && data.idToken) {
          authTokensByUid.set(data.uid, {
            token: data.idToken,
            expiresAtMs: Number(data.expiresAtMs || Date.now() + 50 * 60 * 1000),
          });
        } else if (data.uid && data.idToken === null) {
          authTokensByUid.delete(data.uid);
        }
        reply({ ok: true });
      })()
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_CACHE_USER_PROGRESS' && data.snapshot && data.snapshot.uid) {
    event.waitUntil(
      (async () => {
        try {
          await idbPut(STORE_SNAPSHOTS, {
            ...data.snapshot,
            updatedAtMs: Date.now(),
          });
          reply({ ok: true });
        } catch (err) {
          reply({ ok: false, error: String(err) });
        }
      })()
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_GET_CACHED_PROGRESS' && data.uid) {
    event.waitUntil(
      (async () => {
        try {
          const [snapshot, pendingMutations] = await Promise.all([
            idbGet(STORE_SNAPSHOTS, data.uid),
            idbGetAllQueue(data.uid),
          ]);
          reply({ ok: true, snapshot, pendingMutations });
        } catch (err) {
          reply({ ok: false, snapshot: null, pendingMutations: [], error: String(err) });
        }
      })()
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_QUEUE_PROGRESS_MUTATION' && data.mutation && data.mutation.id) {
    event.waitUntil(
      (async () => {
        try {
          await idbPut(STORE_QUEUE, data.mutation);
          const existingSnap = await idbGet(STORE_SNAPSHOTS, data.mutation.uid);
          if (existingSnap) {
            const updatedSnap = applyMutationToSnapshot(existingSnap, data.mutation);
            await idbPut(STORE_SNAPSHOTS, updatedSnap);
          }
          if (self.registration && self.registration.sync && typeof self.registration.sync.register === 'function') {
            await self.registration.sync.register(PROGRESS_SYNC_TAG).catch(() => undefined);
          }
          const pending = await idbGetAllQueue(data.mutation.uid);
          await broadcastToClients({
            type: 'ISIPAGHAM_SYNC_STATUS',
            uid: data.mutation.uid,
            pendingCount: pending.length,
          });
          reply({ ok: true, pendingCount: pending.length });
        } catch (err) {
          reply({ ok: false, error: String(err) });
        }
      })()
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_MARK_MUTATIONS_SYNCED' && Array.isArray(data.ids)) {
    event.waitUntil(
      (async () => {
        try {
          for (const id of data.ids) {
            await idbDelete(STORE_QUEUE, id);
          }
          const pending = data.uid ? await idbGetAllQueue(data.uid) : [];
          await broadcastToClients({
            type: 'ISIPAGHAM_SYNC_STATUS',
            uid: data.uid || null,
            pendingCount: pending.length,
          });
          reply({ ok: true, pendingCount: pending.length });
        } catch (err) {
          reply({ ok: false, error: String(err) });
        }
      })()
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_TRIGGER_PROGRESS_SYNC') {
    event.waitUntil(
      runBackgroundSync(data.uid || null).then((result) => {
        reply(result);
      })
    );
    return;
  }

  if (data.type === 'ISIPAGHAM_CLEAR_USER_SYNC' && data.uid) {
    event.waitUntil(
      (async () => {
        authTokensByUid.delete(data.uid);
        if (data.clearPersisted) {
          await idbDelete(STORE_SNAPSHOTS, data.uid).catch(() => undefined);
          await idbClearQueueForUid(data.uid).catch(() => undefined);
        }
        reply({ ok: true });
      })()
    );
  }
});

// Firebase Cloud Messaging background push handler
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'IsipAgham', body: event.data.text() } };
  }

  const title = payload?.notification?.title || 'IsipAgham Study Reminder';
  const body =
    payload?.notification?.body ||
    'You have Physics study reminders waiting. Tap to read in your notification bell.';
  const notifId = payload?.data?.notifId || '';
  const targetUrl = notifId
    ? `/notifications?notif=${encodeURIComponent(notifId)}`
    : '/notifications';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/isipagham-icon-192.png',
      badge: '/isipagham-favicon-32.png',
      data: { url: targetUrl, notifId, title, body },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/?openBell=1';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'OPEN_NOTIFICATION_BELL',
              notifId: data.notifId || null,
              title: event.notification.title || data.title || null,
              body: event.notification.body || data.body || null,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
