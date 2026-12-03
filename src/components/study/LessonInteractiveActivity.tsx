import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  ListOrdered,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { BuiltInLesson } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { playUiSound } from '../../lib/sound';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { MathInline } from '../ui/MathText';

interface LessonInteractiveActivityProps {
  lesson: BuiltInLesson;
}

interface MatchPair {
  id: string;
  term: string;
  definition: string;
}

function deterministicShuffle<T>(items: T[], seedOffset = 1): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (i * 7 + seedOffset * 3) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure order differs from original if length > 1
  if (arr.length > 1 && arr.every((val, idx) => val === items[idx])) {
    [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
  }
  return arr;
}

export const LessonInteractiveActivity: React.FC<LessonInteractiveActivityProps> = ({
  lesson,
}) => {
  const { user, awardXp } = useAuth();
  const [activityTab, setActivityTab] = useState<'match' | 'sequence'>('match');

  // --- Match Pair State ---
  const basePairs = useMemo<MatchPair[]>(() => {
    const terms = (lesson.keyTerms || []).slice(0, 4).map((kt, i) => ({
      id: `kt-${i}`,
      term: kt.term,
      definition: kt.definition,
    }));
    if (terms.length >= 2) return terms;
    return [
      {
        id: 'formula-main',
        term: `Key Formula (${lesson.code})`,
        definition: lesson.keyFormula,
      },
      {
        id: 'objective-main',
        term: lesson.title,
        definition: lesson.objective,
      },
    ];
  }, [lesson]);

  const [roundNonce, setRoundNonce] = useState(0);
  const shuffledDefs = useMemo(
    () => deterministicShuffle(basePairs, lesson.id.length + roundNonce + 2),
    [basePairs, lesson.id, roundNonce]
  );

  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ termId: string; defId: string } | null>(null);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const [matchRewarded, setMatchRewarded] = useState(false);

  // --- Step Sequence Builder State ---
  const steps = lesson.workedExample.solutionSteps || [];
  const hasSequenceSteps = steps.length >= 2;
  const scrambledIndices = useMemo(
    () =>
      deterministicShuffle(
        steps.map((_, idx) => idx),
        lesson.id.length + roundNonce + 5
      ),
    [steps, lesson.id, roundNonce]
  );
  const [pickedOrder, setPickedOrder] = useState<number[]>([]);
  const [sequenceChecked, setSequenceChecked] = useState(false);
  const [sequenceSolved, setSequenceSolved] = useState(false);
  const [sequenceRewarded, setSequenceRewarded] = useState(false);

  useEffect(() => {
    setSelectedTermId(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMatchMistakes(0);
    setMatchRewarded(false);
    setPickedOrder([]);
    setSequenceChecked(false);
    setSequenceSolved(false);
    setSequenceRewarded(false);
    setActivityTab('match');
  }, [lesson.id]);

  const allMatched = matchedIds.length === basePairs.length;

  const handlePickDef = (defId: string) => {
    if (!selectedTermId || matchedIds.includes(defId)) return;

    if (selectedTermId === defId) {
      const nextMatched = [...matchedIds, defId];
      setMatchedIds(nextMatched);
      setSelectedTermId(null);
      setWrongPair(null);

      if (nextMatched.length === basePairs.length) {
        playUiSound('celebrate');
        if (!matchRewarded && user) {
          setMatchRewarded(true);
          void awardXp(10).catch(() => undefined);
        }
      } else {
        playUiSound('correct');
      }
    } else {
      playUiSound('wrong');
      setMatchMistakes((m) => m + 1);
      setWrongPair({ termId: selectedTermId, defId });
      window.setTimeout(() => setWrongPair(null), 550);
    }
  };

  const resetMatch = () => {
    setSelectedTermId(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMatchMistakes(0);
    setRoundNonce((n) => n + 1);
  };

  const handlePickStep = (stepIdx: number) => {
    if (sequenceSolved) return;
    setSequenceChecked(false);
    setPickedOrder((prev) =>
      prev.includes(stepIdx) ? prev.filter((id) => id !== stepIdx) : [...prev, stepIdx]
    );
  };

  const handleCheckSequence = () => {
    const isExact =
      pickedOrder.length === steps.length && pickedOrder.every((val, idx) => val === idx);
    setSequenceChecked(true);
    if (isExact) {
      setSequenceSolved(true);
      playUiSound('celebrate');
      if (!sequenceRewarded && user) {
        setSequenceRewarded(true);
        void awardXp(10).catch(() => undefined);
      }
    } else {
      playUiSound('wrong');
    }
  };

  const resetSequence = () => {
    setPickedOrder([]);
    setSequenceChecked(false);
    setSequenceSolved(false);
    setRoundNonce((n) => n + 1);
  };

  return (
    <Card className="space-y-4 border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/45 via-white to-sky-50/45 dark:from-indigo-950/20 dark:via-[#1c1c1e] dark:to-sky-950/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Interactive Physics Lab Activity</span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
            Practice by Doing
          </h2>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass self-start sm:self-auto">
          <button
            type="button"
            data-sound="tab"
            onClick={() => setActivityTab('match')}
            className={`px-3 min-h-[34px] rounded-full text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activityTab === 'match'
                ? 'liquid-lens-active'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Term Match</span>
          </button>

          {hasSequenceSteps && (
            <button
              type="button"
              data-sound="tab"
              onClick={() => setActivityTab('sequence')}
              className={`px-3 min-h-[34px] rounded-full text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activityTab === 'sequence'
                  ? 'liquid-lens-active'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Step Builder</span>
            </button>
          )}
        </div>
      </div>

      {activityTab === 'match' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Tap a concept on the left, then tap its matching definition on the right ({matchedIds.length}/
              {basePairs.length} matched).
            </span>
            <span className="font-semibold tabular-nums">
              Mistakes: {matchMistakes}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Left column: Terms */}
            <div className="space-y-2">
              {basePairs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isSelected = selectedTermId === pair.id;
                const isWrong = wrongPair?.termId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    data-sound="none"
                    disabled={isMatched}
                    onClick={() => {
                      playUiSound('click');
                      setSelectedTermId(isSelected ? null : pair.id);
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border text-sm font-semibold transition-all duration-100 cursor-pointer flex items-center justify-between gap-2 ${
                      isMatched
                        ? 'border-emerald-500/60 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
                        : isWrong
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                        : isSelected
                        ? 'border-[#007AFF] bg-blue-50 dark:bg-blue-950/45 text-[#0066E6] dark:text-sky-300 ring-2 ring-[#007AFF]/25'
                        : 'border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 hover:border-[#007AFF]/60'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <MathInline text={pair.term} />
                    </span>
                    {isMatched && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right column: Definitions */}
            <div className="space-y-2">
              {shuffledDefs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isWrong = wrongPair?.defId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    data-sound="none"
                    disabled={isMatched || !selectedTermId}
                    onClick={() => handlePickDef(pair.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border text-xs sm:text-sm transition-all duration-100 flex items-center justify-between gap-2 ${
                      isMatched
                        ? 'border-emerald-500/60 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 cursor-default'
                        : isWrong
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 cursor-pointer'
                        : selectedTermId
                        ? 'border-blue-300 dark:border-blue-700 bg-white dark:bg-neutral-900 text-slate-800 dark:text-neutral-200 hover:border-[#007AFF] hover:bg-blue-50/40 dark:hover:bg-blue-950/30 cursor-pointer'
                        : 'border-stone-200 dark:border-neutral-700 bg-white/80 dark:bg-neutral-900/70 text-slate-700 dark:text-neutral-300 cursor-pointer'
                    }`}
                  >
                    <span className="min-w-0 flex-1 leading-relaxed">
                      <MathInline text={pair.definition} />
                    </span>
                    {isMatched && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {allMatched && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                <Trophy className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                <span>
                  All {basePairs.length} concepts matched!{' '}
                  {matchRewarded && user ? '+10 XP earned!' : 'Great work!'}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={resetMatch}
                icon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Play Again
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Tap the scrambled solution steps in the exact order needed to solve the Worked Example ({pickedOrder.length}/
            {steps.length} placed).
          </p>

          {/* Selected Sequence Strip */}
          {pickedOrder.length > 0 && (
            <div className="space-y-1.5 rounded-xl bg-white/85 dark:bg-neutral-900/85 border border-stone-200 dark:border-neutral-700 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Solution Sequence
              </p>
              <ol className="space-y-1.5">
                {pickedOrder.map((stepIdx, pos) => {
                  const isPositionRight = sequenceChecked && stepIdx === pos;
                  const isPositionWrong = sequenceChecked && stepIdx !== pos;
                  return (
                    <li key={stepIdx}>
                      <button
                        type="button"
                        onClick={() => handlePickStep(stepIdx)}
                        disabled={sequenceSolved}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs sm:text-sm flex items-start gap-2.5 cursor-pointer transition-colors ${
                          isPositionRight
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : isPositionWrong
                            ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                            : 'border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-slate-900 dark:text-neutral-100'
                        }`}
                      >
                        <span className="h-5 w-5 rounded-full bg-[#007AFF] text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {pos + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <MathInline text={steps[stepIdx]} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Available Scrambled Cards */}
          <div className="space-y-2">
            {scrambledIndices.map((stepIdx) => {
              const placedAt = pickedOrder.indexOf(stepIdx);
              if (placedAt !== -1) return null;
              return (
                <button
                  key={stepIdx}
                  type="button"
                  onClick={() => handlePickStep(stepIdx)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs sm:text-sm text-slate-800 dark:text-neutral-200 hover:border-[#007AFF] transition-colors cursor-pointer"
                >
                  <MathInline text={steps[stepIdx]} />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={pickedOrder.length !== steps.length || sequenceSolved}
                onClick={handleCheckSequence}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                Check Order
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={resetSequence}
                icon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Shuffle
              </Button>
            </div>

            {sequenceChecked && (
              <span
                className={`text-xs font-bold ${
                  sequenceSolved
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {sequenceSolved
                  ? `Perfect sequence! ${sequenceRewarded && user ? '+10 XP earned!' : ''}`
                  : 'Not quite — tap any misplaced step above to adjust it.'}
              </span>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};
