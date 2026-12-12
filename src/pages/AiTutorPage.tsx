import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Atom,
  BookOpen,
  Bot,
  Check,
  History,
  Lightbulb,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ALL_LESSONS, buildLessonStudyText, getLessonById } from '../data/lessons';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { NATURAL_VOICE_OPTIONS, useSpeech } from '../hooks/useSpeech';
import { askPhysicsTutorApi, type NaturalVoiceName } from '../lib/api';
import {
  clearAiMessages,
  createAiChatSession,
  deleteAiChatSession,
  saveAiMessage,
  subscribeAiChatSessions,
  subscribeAiMessages,
  subscribeMaterials,
  updateAiChatSession,
} from '../lib/studyService';
import type { AiChatSession, AiMessage, PhysicsCourse, StudyMaterial } from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Input';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EquationKeyboard } from '../components/ui/EquationKeyboard';
import { MathText } from '../components/ui/MathText';

const STARTER_PROMPTS = [
  {
    course: 'Physics 1',
    text: 'How do I find the maximum height and range of a projectile launched at 35° with speed 20 m/s?',
  },
  {
    course: 'Physics 2',
    text: "Explain Archimedes' principle and how to calculate buoyant force with SI units.",
  },
  {
    course: 'Physics 3',
    text: 'What is the difference between series and parallel DC circuits using Ohm’s law?',
  },
  {
    course: 'Physics 3',
    text: "Explain Faraday's and Lenz's laws when a magnet moves into a wire coil.",
  },
];

interface ChatThreadSummary {
  id: string;
  title: string;
  course?: PhysicsCourse;
  contextKey?: string;
  contextLabel?: string;
  lastMessagePreview: string;
  messageCount: number;
  updatedAtMs: number;
  isLegacy?: boolean;
}

