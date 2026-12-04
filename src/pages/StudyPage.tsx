import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Clock,
  FlaskConical,
  HelpCircle,
  Layers,
  Plus,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  subscribeLeaderboard,
  subscribeMaterials,
  subscribeQuizAttempts,
  subscribeStudySessions,
  subscribeStudySets,
} from '../lib/studyService';
import type {
  LeaderboardEntry,
  QuizAttempt,
  StudyMaterial,
  StudySession,
  StudySet,
} from '../types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { UserAvatar } from '../components/ui/UserAvatar';
import { MaterialsTab } from '../components/study/MaterialsTab';
import { FlashcardsTab } from '../components/study/FlashcardsTab';
import { QuizTab } from '../components/study/QuizTab';
import { TimerTab } from '../components/study/TimerTab';
import { ProgressTab } from '../components/study/ProgressTab';
import { InteractiveLabTab } from '../components/study/InteractiveLabTab';
import { COURSE_DOT_BG, DeckCard } from '../components/study/DeckCard';
import { SteppedPath, type PathNodeItem } from '../components/study/SteppedPath';

type StudyTabKey =
  | 'decks'
  | 'path'
  | 'materials'
  | 'flashcards'
  | 'quiz'
  | 'interactive'
  | 'timer'
  | 'progress';

const DIRECT_TABS: StudyTabKey[] = [
  'materials',
  'flashcards',
  'quiz',
  'interactive',
  'timer',
  'progress',
];

