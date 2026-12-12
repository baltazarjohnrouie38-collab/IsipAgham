import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Gamepad2,
  RotateCcw,
  Sigma,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ALL_LESSONS } from '../../data/lessons';
import type { BuiltInLesson, PhysicsCourse } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { playUiSound } from '../../lib/sound';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CourseDropdown, type CourseDropdownOption } from '../ui/CourseDropdown';
import { MathInline } from '../ui/MathText';

type GameMode = 'formula_detective' | 'term_blitz';

function pickRandomItems<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

const COURSE_OPTIONS: CourseDropdownOption<'all' | PhysicsCourse>[] = [
  {
    value: 'all',
    label: 'All Courses',
    count: ALL_LESSONS.length,
    subtitle: 'Physics 1, 2, and 3 3D challenges',
  },
  {
    value: 'Physics 1',
    label: 'Physics 1',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 1').length,
    subtitle: 'Kinematics, Dynamics & SHM',
  },
  {
    value: 'Physics 2',
    label: 'Physics 2',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 2').length,
    subtitle: 'Gravity, Fluids & Thermodynamics',
  },
  {
    value: 'Physics 3',
    label: 'Physics 3',
    count: ALL_LESSONS.filter((l) => l.course === 'Physics 3').length,
    subtitle: 'Electricity & Electromagnetism',
  },
];

interface FormulaChallengeRound {
  target: BuiltInLesson;
  choices: BuiltInLesson[];
}

function buildDetectiveRounds(pool: BuiltInLesson[], roundsCount = 6): FormulaChallengeRound[] {
  const targets = pickRandomItems(pool, roundsCount);
  return targets.map((target) => {
    const distractors = pickRandomItems(
      pool.filter((l) => l.id !== target.id && l.keyFormula !== target.keyFormula),
      3
    );
    const choices = pickRandomItems([target, ...distractors], 4);
    return { target, choices };
  });
}

interface TermBlitzPair {
  id: string;
  term: string;
  definition: string;
  course: PhysicsCourse;
}

function buildTermBlitzBoard(pool: BuiltInLesson[]): {
  pairs: TermBlitzPair[];
  shuffledDefs: TermBlitzPair[];
} {
  const allTerms: TermBlitzPair[] = [];
  pool.forEach((lesson) => {
    (lesson.keyTerms || []).forEach((kt, idx) => {
      allTerms.push({
        id: `${lesson.id}-${idx}`,
        term: kt.term,
        definition: kt.definition,
        course: lesson.course,
      });
    });
  });
  const chosen = pickRandomItems(allTerms, 4);
  return {
    pairs: chosen,
    shuffledDefs: pickRandomItems(chosen, chosen.length),
  };
}

