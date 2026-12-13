import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  CheckSquare,
  Clock,
  FileUp,
  FlaskConical,
  HelpCircle,
  Layers,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  isStrugglingCard,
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
import { PageHeader } from '../components/ui/PageHeader';
import { FlashcardsTab } from '../components/study/FlashcardsTab';
import { InteractiveLabTab } from '../components/study/InteractiveLabTab';
import { MaterialsTab } from '../components/study/MaterialsTab';
import { ProgressTab } from '../components/study/ProgressTab';
import { QuizTab } from '../components/study/QuizTab';
import { Sm2ScheduleSummary } from '../components/study/Sm2ScheduleSummary';
import { TimerTab } from '../components/study/TimerTab';

type TopStudioTab = 'flashcards' | 'schedule' | 'materials' | 'practice';
type PracticeSubTab = 'quiz' | 'interactive' | 'timer' | 'progress';
type UrlStudyTab =
  | 'flashcards'
  | 'schedule'
  | 'materials'
  | 'quiz'
  | 'interactive'
  | 'timer'
  | 'progress';

const PRACTICE_SUBTABS: PracticeSubTab[] = [
  'quiz',
  'interactive',
  'timer',
  'progress',
];

function isPracticeSubTab(val: string | null): val is PracticeSubTab {
  return Boolean(val && PRACTICE_SUBTABS.includes(val as PracticeSubTab));
}