export const StudyPage: React.FC = () => {
  const { user, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(
    searchParams.get('setId')
  );
  const [showAllDecks, setShowAllDecks] = useState(false);

  const paramTab = searchParams.get('tab') as StudyTabKey | null;
  const paramSetId = searchParams.get('setId');

  const resolvedTab: StudyTabKey = useMemo(() => {
    if (paramTab && DIRECT_TABS.includes(paramTab)) return paramTab;
    if (paramSetId) return 'path';
    return 'decks';
  }, [paramTab, paramSetId]);

  const [activeTab, setActiveTab] = useState<StudyTabKey>(resolvedTab);

  useEffect(() => {
    setActiveTab(resolvedTab);
    if (paramSetId) {
      setSelectedSetId(paramSetId);
    } else if (!paramTab) {
      setSelectedSetId(null);
    }
  }, [resolvedTab, paramSetId, paramTab]);

  useEffect(() => {
    if (!user) return;
    const unsubMats = subscribeMaterials(user.uid, setMaterials);
    const unsubSets = subscribeStudySets(user.uid, (sets) => {
      setStudySets(sets);
    });
    const unsubAttempts = subscribeQuizAttempts(user.uid, setAttempts);
    const unsubSessions = subscribeStudySessions(user.uid, setSessions);

    return () => {
      unsubMats();
      unsubSets();
      unsubAttempts();
      unsubSessions();
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLeaderboard([]);
      return;
    }
    return subscribeLeaderboard(setLeaderboard);
  }, [user]);

  const activeDeck = useMemo(() => {
    if (!selectedSetId) return studySets[0] || null;
    return studySets.find((s) => s.id === selectedSetId) || null;
  }, [selectedSetId, studySets]);

  const openDeckPath = (setId: string) => {
    setSelectedSetId(setId);
    setActiveTab('path');
    setSearchParams({ setId });
  };

  const switchTab = (
    tab: 'materials' | 'flashcards' | 'quiz' | 'interactive' | 'timer' | 'progress' | 'path',
    extraParams?: Record<string, string>
  ) => {
    setActiveTab(tab);
    const next: Record<string, string> = {};
    if (tab !== 'path') next.tab = tab;
    if (selectedSetId && (tab === 'path' || tab === 'flashcards' || tab === 'quiz')) {
      next.setId = selectedSetId;
    }
    setSearchParams({ ...next, ...(extraParams || {}) });
  };

  const backToMyDecks = () => {
    setSelectedSetId(null);
    setActiveTab('decks');
    setSearchParams({});
  };

  // Build stepped learning path nodes inside the selected deck (mirrors reference Screenshot 2)
  const deckPathNodes = useMemo<PathNodeItem[]>(() => {
    if (!activeDeck) return [];
    const cards = activeDeck.flashcards || [];
    const nodes: PathNodeItem[] = [];

    nodes.push({
      id: `${activeDeck.id}-reviewer`,
      title: 'Full Detailed Reviewer & Key Concepts',
      subtitle: `${activeDeck.course} · Core summary notes & formulas`,
      status: cards.some((c) => (c.repetitions || 0) > 0) ? 'completed' : 'current',
      onClick: () => switchTab('flashcards', { setId: activeDeck.id, view: 'reviewer' }),
    });

    const chunkSize = 6;
    let foundFirstIncomplete = false;
    for (let i = 0; i < cards.length; i += chunkSize) {
      const slice = cards.slice(i, i + chunkSize);
      const reviewedCount = slice.filter((c) => (c.repetitions || 0) >= 1).length;
      const done = reviewedCount === slice.length && slice.length > 0;
      const isCurrent = !done && !foundFirstIncomplete && nodes[0].status === 'completed';
      if (!done && !foundFirstIncomplete) foundFirstIncomplete = true;

      const firstCardTitle = slice[0]?.front
        ? slice[0].front.replace(/\$+/g, '').slice(0, 44)
        : `Flashcard Set ${Math.floor(i / chunkSize) + 1}`;

      nodes.push({
        id: `${activeDeck.id}-batch-${i}`,
        code: `${i + 1}–${i + slice.length}`,
        title:
          cards.length <= chunkSize
            ? 'Active Recall Flashcards'
            : `Part ${Math.floor(i / chunkSize) + 1}: ${firstCardTitle}`,
        subtitle: `${slice.length} card${slice.length === 1 ? '' : 's'} · ${reviewedCount} reviewed`,
        status: done ? 'completed' : isCurrent ? 'current' : 'upcoming',
        onClick: () => switchTab('flashcards', { setId: activeDeck.id }),
      });
    }

    const deckAttempts = attempts.filter((a) => a.studySetId === activeDeck.id);
    const bestPct = deckAttempts.reduce((max, a) => {
      const pct =
        typeof a.percentage === 'number'
          ? Math.round(a.percentage)
          : a.totalQuestions > 0
          ? Math.round((a.score / a.totalQuestions) * 100)
          : 0;
      return Math.max(max, pct);
    }, 0);

    nodes.push({
      id: `${activeDeck.id}-quiz`,
      title: 'Mastery Check Quiz',
      subtitle:
        deckAttempts.length > 0
          ? `Best score ${bestPct}% · Mixed recall & problem solving`
          : 'Test your understanding with mixed questions',
      status: bestPct >= 75 ? 'completed' : foundFirstIncomplete ? 'upcoming' : 'current',
      onClick: () => switchTab('quiz', { setId: activeDeck.id }),
    });

    return nodes;
  }, [activeDeck, attempts]);

  const visibleDecks = showAllDecks ? studySets : studySets.slice(0, 9);
  const displayName = profile?.nickname || profile?.username || 'you';

  // MODE 1: "My Decks" Clean Visual Grid (Screenshot 1 structure)
  if (activeTab === 'decks') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            My decks
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => switchTab('materials')}
            >
              Add deck
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Layers className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                if (studySets[0]) {
                  switchTab('flashcards', { setId: studySets[0].id });
                } else {
                  switchTab('materials');
                }
              }}
            >
              Study
            </Button>
          </div>
        </div>

        {studySets.length === 0 ? (
          <Card className="p-6 sm:p-8 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#007AFF] dark:text-sky-300 mx-auto flex items-center justify-center">
              <Layers className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Create your first Physics deck
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Upload a PDF, PowerPoint, photo, or paste notes—or generate flashcards from any of our 66 DepEd lessons.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => switchTab('materials')}
              >
                Upload &amp; Create Deck
              </Button>
              <Link to="/lessons">
                <Button variant="outline" icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}>
                  Browse Lessons
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
              {visibleDecks.map((set) => {
                const total = set.flashcards.length || 1;
                const now = Date.now();
                const reviewed = set.flashcards.filter(
                  (c) => (c.repetitions || 0) >= 1 || (c.nextReviewAt || 0) > now
                ).length;
                const pct = Math.round((reviewed / total) * 100);

                return (
                  <DeckCard
                    key={set.id}
                    title={set.title}
                    subtitle={`${set.flashcards.length} cards · ${set.course}`}
                    course={set.course}
                    progressPct={pct}
                    completed={pct >= 100 && set.flashcards.length > 0}
                    onClick={() => openDeckPath(set.id)}
                  />
                );
              })}
            </div>

            {studySets.length > 9 && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllDecks((v) => !v)}
                  icon={
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${showAllDecks ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  }
                >
                  {showAllDecks ? 'Show fewer' : `See more (${studySets.length - 9})`}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Calm Practice Modes Row */}
        <section className="pt-2 space-y-3">
          <h2 className="font-display text-sm font-bold text-slate-600 dark:text-slate-300">
            Practice Studios &amp; Tools
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => switchTab('interactive')}
              className="apple-surface rounded-[20px] p-4 text-left hover:-translate-y-0.5 transition-all flex items-center gap-3 cursor-pointer"
            >
              <span className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <FlaskConical className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                  Interactive Labs
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Virtual experiments &amp; match
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => switchTab('timer')}
              className="apple-surface rounded-[20px] p-4 text-left hover:-translate-y-0.5 transition-all flex items-center gap-3 cursor-pointer"
            >
              <span className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                  Focus Timer
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {sessions.length} session{sessions.length === 1 ? '' : 's'} logged
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => switchTab('progress')}
              className="apple-surface rounded-[20px] p-4 text-left hover:-translate-y-0.5 transition-all flex items-center gap-3 cursor-pointer"
            >
              <span className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                  Progress &amp; Rank
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Quizzes &amp; global board
                </p>
              </div>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // MODE 2: Inside a Selected Deck OR Direct Tab Studio (Screenshot 2 structure)
  const isDeckContext =
    Boolean(paramSetId || activeTab === 'path') &&
    Boolean(activeDeck) &&
    (activeTab === 'path' || activeTab === 'flashcards' || activeTab === 'quiz');

  return (
    <div className="space-y-5">
      {/* Top Deck / Studio Header Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={backToMyDecks}
              aria-label="Back to My Decks"
              className="h-9 w-9 rounded-full liquid-glass inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:-translate-x-0.5 transition-all shrink-0 cursor-pointer"
            >
              <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            {isDeckContext && activeDeck ? (
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-4 w-4 rounded-[5px] shrink-0 ${
                      COURSE_DOT_BG[activeDeck.course] || 'bg-[#007AFF]'
                    }`}
                    aria-hidden="true"
                  />
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white truncate">
                    {activeDeck.title}
                  </h1>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <UserAvatar
                    name={displayName}
                    avatarUrl={profile?.avatarUrl}
                    size="xs"
                    className="!h-4.5 !w-4.5"
                  />
                  <span>
                    by {displayName} · {activeDeck.course} · {activeDeck.flashcards.length} cards
                  </span>
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white truncate">
                  {activeTab === 'materials'
                    ? 'Add Material & Create Deck'
                    : activeTab === 'flashcards'
                    ? 'Flashcards & Reviewer'
                    : activeTab === 'quiz'
                    ? 'Physics Quizzes'
                    : activeTab === 'interactive'
                    ? 'Interactive Labs'
                    : activeTab === 'timer'
                    ? 'Focus Timer'
                    : 'Progress & Leaderboard'}
                </h1>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => switchTab('materials')}
            >
              Add
            </Button>
            {isDeckContext && activeDeck && (
              <Button
                variant="primary"
                size="sm"
                icon={<Layers className="h-4 w-4" aria-hidden="true" />}
                onClick={() => switchTab('flashcards', { setId: activeDeck.id })}
              >
                Study deck
              </Button>
            )}
          </div>
        </div>

        {/* Clean Underline Tabs inside a Deck (Screenshot 2: Path | Cards | Quiz | Materials | Leaderboard) */}
        <div className="flex items-center gap-5 border-b border-slate-200/80 dark:border-white/10 overflow-x-auto no-scrollbar">
          {(isDeckContext && activeDeck
            ? ([
                { key: 'path', label: 'Path' },
                { key: 'flashcards', label: 'Cards & Reviewer' },
                { key: 'quiz', label: 'Quiz' },
                { key: 'materials', label: 'Materials' },
                { key: 'progress', label: 'Leaderboard' },
              ] as const)
            : ([
                { key: 'flashcards', label: `Flashcards (${studySets.length})` },
                { key: 'materials', label: `Materials (${materials.length})` },
                { key: 'quiz', label: 'Quizzes' },
                { key: 'interactive', label: 'Interactive Labs' },
                { key: 'timer', label: 'Focus Timer' },
                { key: 'progress', label: 'Leaderboard' },
              ] as const)
          ).map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-sound="tab"
                onClick={() => switchTab(item.key)}
                className={`pb-2.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#007AFF] text-slate-950 dark:text-white dark:border-sky-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Studio Body */}
      <div key={`${activeTab}-${selectedSetId || 'none'}`} className="animate-enter">
        {activeTab === 'path' && (
          <Card className="p-4 sm:p-6">
            <SteppedPath
              nodes={deckPathNodes}
              emptyMessage="Add flashcards or materials to unlock this deck's study path."
            />
          </Card>
        )}

        {activeTab === 'materials' && (
          <MaterialsTab
            materials={materials}
            onGeneratedSet={(setId, targetTab) => {
              setSelectedSetId(setId);
              if (targetTab === 'quiz') {
                switchTab('quiz', { setId });
              } else if (targetTab === 'reviewer') {
                switchTab('flashcards', { setId, view: 'reviewer' });
              } else {
                openDeckPath(setId);
              }
            }}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsTab
            studySets={studySets}
            materials={materials}
            selectedSetId={selectedSetId}
            onSelectSet={setSelectedSetId}
            onGoToMaterials={() => switchTab('materials')}
            onStartQuiz={(setId) => {
              setSelectedSetId(setId);
              switchTab('quiz', { setId });
            }}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizTab
            studySets={studySets}
            materials={materials}
            selectedSetId={selectedSetId}
            onSelectSet={setSelectedSetId}
            onGoToMaterials={() => switchTab('materials')}
          />
        )}

        {activeTab === 'interactive' && <InteractiveLabTab />}

        {activeTab === 'timer' && <TimerTab sessions={sessions} />}

        {activeTab === 'progress' && (
          <ProgressTab
            attempts={attempts}
            sessions={sessions}
            leaderboard={leaderboard}
            studySets={studySets}
            onSwitchTab={(tab) => switchTab(tab)}
          />
        )}
      </div>
    </div>
  );
};

export default StudyPage;