export const InteractiveLabTab: React.FC = () => {
  const { user, awardXp } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState<'all' | PhysicsCourse>('all');
  const [mode, setMode] = useState<GameMode>('formula_detective');
  const [seed, setSeed] = useState(0);

  const coursePool = useMemo(
    () =>
      selectedCourse === 'all'
        ? ALL_LESSONS
        : ALL_LESSONS.filter((l) => l.course === selectedCourse),
    [selectedCourse]
  );

  // --- Formula Detective State ---
  const rounds = useMemo(() => buildDetectiveRounds(coursePool, 6), [coursePool, seed]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedChoiceId, setPickedChoiceId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [xpAwardedRound, setXpAwardedRound] = useState(false);

  // --- Term Blitz State ---
  const board = useMemo(() => buildTermBlitzBoard(coursePool), [coursePool, seed]);
  const [pickedTermId, setPickedTermId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [blitzMistakes, setBlitzMistakes] = useState(0);
  const [blitzXpAwarded, setBlitzXpAwarded] = useState(false);

  const restartGames = (nextCourse?: 'all' | PhysicsCourse) => {
    if (nextCourse) setSelectedCourse(nextCourse);
    setRoundIdx(0);
    setPickedChoiceId(null);
    setScore(0);
    setCombo(0);
    setXpAwardedRound(false);
    setPickedTermId(null);
    setMatchedIds([]);
    setBlitzMistakes(0);
    setBlitzXpAwarded(false);
    setSeed((s) => s + 1);
  };

  const currentRound = rounds[roundIdx];
  const detectiveFinished = roundIdx >= rounds.length;

  const handleAnswerFormula = (choiceId: string) => {
    if (!currentRound || pickedChoiceId) return;
    setPickedChoiceId(choiceId);
    const isRight = choiceId === currentRound.target.id;
    if (isRight) {
      playUiSound('correct');
      setScore((s) => s + 1);
      setCombo((c) => c + 1);
    } else {
      playUiSound('wrong');
      setCombo(0);
    }
  };

  const handleNextQuestion = () => {
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    setPickedChoiceId(null);
    if (nextIdx >= rounds.length && !xpAwardedRound && user) {
      setXpAwardedRound(true);
      playUiSound('celebrate');
      void awardXp(Math.max(6, score * 3)).catch(() => undefined);
    }
  };

  const handleBlitzDefClick = (defId: string) => {
    if (!pickedTermId || matchedIds.includes(defId)) return;
    if (pickedTermId === defId) {
      const next = [...matchedIds, defId];
      setMatchedIds(next);
      setPickedTermId(null);
      if (next.length === board.pairs.length) {
        playUiSound('celebrate');
        if (!blitzXpAwarded && user) {
          setBlitzXpAwarded(true);
          void awardXp(12).catch(() => undefined);
        }
      } else {
        playUiSound('correct');
      }
    } else {
      playUiSound('wrong');
      setBlitzMistakes((m) => m + 1);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Course Dropdown + Activity Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <CourseDropdown
          value={selectedCourse}
          options={COURSE_OPTIONS}
          onChange={(val) => restartGames(val)}
          prefixLabel="Topic Deck"
          ariaLabel="Choose Physics course for Interactive Labs"
          className="md:w-72"
        />

        <div className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass w-fit">
          <button
            type="button"
            data-sound="tab"
            onClick={() => setMode('formula_detective')}
            className={`px-3.5 min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              mode === 'formula_detective'
                ? 'liquid-lens-active'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Formula Detective</span>
          </button>

          <button
            type="button"
            data-sound="tab"
            onClick={() => setMode('term_blitz')}
            className={`px-3.5 min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              mode === 'term_blitz'
                ? 'liquid-lens-active'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Term Match Blitz</span>
          </button>
        </div>
      </div>

      {mode === 'formula_detective' ? (
        <Card className="space-y-5">
          {!detectiveFinished && currentRound ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#007AFF] dark:text-sky-400">
                  <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Round {roundIdx + 1} of {rounds.length} · {currentRound.target.course}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    Combo x{combo}
                  </span>
                  <span className="text-slate-700 dark:text-slate-200">
                    Score: {score}/{rounds.length}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-900/60 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Which formula solves this concept?
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white">
                  {currentRound.target.code} <MathInline text={currentRound.target.title} />
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-snug">
                  <MathInline text={currentRound.target.objective} />
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentRound.choices.map((choice) => {
                  const isPicked = pickedChoiceId === choice.id;
                  const isAnswer = choice.id === currentRound.target.id;
                  let style =
                    'border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:border-[#007AFF]';
                  if (pickedChoiceId && isAnswer) {
                    style =
                      'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-500';
                  } else if (pickedChoiceId && isPicked && !isAnswer) {
                    style =
                      'border-red-500 bg-red-50 dark:bg-red-950/40 dark:border-red-500';
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-sound="none"
                      disabled={Boolean(pickedChoiceId)}
                      onClick={() => handleAnswerFormula(choice.id)}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left transition-all duration-100 cursor-pointer flex items-center justify-between gap-2 overflow-x-auto no-scrollbar ${style}`}
                    >
                      <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-neutral-100">
                        <MathInline text={choice.keyFormula} />
                      </span>
                    </button>
                  );
                })}
              </div>

              {pickedChoiceId && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {pickedChoiceId === currentRound.target.id
                      ? 'Spot on! Formula matched.'
                      : `Correct equation for ${currentRound.target.title} highlighted in green.`}
                  </p>
                  <Button size="sm" onClick={handleNextQuestion}>
                    {roundIdx + 1 >= rounds.length ? 'Finish Challenge' : 'Next Equation'}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-6 space-y-4">
              <div className="mx-auto h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Challenge Complete: {score} / {rounds.length}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {user
                    ? `You earned +${Math.max(6, score * 3)} XP from Formula Detective!`
                    : 'Sign in to save XP rewards.'}
                </p>
              </div>
              <Button onClick={() => restartGames()} icon={<RotateCcw className="h-4 w-4" />}>
                Play New Round
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Term Match Blitz ({matchedIds.length}/{board.pairs.length})
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Pair 4 random terms from {selectedCourse === 'all' ? 'Physics 1–3' : selectedCourse} · Mistakes:{' '}
                <span className="font-bold tabular-nums">{blitzMistakes}</span>
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => restartGames()}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              New Board
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              {board.pairs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isPicked = pickedTermId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    data-sound="none"
                    disabled={isMatched}
                    onClick={() => {
                      playUiSound('click');
                      setPickedTermId(isPicked ? null : pair.id);
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border text-sm font-semibold transition-all duration-100 cursor-pointer flex items-center justify-between gap-2 ${
                      isMatched
                        ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
                        : isPicked
                        ? 'border-[#007AFF] bg-blue-50 dark:bg-blue-950/45 text-[#0066E6] dark:text-sky-300 ring-2 ring-[#007AFF]/25'
                        : 'border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 hover:border-[#007AFF]'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {pair.course}
                      </span>
                      <MathInline text={pair.term} />
                    </span>
                    {isMatched && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              {board.shuffledDefs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    data-sound="none"
                    disabled={isMatched || !pickedTermId}
                    onClick={() => handleBlitzDefClick(pair.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border text-xs sm:text-sm transition-all duration-100 flex items-center justify-between gap-2 ${
                      isMatched
                        ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 cursor-default'
                        : pickedTermId
                        ? 'border-blue-300 dark:border-blue-700 bg-white dark:bg-neutral-900 text-slate-800 dark:text-neutral-200 hover:border-[#007AFF] cursor-pointer'
                        : 'border-stone-200 dark:border-neutral-700 bg-white/80 dark:bg-neutral-900/70 text-slate-700 dark:text-neutral-300 cursor-pointer'
                    }`}
                  >
                    <span className="min-w-0 flex-1 leading-relaxed">
                      <MathInline text={pair.definition} />
                    </span>
                    {isMatched && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {matchedIds.length === board.pairs.length && board.pairs.length > 0 && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                Board cleared! {blitzXpAwarded && user ? '+12 XP earned!' : ''}
              </span>
              <Button size="sm" onClick={() => restartGames()}>
                Next 4 Pairs
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