function getTimestampMs(value?: { toMillis?: () => number } | null): number {
  if (value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  return Date.now();
}

function deriveChatTitle(questionText: string, contextLabel?: string): string {
  const cleanQ = questionText.trim().replace(/\s+/g, ' ');
  if (cleanQ.length <= 54) return cleanQ;
  const shortened = cleanQ.slice(0, 52).trimEnd();
  if (shortened.length >= 20) return `${shortened}…`;
  return contextLabel ? contextLabel.slice(0, 60) : 'Physics Study Chat';
}

function formatChatPreview(raw: string, maxLen = 140): string {
  if (!raw) return '';
  let clean = raw
    .replace(/\r\n/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*\*|\*\*|`/g, '')
    .replace(/\|[ \t]*:?-{2,}:?[ \t]*(?=\|)/g, ' ')
    .replace(/\|+/g, ' ')
    .replace(/\\(?:frac|tfrac|dfrac)\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\(?:vec|hat|bar)\{([^{}]+)\}/g, '$1')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\theta/g, 'θ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\Phi/g, 'Φ')
    .replace(/\\tau/g, 'τ')
    .replace(/\\varepsilon/g, 'ε')
    .replace(/\\omega/g, 'ω')
    .replace(/\\alpha/g, 'α')
    .replace(/\\mu/g, 'μ')
    .replace(/\\rho/g, 'ρ')
    .replace(/\\pi/g, 'π')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\approx/g, '≈')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\implies/g, '⇒')
    .replace(/\\(?:left|right|quad|;|,)/g, ' ')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\$\$?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function formatThreadTime(ms: number): string {
  const now = new Date();
  const d = new Date(ms);
  const sameDay =
    now.getFullYear() === d.getFullYear() &&
    now.getMonth() === d.getMonth() &&
    now.getDate() === d.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getBucketLabel(ms: number): 'Today' | 'Last 7 Days' | 'Earlier' {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ms >= startOfToday) return 'Today';
  if (ms >= startOfToday - 7 * 24 * 60 * 60 * 1000) return 'Last 7 Days';
  return 'Earlier';
}

export const AiTutorPage: React.FC = () => {
  const { user, profile, awardXp, toggleChecklistItem } = useAuth();
  const isOnline = useOnlineStatus();
  const {
    supported: ttsSupported,
    speaking,
    loading: ttsLoading,
    speechError,
    voice,
    setVoice,
    speak,
    stop,
  } = useSpeech();
  const [searchParams, setSearchParams] = useSearchParams();

  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [allMessages, setAllMessages] = useState<AiMessage[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState('');
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [controlsExpanded, setControlsExpanded] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingThreadId, setDeletingThreadId] = useState<string | null>(null);

  const [selectedContextKey, setSelectedContextKey] = useState<string>('');
  const [simpleMode, setSimpleMode] = useState(false);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedRetry, setFailedRetry] = useState<{
    question: string;
    simpleMode: boolean;
    sessionId: string | null;
  } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [eqPadOpen, setEqPadOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const questionInputRef = useRef<HTMLInputElement | null>(null);
  const initialSelectionDoneRef = useRef(false);
  const openedWithQueryRef = useRef(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const lessonParam = searchParams.get('lessonId');
    let changed = false;

    if (lessonParam) {
      const found = getLessonById(lessonParam);
      if (found) {
        openedWithQueryRef.current = true;
        setActiveSessionId(null);
        setSelectedContextKey(`lesson:${found.id}`);
        if (!qParam) {
          setQuestion(`Can you walk me through ${found.code} ${found.title} with a simple example?`);
        }
        changed = true;
      }
    }

    if (qParam && qParam.trim()) {
      openedWithQueryRef.current = true;
      setActiveSessionId(null);
      setQuestion(qParam.trim());
      changed = true;
    }

    if (changed) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!user) return;
    const unsubMats = subscribeMaterials(user.uid, (list) => {
      setMaterials(list);
    });
    const unsubSessions = subscribeAiChatSessions(user.uid, (list) => {
      setSessions(list);
      setSessionsLoaded(true);
    });
    const unsubMsgs = subscribeAiMessages(user.uid, setAllMessages);
    return () => {
      unsubMats();
      unsubSessions();
      unsubMsgs();
    };
  }, [user]);

  const legacyMessages = useMemo(
    () => allMessages.filter((m) => !m.sessionId),
    [allMessages]
  );

  const threadList = useMemo<ChatThreadSummary[]>(() => {
    const bySessionId = new Map<string, AiMessage[]>();
    for (const msg of allMessages) {
      if (!msg.sessionId) continue;
      const list = bySessionId.get(msg.sessionId) || [];
      list.push(msg);
      bySessionId.set(msg.sessionId, list);
    }

    const mapped: ChatThreadSummary[] = sessions.map((sess) => {
      const msgs = bySessionId.get(sess.id) || [];
      const lastMsg = msgs[msgs.length - 1];
      return {
        id: sess.id,
        title: sess.title,
        course: sess.course,
        contextKey: sess.contextKey,
        contextLabel: sess.contextLabel,
        lastMessagePreview: formatChatPreview(
          sess.lastMessagePreview || (lastMsg ? lastMsg.content : ''),
          140
        ),
        messageCount: Math.max(sess.messageCount || 0, msgs.length),
        updatedAtMs: getTimestampMs(sess.updatedAt || sess.createdAt),
      };
    });

    if (legacyMessages.length > 0) {
      const lastLegacy = legacyMessages[legacyMessages.length - 1];
      const firstUserLegacy = legacyMessages.find((m) => m.role === 'user');
      mapped.push({
        id: '__legacy__',
        title: firstUserLegacy
          ? deriveChatTitle(firstUserLegacy.content)
          : 'Previous Study Chat',
        lastMessagePreview: formatChatPreview(lastLegacy.content, 140),
        messageCount: legacyMessages.length,
        updatedAtMs: getTimestampMs(lastLegacy.createdAt),
        isLegacy: true,
      });
    }

    return mapped.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [sessions, allMessages, legacyMessages]);

  // Select most recent saved chat once on first load unless deep-linked with a fresh prompt
  useEffect(() => {
    if (initialSelectionDoneRef.current) return;
    if (!sessionsLoaded) return;
    if (openedWithQueryRef.current) {
      initialSelectionDoneRef.current = true;
      return;
    }
    if (threadList.length > 0) {
      const newest = threadList[0];
      setActiveSessionId(newest.id);
      if (newest.contextKey) {
        setSelectedContextKey(newest.contextKey);
      }
      initialSelectionDoneRef.current = true;
    } else if (allMessages.length === 0) {
      initialSelectionDoneRef.current = true;
    }
  }, [sessionsLoaded, threadList, allMessages.length]);

  const activeThread = useMemo(
    () => threadList.find((t) => t.id === activeSessionId) || null,
    [threadList, activeSessionId]
  );

  const visibleMessages = useMemo(() => {
    if (!activeSessionId) return [];
    if (activeSessionId === '__legacy__') return legacyMessages;
    return allMessages.filter((m) => m.sessionId === activeSessionId);
  }, [activeSessionId, allMessages, legacyMessages]);

  const filteredThreads = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return threadList;
    return threadList.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.lastMessagePreview.toLowerCase().includes(q) ||
        (t.contextLabel || '').toLowerCase().includes(q) ||
        (t.course || '').toLowerCase().includes(q)
    );
  }, [threadList, historyQuery]);

  const groupedThreads = useMemo(() => {
    const buckets: Record<'Today' | 'Last 7 Days' | 'Earlier', ChatThreadSummary[]> = {
      Today: [],
      'Last 7 Days': [],
      Earlier: [],
    };
    for (const t of filteredThreads) {
      buckets[getBucketLabel(t.updatedAtMs)].push(t);
    }
    return buckets;
  }, [filteredThreads]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, sending, activeSessionId]);

  useEffect(() => {
    if (!speaking && !ttsLoading) {
      setSpeakingMessageId(null);
    }
  }, [speaking, ttsLoading]);

  const activeContext = useMemo(() => {
    if (!selectedContextKey) return null;
    if (selectedContextKey.startsWith('lesson:')) {
      const id = selectedContextKey.slice('lesson:'.length);
      const lesson = getLessonById(id);
      if (!lesson) return null;
      return {
        label: `${lesson.code} ${lesson.title}`,
        title: `${lesson.code} ${lesson.title}`,
        course: lesson.course,
        extractedText: buildLessonStudyText(lesson),
      };
    }
    if (selectedContextKey.startsWith('mat:')) {
      const id = selectedContextKey.slice('mat:'.length);
      const mat = materials.find((m) => m.id === id);
      if (!mat) return null;
      return {
        label: mat.title,
        title: mat.title,
        course: mat.course,
        extractedText: mat.extractedText,
      };
    }
    return null;
  }, [selectedContextKey, materials]);

  const questionsAsked = profile?.aiQuestionsAsked ?? 0;

  const handleStartNewChat = () => {
    stop();
    setSpeakingMessageId(null);
    setActiveSessionId(null);
    setError(null);
    setFailedRetry(null);
    setConfirmDeleteId(null);
    setRenamingId(null);
    setMobileHistoryOpen(false);
    setTimeout(() => questionInputRef.current?.focus(), 60);
  };

  const handleSelectThread = (thread: ChatThreadSummary) => {
    stop();
    setSpeakingMessageId(null);
    setActiveSessionId(thread.id);
    setError(null);
    setFailedRetry(null);
    setConfirmDeleteId(null);
    setRenamingId(null);
    if (thread.contextKey) {
      const key = thread.contextKey;
      const validLesson =
        key.startsWith('lesson:') && Boolean(getLessonById(key.slice('lesson:'.length)));
      const validMat =
        key.startsWith('mat:') && materials.some((m) => m.id === key.slice('mat:'.length));
      if (validLesson || validMat) {
        setSelectedContextKey(key);
      }
    } else if (!thread.isLegacy) {
      setSelectedContextKey('');
    }
    setMobileHistoryOpen(false);
  };

  const handleSaveRename = async (sessionId: string) => {
    const clean = renameDraft.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    try {
      await updateAiChatSession(sessionId, { title: clean });
      setRenamingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename chat.');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!user) return;
    setDeletingThreadId(threadId);
    stop();
    try {
      await deleteAiChatSession(user.uid, threadId);
      setConfirmDeleteId(null);
      if (activeSessionId === threadId) {
        const remaining = threadList.filter((t) => t.id !== threadId);
        setActiveSessionId(remaining[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete chat thread.');
    } finally {
      setDeletingThreadId(null);
    }
  };

  const handleClearAllHistory = async () => {
    if (!user) return;
    setClearingAll(true);
    stop();
    try {
      await clearAiMessages(user.uid);
      setActiveSessionId(null);
      setConfirmClearAll(false);
      setMobileHistoryOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear chat history.');
    } finally {
      setClearingAll(false);
    }
  };

  const handleSend = async (
    overrideText?: string,
    forceSimpleMode?: boolean,
    skipSaveUserMessage = false,
    forcedSessionId?: string | null
  ) => {
    const trimmed = (overrideText ?? question).trim();
    if (!trimmed || !user || sending) return;
    if (!isOnline) {
      setError('No Internet Connection. Reconnect to ask the AI Physics Tutor.');
      return;
    }

    setError(null);
    setFailedRetry(null);
    setSending(true);
    if (!overrideText) {
      setQuestion('');
    }

    const useSimple = forceSimpleMode !== undefined ? forceSimpleMode : simpleMode;
    let targetSessionId = forcedSessionId !== undefined ? forcedSessionId : activeSessionId;

    const existingMsgsForThread = targetSessionId
      ? targetSessionId === '__legacy__'
        ? legacyMessages
        : allMessages.filter((m) => m.sessionId === targetSessionId)
      : [];

    const historySource =
      skipSaveUserMessage &&
      existingMsgsForThread.length > 0 &&
      existingMsgsForThread[existingMsgsForThread.length - 1].role === 'user'
        ? existingMsgsForThread.slice(0, -1)
        : existingMsgsForThread;

    const recentHistory = historySource.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      // Auto-create a Firestore chat session on the first message of a fresh chat
      if (!targetSessionId) {
        const newSessionId = await createAiChatSession({
          userId: user.uid,
          title: deriveChatTitle(trimmed, activeContext?.label),
          course: activeContext?.course,
          contextKey: selectedContextKey || undefined,
          contextLabel: activeContext?.label,
          lastMessagePreview: formatChatPreview(trimmed, 140),
          messageCount: 1,
        });
        targetSessionId = newSessionId;
        setActiveSessionId(newSessionId);
        initialSelectionDoneRef.current = true;
      }

      const persistedSessionId =
        targetSessionId && targetSessionId !== '__legacy__' ? targetSessionId : undefined;

      if (!skipSaveUserMessage) {
        await saveAiMessage({
          userId: user.uid,
          sessionId: persistedSessionId,
          role: 'user',
          content: trimmed,
          materialTitle: activeContext?.title,
        });
      }

      const answer = await askPhysicsTutorApi({
        question: trimmed,
        history: recentHistory,
        simpleMode: useSimple,
        materialContext: activeContext
          ? {
              title: activeContext.title,
              course: activeContext.course,
              extractedText: activeContext.extractedText,
            }
          : undefined,
      });

      await saveAiMessage({
        userId: user.uid,
        sessionId: persistedSessionId,
        role: 'assistant',
        content: answer,
        materialTitle: activeContext?.title,
      });

      if (persistedSessionId) {
        const nextTotalMsgs =
          existingMsgsForThread.length + (skipSaveUserMessage ? 1 : 2);
        await updateAiChatSession(persistedSessionId, {
          lastMessagePreview: formatChatPreview(answer, 180),
          messageCount: nextTotalMsgs,
          ...(activeContext?.course ? { course: activeContext.course } : {}),
          ...(selectedContextKey ? { contextKey: selectedContextKey } : {}),
          ...(activeContext?.label ? { contextLabel: activeContext.label } : {}),
        }).catch(() => undefined);
      }

      const nextCount = questionsAsked + 1;
      await awardXp(2, { aiQuestions: 1 });
      if (nextCount >= 3 && !profile?.checklist?.ask_ai_three) {
        await toggleChecklistItem('ask_ai_three', true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get an answer right now.');
      setFailedRetry({
        question: trimmed,
        simpleMode: useSimple,
        sessionId: targetSessionId,
      });
    } finally {
      setSending(false);
    }
  };

  const handleSpeakToggle = (msg: AiMessage) => {
    if (!ttsSupported) return;
    if ((speaking || ttsLoading) && speakingMessageId === msg.id) {
      stop();
      setSpeakingMessageId(null);
    } else {
      setSpeakingMessageId(msg.id);
      speak(msg.content);
    }
  };

  const lastAssistantMsg = [...visibleMessages]
    .reverse()
    .find((m) => m.role === 'assistant');

  const renderHistoryList = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3.5 border-b border-slate-200/70 dark:border-white/10 space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <History className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white whitespace-nowrap">
              Chat History ({threadList.length})
            </h2>
          </div>
          <Button
            size="sm"
            variant="primary"
            className="shrink-0"
            icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={handleStartNewChat}
          >
            New Chat
          </Button>
        </div>

        <div className="relative">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder="Search saved chats..."
            aria-label="Search AI chat history"
            className="w-full h-9 pl-8 pr-8 rounded-full border border-stone-200/90 dark:border-white/15 bg-white/80 dark:bg-white/6 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/35"
          />
          {historyQuery && (
            <button
              type="button"
              onClick={() => setHistoryQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {filteredThreads.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-1.5">
            <MessageSquare
              className="h-6 w-6 text-slate-300 dark:text-slate-600 mx-auto"
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {threadList.length === 0 ? 'No saved chats yet' : 'No matching conversations'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {threadList.length === 0
                ? 'Ask a question on the right and your thread saves here automatically.'
                : 'Try another keyword or clear search.'}
            </p>
          </div>
        ) : (
          (['Today', 'Last 7 Days', 'Earlier'] as const).map((bucket) => {
            const items = groupedThreads[bucket];
            if (items.length === 0) return null;
            return (
              <div key={bucket} className="space-y-1">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {bucket}
                </p>
                {items.map((thread) => {
                  const isActive = activeSessionId === thread.id;
                  const isRenaming = renamingId === thread.id;
                  const isConfirmingDel = confirmDeleteId === thread.id;
                  const isDeleting = deletingThreadId === thread.id;

                  return (
                    <div
                      key={thread.id}
                      className={`group rounded-[16px] border transition-colors ${
                        isActive
                          ? 'bg-[#007AFF]/10 dark:bg-sky-400/15 border-[#007AFF]/30 dark:border-sky-400/30'
                          : 'bg-white/45 dark:bg-white/4 border-transparent hover:bg-white/75 dark:hover:bg-white/8'
                      }`}
                    >
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveRename(thread.id);
                          }}
                          className="p-2 flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            maxLength={120}
                            autoFocus
                            aria-label="Chat title"
                            className="flex-1 min-w-0 h-8 rounded-lg border border-blue-400 bg-white dark:bg-neutral-900 px-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Save chat title"
                            className="h-8 w-8 rounded-lg bg-[#007AFF] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            aria-label="Cancel rename"
                            className="h-8 w-8 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : isConfirmingDel ? (
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 truncate">
                            Delete this chat?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteThread(thread.id)}
                              className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {isDeleting ? 'Deleting...' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/60 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1 p-2.5">
                          <button
                            type="button"
                            onClick={() => handleSelectThread(thread)}
                            className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-xs font-bold truncate ${
                                  isActive
                                    ? 'text-[#007AFF] dark:text-sky-300'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {thread.title}
                              </p>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                {formatThreadTime(thread.updatedAtMs)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {thread.lastMessagePreview || 'Empty conversation'}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate tabular-nums">
                              {thread.contextLabel
                                ? `${thread.contextLabel} · `
                                : thread.course
                                ? `${thread.course} · `
                                : ''}
                              {thread.messageCount} msg{thread.messageCount === 1 ? '' : 's'}
                            </p>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            {!thread.isLegacy && (
                              <button
                                type="button"
                                aria-label={`Rename ${thread.title}`}
                                title="Rename chat"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  setRenamingId(thread.id);
                                  setRenameDraft(thread.title);
                                }}
                                className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete ${thread.title}`}
                              title="Delete chat"
                              onClick={() => {
                                setRenamingId(null);
                                setConfirmDeleteId(thread.id);
                              }}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      {threadList.length > 0 && (
        <div className="p-2.5 border-t border-slate-200/70 dark:border-white/10 shrink-0">
          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="w-full min-h-[36px] rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/60 dark:hover:bg-rose-950/30 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All History</span>
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                Delete all chats?
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="danger"
                  loading={clearingAll}
                  onClick={handleClearAllHistory}
                >
                  Confirm
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={clearingAll}
                  onClick={() => setConfirmClearAll(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Physics Tutor"
        subtitle="Lesson-aware Physics 1–3 explanations with saved conversation history"
        action={
          <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-neutral-300 tabular-nums">
            Questions asked: {questionsAsked}
          </div>
        }
      />

      {(error || speechError) && (
        <AlertBanner
          tone={/traffic|limit|moment|busy/i.test(error || speechError || '') ? 'warning' : 'error'}
          title={
            speechError && !error
              ? 'Voice Playback Issue'
              : /traffic|limit|moment|busy/i.test(error || '')
              ? 'AI Tutor Temporarily Busy'
              : 'Assistant Error'
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span>{error || speechError}</span>
            {error && failedRetry && isOnline && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={sending}
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() =>
                  void handleSend(
                    failedRetry.question,
                    failedRetry.simpleMode,
                    true,
                    failedRetry.sessionId
                  )
                }
              >
                Try Again
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      {/* 2-Column Workspace: Desktop Persistent Chat History + Active Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card
          padding="none"
          className="hidden lg:flex lg:col-span-5 xl:col-span-4 flex-col h-[640px] overflow-hidden"
        >
          {renderHistoryList()}
        </Card>

        <Card padding="none" className="lg:col-span-7 xl:col-span-8 overflow-hidden flex flex-col">
          {/* Streamlined Workspace Header + Compact Settings Drawer */}
          <div className="px-3.5 sm:px-4 py-3 border-b border-slate-200/70 dark:border-white/10 space-y-3 bg-white/45 dark:bg-white/4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(true)}
                  className="lg:hidden min-h-[38px] px-3 rounded-full liquid-glass text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <History className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />
                  <span>History ({threadList.length})</span>
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                    {activeThread ? activeThread.title : 'New Physics Chat'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {activeContext
                      ? `${activeContext.label} (${activeContext.course})`
                      : 'General Grade 12 Physics 1–3'}
                    {simpleMode ? " · Explain like I'm 12 ON" : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  className="min-h-[36px] px-3 rounded-full liquid-btn-outline text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSimpleMode((v) => !v)}
                  aria-pressed={simpleMode}
                  title="Toggle everyday Filipino analogies"
                  className={`min-h-[36px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    simpleMode
                      ? 'bg-[#007AFF] text-white border-[#007AFF]'
                      : 'bg-white/75 dark:bg-white/8 text-slate-700 dark:text-slate-200 border-stone-200/80 dark:border-white/15'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">ELI12</span>
                </button>

                <button
                  type="button"
                  onClick={() => setControlsExpanded((v) => !v)}
                  aria-expanded={controlsExpanded}
                  aria-label="Lesson context and voice settings"
                  title="Lesson context & voice settings"
                  className={`h-9 w-9 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    controlsExpanded || Boolean(activeContext)
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-[#007AFF] dark:text-sky-300'
                      : 'bg-white/75 dark:bg-white/8 border-stone-200/80 dark:border-white/15 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {controlsExpanded && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <Select
                    label="Lesson or Material Context"
                    value={selectedContextKey}
                    onChange={(e) => setSelectedContextKey(e.target.value)}
                  >
                    <option value="">General Grade 12 Physics 1–3 (All topics)</option>
                    {materials.length > 0 && (
                      <optgroup label="Your Uploaded Study Materials">
                        {materials.map((mat) => (
                          <option key={mat.id} value={`mat:${mat.id}`}>
                            [{mat.course}] {mat.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Built-in Curriculum Lessons (Physics 1–3)">
                      {ALL_LESSONS.map((l) => (
                        <option key={l.id} value={`lesson:${l.id}`}>
                          [{l.course}] {l.code} {l.title}
                        </option>
                      ))}
                    </optgroup>
                  </Select>
                </div>

                {ttsSupported && (
                  <div className="flex flex-col justify-end">
                    <Select
                      id="ai-tutor-voice-select"
                      label="Tutor Reading Voice"
                      value={voice}
                      onChange={(e) => setVoice(e.target.value as NaturalVoiceName)}
                    >
                      {NATURAL_VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>
            )}

            {activeContext && !controlsExpanded && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 px-3 py-1.5 text-xs text-blue-900 dark:text-blue-200">
                <div className="flex items-center gap-1.5 min-w-0">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span className="truncate">
                    Grounded in <strong>{activeContext.label}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedContextKey('')}
                  className="text-[11px] font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* Messages Viewport */}
          <div className="h-[52dvh] sm:h-[440px] overflow-y-auto p-3.5 sm:p-5 space-y-4">
            {visibleMessages.length === 0 ? (
              <div className="py-4 space-y-5">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-950 flex items-center justify-center shrink-0">
                    <Bot className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
                      Ask a Physics 1, 2, or 3 question
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-neutral-400">
                      Each conversation saves automatically in Chat History so you can revisit any derivation or lesson later.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.text}
                      type="button"
                      disabled={sending || !isOnline}
                      onClick={() => void handleSend(item.text)}
                      className="min-w-0 text-left rounded-[18px] border border-white/75 dark:border-white/12 bg-white/60 dark:bg-white/6 backdrop-blur-md hover:border-[#007AFF]/50 dark:hover:border-[#4DA3FF]/50 hover:bg-white/80 dark:hover:bg-white/10 p-3.5 transition-all cursor-pointer disabled:opacity-50 min-h-[44px]"
                    >
                      <p className="text-xs font-semibold text-[#007AFF] dark:text-[#4DA3FF] mb-1 flex items-center gap-1.5">
                        <Atom className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.course}
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {item.text}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isReadingThis = speaking && speakingMessageId === msg.id;
                const isLoadingThis = ttsLoading && speakingMessageId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`min-w-0 max-w-[92%] sm:max-w-[84%] rounded-[22px] px-3.5 sm:px-4 py-3 sm:py-3.5 space-y-2 ${
                        isUser
                          ? 'liquid-btn-primary text-white rounded-br-[6px]'
                          : 'bg-white/75 dark:bg-white/10 text-slate-900 dark:text-slate-100 border border-white/80 dark:border-white/12 backdrop-blur-md rounded-bl-[6px]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                        <span
                          className={`text-xs font-semibold ${
                            isUser ? 'text-blue-100' : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {isUser ? profile?.nickname || 'You' : 'IsipAgham Tutor'}
                        </span>
                        {msg.materialTitle && (
                          <span
                            className={`text-xs truncate max-w-full ${
                              isUser ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            Ref: {msg.materialTitle}
                          </span>
                        )}
                      </div>

                      <MathText
                        text={msg.content}
                        className={
                          isUser
                            ? 'text-base leading-relaxed text-white'
                            : 'font-lesson text-base leading-relaxed text-slate-900 dark:text-slate-100'
                        }
                      />

                      {!isUser && (
                        <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 dark:border-white/10">
                          <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Verify with your teacher
                          </span>
                          {ttsSupported && (
                            <button
                              type="button"
                              onClick={() => handleSpeakToggle(msg)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] dark:text-[#4DA3FF] hover:underline min-h-[36px] px-2 cursor-pointer"
                            >
                              {isLoadingThis ? (
                                <>
                                  <Volume2 className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                                  Preparing...
                                </>
                              ) : isReadingThis ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Listen Key Points
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-[22px] rounded-bl-[6px] px-4 py-3 bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/12 backdrop-blur-md text-sm text-slate-600 dark:text-slate-200 flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[#007AFF] dark:text-[#4DA3FF] animate-pulse" aria-hidden="true" />
                  <span>Working out the Physics explanation and SI units...</span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {lastAssistantMsg && !sending && isOnline && (
            <div className="px-4 py-2 border-t border-slate-200/60 dark:border-white/10 bg-white/45 dark:bg-white/4 backdrop-blur-md flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Still tricky? Ask for a simpler breakdown.
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleSend(
                    'Explain that last answer like I am 12 years old using simple everyday examples.',
                    true
                  )
                }
                className="text-xs font-semibold text-[#007AFF] dark:text-[#4DA3FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                Explain like I&apos;m 12
              </button>
            </div>
          )}

          <div className="border-t border-slate-200/60 dark:border-white/10 bg-white/55 dark:bg-white/5 backdrop-blur-xl p-3 sm:p-4 space-y-2">
            <EquationKeyboard
              targetRef={questionInputRef}
              value={question}
              onChange={setQuestion}
              open={eqPadOpen}
              onToggleOpen={() => setEqPadOpen((o) => !o)}
              fieldLabel="AI Tutor Question"
              compact
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                ref={questionInputRef}
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={2000}
                placeholder={
                  isOnline
                    ? 'Ask a Physics 1–3 question...'
                    : 'Offline — reconnect to send a question'
                }
                disabled={sending || !isOnline}
                aria-label="Physics question"
                className="flex-1 min-w-0 w-full min-h-[46px] rounded-full bg-white/85 dark:bg-white/8 border border-white/85 dark:border-white/15 px-4 py-2.5 text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={sending}
                disabled={!question.trim() || !isOnline}
                className="w-full sm:w-auto"
                icon={<Send className="h-4 w-4" aria-hidden="true" />}
              >
                Ask Tutor (+2 XP)
              </Button>
            </form>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
              Verify solutions with your Physics teacher and avoid sharing personal info (school ID, phone, or address).
            </p>
          </div>
        </Card>
      </div>

      {/* Mobile & Tablet Slide-Over Chat History Drawer */}
      {mobileHistoryOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div
            className="w-[86%] max-w-sm h-full bg-white/95 dark:bg-neutral-900/95 backdrop-blur-xl shadow-2xl border-r border-white/70 dark:border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-2.5 flex items-center justify-end border-b border-slate-200/70 dark:border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="Close chat history"
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderHistoryList()}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiTutorPage;