export const StudyPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const paramTab = searchParams.get('tab');
  const paramSetId = searchParams.get('setId');

  const [selectedSetId, setSelectedSetId] = useState<string | null>(paramSetId);

  const resolvedTopTab: TopStudioTab = useMemo(() => {
    if (paramTab === 'schedule') return 'schedule';
    if (paramTab === 'materials') return 'materials';
    if (isPracticeSubTab(paramTab)) return 'practice';
    return 'flashcards';
  }, [paramTab]);

  const resolvedPracticeSubTab: PracticeSubTab = useMemo(() => {
    if (isPracticeSubTab(paramTab)) return paramTab;
    return 'quiz';
  }, [paramTab]);

  const [topTab, setTopTab] = useState<TopStudioTab>(resolvedTopTab);
  const [practiceSubTab, setPracticeSubTab] = useState<PracticeSubTab>(
    resolvedPracticeSubTab
  );

  useEffect(() => {
    setTopTab(resolvedTopTab);
    if (isPracticeSubTab(paramTab)) {
      setPracticeSubTab(paramTab);
    }
    if (paramSetId) {
      setSelectedSetId(paramSetId);
    }
  }, [resolvedTopTab, paramTab, paramSetId]);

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

  // Keep selectedSetId pointing to a valid deck if one wasn't selected yet
  useEffect(() => {
    if (studySets.length === 0) {
      setSelectedSetId(null);
      return;
    }
    if (!selectedSetId || !studySets.some((s) => s.id === selectedSetId)) {
      setSelectedSetId(studySets[0].id);
    }
  }, [studySets, selectedSetId]);

  const dueCount = useMemo(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const cutoff = endOfToday.getTime();
    let count = 0;
    for (const set of studySets) {
      for (const card of set.flashcards) {
        if (card.nextReviewAt <= cutoff || isStrugglingCard(card)) {
          count += 1;
        }
      }
    }
    return count;
  }, [studySets]);

  const navigateStudy = (
    targetTab: UrlStudyTab,
    extraParams?: Record<string, string>
  ) => {
    if (isPracticeSubTab(targetTab)) {
      setTopTab('practice');
      setPracticeSubTab(targetTab);
    } else {
      setTopTab(targetTab);
    }
    const next: Record<string, string> = { tab: targetTab };
    const effectiveSetId = extraParams?.setId ?? selectedSetId;
    if (
      effectiveSetId &&
      (targetTab === 'flashcards' || targetTab === 'quiz')
    ) {
      next.setId = effectiveSetId;
    }
    setSearchParams({ ...next, ...(extraParams || {}) });
  };

  const handleSelectTopTab = (nextTop: TopStudioTab) => {
    if (nextTop === 'practice') {
      navigateStudy(practiceSubTab);
    } else {
      navigateStudy(nextTop);
    }
  };

  const activeUrlKey: UrlStudyTab =
    topTab === 'practice' ? practiceSubTab : topTab;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Study Studio"
        subtitle="Active recall flashcards, Saved Study Sets, Spaced-Repetition Schedule, Pomodoro Timer, Progress Dashboard & Leaderboard"
        action={
          <Link to="/checklist">
            <Button
              variant="outline"
              size="sm"
              icon={<CheckSquare className="h-4 w-4" aria-hidden="true" />}
            >
              Study Week
            </Button>
          </Link>
        }
      />

      {/* Clean 4-Hub Liquid Glass Switcher */}
      <div
        role="tablist"
        aria-label="Study Studio workspaces"
        className="grid grid-cols-2 md:grid-cols-4 xl:inline-flex xl:flex-nowrap items-center gap-1.5 p-1.5 rounded-[22px] xl:rounded-full liquid-glass w-full xl:w-fit"
      >
        <button
          type="button"
          role="tab"
          data-sound="tab"
          aria-selected={topTab === 'flashcards'}
          onClick={() => handleSelectTopTab('flashcards')}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] rounded-[16px] xl:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 text-center leading-tight transition-colors cursor-pointer ${
            topTab === 'flashcards'
              ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="xl:whitespace-nowrap">Flashcards &amp; Sets ({studySets.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          data-sound="tab"
          aria-selected={topTab === 'schedule'}
          onClick={() => handleSelectTopTab('schedule')}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] rounded-[16px] xl:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 text-center leading-tight transition-colors cursor-pointer tabular-nums ${
            topTab === 'schedule'
              ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="xl:whitespace-nowrap">
            Spaced-Repetition{dueCount > 0 ? ` (${dueCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-sound="tab"
          aria-selected={topTab === 'materials'}
          onClick={() => handleSelectTopTab('materials')}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] rounded-[16px] xl:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 text-center leading-tight transition-colors cursor-pointer tabular-nums ${
            topTab === 'materials'
              ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="xl:whitespace-nowrap">Upload &amp; Notes ({materials.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          data-sound="tab"
          aria-selected={topTab === 'practice'}
          onClick={() => handleSelectTopTab('practice')}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] rounded-[16px] xl:rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 text-center leading-tight transition-colors cursor-pointer ${
            topTab === 'practice'
              ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="xl:whitespace-nowrap">Practice &amp; Progress</span>
        </button>
      </div>

      {/* Grouped Secondary Bar for Practice & Rank */}
      {topTab === 'practice' && (
        <div
          role="tablist"
          aria-label="Practice and progress tools"
          className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
        >
          {(
            [
              { key: 'quiz', label: 'Quizzes', Icon: HelpCircle },
              { key: 'interactive', label: 'Interactive Labs', Icon: FlaskConical },
              { key: 'timer', label: 'Pomodoro Timer', Icon: Clock },
              { key: 'progress', label: 'Progress Dashboard & Leaderboard', Icon: Trophy },
            ] as const
          ).map(({ key, label, Icon }) => {
            const active = practiceSubTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                data-sound="tab"
                aria-selected={active}
                onClick={() => navigateStudy(key)}
                className={`px-3 sm:px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center sm:justify-start gap-1.5 text-center leading-tight transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'apple-surface text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Studio Body */}
      <div key={`${activeUrlKey}-${selectedSetId || 'none'}`} className="animate-enter">
        {topTab === 'flashcards' && (
          <FlashcardsTab
            studySets={studySets}
            materials={materials}
            selectedSetId={selectedSetId}
            onSelectSet={(id) => setSelectedSetId(id)}
            onGoToMaterials={() => navigateStudy('materials')}
            onStartQuiz={(setId) => {
              setSelectedSetId(setId);
              navigateStudy('quiz', { setId });
            }}
          />
        )}

        {topTab === 'schedule' && (
          <Sm2ScheduleSummary
            studySets={studySets}
            activeSetId={selectedSetId}
            onStartDueQueue={(targetSetId) => {
              if (targetSetId) {
                setSelectedSetId(targetSetId);
                navigateStudy('flashcards', {
                  setId: targetSetId,
                  view: 'flashcards',
                });
              } else {
                navigateStudy('flashcards', { view: 'flashcards' });
              }
            }}
            onOpenCard={(targetSetId, cardId) => {
              setSelectedSetId(targetSetId);
              navigateStudy('flashcards', {
                setId: targetSetId,
                cardId,
                view: 'flashcards',
              });
            }}
            onGoToMaterials={() => navigateStudy('materials')}
          />
        )}

        {topTab === 'materials' && (
          <MaterialsTab
            materials={materials}
            studySets={studySets}
            onGeneratedSet={(setId, targetTab) => {
              setSelectedSetId(setId);
              if (targetTab === 'quiz') {
                navigateStudy('quiz', { setId });
              } else if (targetTab === 'reviewer') {
                navigateStudy('flashcards', { setId, view: 'reviewer' });
              } else {
                navigateStudy('flashcards', { setId, view: 'flashcards' });
              }
            }}
          />
        )}

        {topTab === 'practice' && practiceSubTab === 'quiz' && (
          <QuizTab
            studySets={studySets}
            materials={materials}
            selectedSetId={selectedSetId}
            onSelectSet={(id) => setSelectedSetId(id)}
            onGoToMaterials={() => navigateStudy('materials')}
          />
        )}

        {topTab === 'practice' && practiceSubTab === 'interactive' && (
          <InteractiveLabTab />
        )}

        {topTab === 'practice' && practiceSubTab === 'timer' && (
          <TimerTab sessions={sessions} />
        )}

        {topTab === 'practice' && practiceSubTab === 'progress' && (
          <ProgressTab
            attempts={attempts}
            sessions={sessions}
            leaderboard={leaderboard}
            studySets={studySets}
            onSwitchTab={(tab) => navigateStudy(tab)}
          />
        )}
      </div>
    </div>
  );
};

export default StudyPage;
