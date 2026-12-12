import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Bot,
  Box,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Globe2,
  GraduationCap,
  Layers,
  Square,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCalculator } from '../contexts/CalculatorContext';
import {
  buildLessonStudyText,
  getLessonById,
  getNextLesson,
  getPreviousLesson,
} from '../data/lessons';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSpeech } from '../hooks/useSpeech';
import { generateStudySetApi } from '../lib/api';
import { cacheSingleLessonOffline } from '../lib/offlineLessonsCache';
import { playUiSound } from '../lib/sound';
import { saveStudySet, subscribeStudySets } from '../lib/studyService';
import type { StudySet } from '../types';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { MathInline, MathText } from '../components/ui/MathText';
import { LessonInteractiveActivity } from '../components/study/LessonInteractiveActivity';

export const LessonDetailPage: React.FC = () => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const { user, profile, toggleLessonCompleted, toggleChecklistItem } = useAuth();
  const { openCalculator } = useCalculator();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();
  const {
    supported: ttsSupported,
    speaking,
    loading: ttsLoading,
    speechError,
    speak,
    stop,
  } = useSpeech();

  const lesson = getLessonById(lessonId);
  const previousLesson = lesson ? getPreviousLesson(lesson.id) : undefined;
  const nextLesson = lesson ? getNextLesson(lesson.id) : undefined;

  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [selectedChoices, setSelectedChoices] = useState<Record<number, number>>({});
  const [revealedChecks, setRevealedChecks] = useState<Record<number, boolean>>({});
  const [activeExampleIdx, setActiveExampleIdx] = useState<number>(0);
  const [showAllExamples, setShowAllExamples] = useState<boolean>(false);
  const [standardsExpanded, setStandardsExpanded] = useState<boolean>(false);
  const [generatingAction, setGeneratingAction] = useState<'reviewer' | 'flashcards' | 'quiz' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeStudySets(user.uid, setStudySets);
  }, [user]);

  useEffect(() => {
    setSelectedChoices({});
    setRevealedChecks({});
    setActiveExampleIdx(0);
    setShowAllExamples(false);
    setActionError(null);
    stop();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [lessonId]);

  useEffect(() => {
    if (lesson) {
      void cacheSingleLessonOffline(lesson);
    }
  }, [lesson]);

  const lessonSets = useMemo(
    () => (lesson ? studySets.filter((s) => s.lessonId === lesson.id) : []),
    [studySets, lesson]
  );

  const fullReviewerSet = useMemo(
    () =>
      lessonSets.find((s) => (s.reviewerSummary || '').length >= 2200) ||
      lessonSets.find((s) => s.title.includes('Full Reviewer')),
    [lessonSets]
  );

  const fullFlashcardsSet = useMemo(
    () =>
      lessonSets.find((s) => s.flashcards.length >= 25) ||
      lessonSets.find((s) => s.title.includes('Full Flashcards')),
    [lessonSets]
  );

  const fullQuizSet = useMemo(
    () =>
      lessonSets.find((s) => s.quizQuestions.length >= 20) ||
      lessonSets.find((s) => s.title.includes('Full Quiz')),
    [lessonSets]
  );

  if (!lesson) {
    return (
      <Card className="text-center py-12 space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-neutral-100">
          Lesson not found
        </h1>
        <p className="text-base text-slate-600 dark:text-neutral-400">
          Choose any lesson from Physics 1, Physics 2, or Physics 3 to begin studying.
        </p>
        <div>
          <Link to="/lessons">
            <Button icon={<ArrowLeft className="h-4 w-4" />}>Back to All Lessons</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const isCompleted = (profile?.lessonsCompleted || []).includes(lesson.id);

  const handleOpenOrGenerateSet = async (mode: 'reviewer' | 'flashcards' | 'quiz') => {
    if (!user) return;
    setActionError(null);

    if (mode === 'reviewer' && fullReviewerSet) {
      navigate(`/study?tab=flashcards&view=reviewer&setId=${encodeURIComponent(fullReviewerSet.id)}`);
      return;
    }
    if (mode === 'flashcards' && fullFlashcardsSet) {
      navigate(`/study?tab=flashcards&setId=${encodeURIComponent(fullFlashcardsSet.id)}`);
      return;
    }
    if (mode === 'quiz' && fullQuizSet) {
      navigate(`/study?tab=quiz&setId=${encodeURIComponent(fullQuizSet.id)}`);
      return;
    }

    if (!isOnline) {
      setActionError('You are offline. Reconnect to generate full study reviewers, flashcards, and quizzes from this lesson.');
      return;
    }

    setGeneratingAction(mode);
    try {
      const lessonText = buildLessonStudyText(lesson);
      const focus =
        mode === 'reviewer'
          ? 'full_reviewer'
          : mode === 'quiz'
          ? 'full_quiz'
          : 'full_flashcards';
      const titleSuffix =
        mode === 'reviewer'
          ? ' · Full Reviewer'
          : mode === 'quiz'
          ? ' · Full Quiz'
          : ' · Full Flashcards';

      const generated = await generateStudySetApi({
        title: `${lesson.code} ${lesson.title}`,
        course: lesson.course,
        extractedText: lessonText,
        focus,
        ...(mode === 'flashcards' ? { cardCount: 35 } : {}),
        ...(mode === 'quiz' ? { questionCount: 30 } : {}),
      });

      const safeMaterialId = `lesson_${lesson.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const setId = await saveStudySet({
        userId: user.uid,
        materialId: safeMaterialId,
        lessonId: lesson.id,
        title: `${lesson.code} ${lesson.title}${titleSuffix}`,
        course: lesson.course,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });

      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      if (mode === 'reviewer') {
        navigate(`/study?tab=flashcards&view=reviewer&setId=${encodeURIComponent(setId)}`);
      } else if (mode === 'quiz') {
        navigate(`/study?tab=quiz&setId=${encodeURIComponent(setId)}`);
      } else {
        navigate(`/study?tab=flashcards&setId=${encodeURIComponent(setId)}`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not generate full lesson study set.');
    } finally {
      setGeneratingAction(null);
    }
  };

  const handleListenLesson = () => {
    if (speaking || ttsLoading) {
      stop();
      return;
    }
    const defsSpeech = lesson.keyTerms?.length
      ? ` Key Definitions: ${lesson.keyTerms
          .slice(0, 5)
          .map((t) => `${t.term}: ${t.definition}`)
          .join('. ')}.`
      : '';
    const formulaSpeech = lesson.keyFormula ? ` Key formula: ${lesson.keyFormula}.` : '';
    const cleanSpeech = `${lesson.title}. ${lesson.explanation}${formulaSpeech}${defsSpeech}`;
    speak(cleanSpeech, { mode: 'important' });
    void toggleChecklistItem('try_tts_darkmode', true).catch(() => undefined);
  };

  return (
    <div key={lesson.id} className="space-y-6 max-w-4xl mx-auto animate-enter">
      {/* Breadcrumb + Completion Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline min-h-[40px]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Lessons</span>
        </Link>

        <Button
          variant={isCompleted ? 'secondary' : 'outline'}
          size="sm"
          data-sound="none"
          icon={<CheckCircle2 className="h-4 w-4" />}
          onClick={() => {
            playUiSound(isCompleted ? 'click' : 'celebrate');
            void toggleLessonCompleted(lesson.id).catch(() => undefined);
          }}
        >
          {isCompleted ? 'Completed (+15 XP)' : 'Mark Complete (+15 XP)'}
        </Button>
      </div>

      {/* Header & Objective */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          <span>{lesson.course}</span>
          <span>·</span>
          <span>Lesson {lesson.code}</span>
          {lesson.depedAlignment && (
            <>
              <span>·</span>
              <span className="tabular-nums">{lesson.depedAlignment.competencyCode}</span>
            </>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-neutral-100">
          {lesson.code} <MathInline text={lesson.title} />
        </h1>

        <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-4 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
            Learning Objective
          </p>
          <p className="text-base text-slate-800 dark:text-neutral-200 leading-relaxed">
            <MathInline text={lesson.objective} />
          </p>
          <div className="pt-1 text-base text-blue-900 dark:text-blue-200 font-medium overflow-x-auto no-scrollbar max-w-full">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 mr-2">
              Key Formula:
            </span>
            <MathInline text={lesson.keyFormula} />
          </div>
        </div>

        {lesson.depedAlignment && (
          <div className="rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white/80 dark:bg-neutral-900/80 p-4 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <GraduationCap
                  className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                    DepEd Curriculum Guide · {lesson.depedAlignment.track} · {lesson.depedAlignment.quarter}
                  </p>
                  <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-neutral-100 leading-relaxed">
                    <span className="font-bold text-blue-700 dark:text-blue-400 mr-1.5">
                      MELC ({lesson.depedAlignment.competencyCode}):
                    </span>
                    <MathInline text={lesson.depedAlignment.learningCompetency} />
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStandardsExpanded((s) => !s)}
                className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
              >
                <span>{standardsExpanded ? 'Hide Standards' : 'DepEd Standards'}</span>
                {standardsExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {standardsExpanded && (
              <div className="animate-enter pt-2.5 border-t border-stone-200/80 dark:border-neutral-800 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Content Standard ({lesson.depedAlignment.courseTitle})
                  </p>
                  <p className="text-slate-700 dark:text-neutral-300 leading-relaxed">
                    <MathInline text={lesson.depedAlignment.contentStandard} />
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Performance Standard
                  </p>
                  <p className="text-slate-700 dark:text-neutral-300 leading-relaxed">
                    <MathInline text={lesson.depedAlignment.performanceStandard} />
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          size="sm"
          loading={generatingAction === 'reviewer'}
          disabled={generatingAction !== null && generatingAction !== 'reviewer'}
          icon={<BookMarked className="h-4 w-4" />}
          onClick={() => {
            void handleOpenOrGenerateSet('reviewer');
          }}
        >
          {generatingAction === 'reviewer'
            ? 'Writing Reviewer...'
            : fullReviewerSet
            ? 'Open Full Reviewer'
            : 'Full Reviewer'}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          loading={generatingAction === 'flashcards'}
          disabled={generatingAction !== null && generatingAction !== 'flashcards'}
          icon={<Layers className="h-4 w-4" />}
          onClick={() => {
            void handleOpenOrGenerateSet('flashcards');
          }}
        >
          {generatingAction === 'flashcards'
            ? 'Building 35 Cards...'
            : fullFlashcardsSet
            ? `Full Flashcards (${fullFlashcardsSet.flashcards.length})`
            : 'Full Flashcards (35)'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          loading={generatingAction === 'quiz'}
          disabled={generatingAction !== null && generatingAction !== 'quiz'}
          icon={<ClipboardList className="h-4 w-4" />}
          onClick={() => {
            void handleOpenOrGenerateSet('quiz');
          }}
        >
          {generatingAction === 'quiz'
            ? 'Building 30 Quiz Items...'
            : fullQuizSet
            ? `Full Quiz (${fullQuizSet.quizQuestions.length})`
            : 'Full Quiz (30)'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          icon={<Calculator className="h-4 w-4" />}
          onClick={() => openCalculator()}
        >
          Calculator
        </Button>

        <Link to={`/ai?lessonId=${encodeURIComponent(lesson.id)}`}>
          <Button variant="outline" size="sm" icon={<Bot className="h-4 w-4" />}>
            Ask the AI
          </Button>
        </Link>

        {lesson.suggestedSceneId && (
          <Link to={`/visualizer?scene=${encodeURIComponent(lesson.suggestedSceneId)}`}>
            <Button variant="outline" size="sm" icon={<Box className="h-4 w-4" />}>
              3D Lab
            </Button>
          </Link>
        )}

        {ttsSupported && (
          <Button
            variant={speaking || ttsLoading ? 'danger' : 'ghost'}
            size="sm"
            loading={ttsLoading}
            icon={speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            onClick={handleListenLesson}
          >
            {ttsLoading ? 'Preparing Voice...' : speaking ? 'Stop Reading' : 'Listen Key Points'}
          </Button>
        )}
      </div>

      {actionError && (
        <AlertBanner tone="error" title="Could not open study set">
          {actionError}
        </AlertBanner>
      )}
      {speechError && (
        <AlertBanner tone="warning" title="Voice Notice">
          {speechError}
        </AlertBanner>
      )}

      {/* Clear Explanation (Humanist Serif >= 16px) */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
          Concept Explanation &amp; All You Need to Know
        </h2>
        <MathText
          text={lesson.explanation}
          className="font-lesson text-base sm:text-[17px] text-slate-800 dark:text-neutral-200 leading-[1.75]"
        />
      </Card>

      {/* Detailed Definitions, Symbols & SI Units */}
      {lesson.keyTerms && lesson.keyTerms.length > 0 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookMarked className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
                Detailed Definitions, Symbols &amp; Units
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400 tabular-nums">
              {lesson.keyTerms.length} core concepts
            </span>
          </div>
          <dl className="divide-y divide-stone-200/80 dark:divide-neutral-800">
            {lesson.keyTerms.map((item, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <dt className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 min-w-0">
                  <span className="text-sm sm:text-base font-bold text-slate-950 dark:text-neutral-100 break-words min-w-0">
                    <MathInline text={item.term} />
                  </span>
                  {(item.symbol || item.unit) && (
                    <span className="text-xs font-medium text-blue-700 dark:text-sky-300 tabular-nums break-words">
                      {item.symbol && (
                        <>
                          Symbol: <MathInline text={item.symbol} />
                        </>
                      )}
                      {item.symbol && item.unit && ' · '}
                      {item.unit && (
                        <>
                          SI Unit: <MathInline text={item.unit} />
                        </>
                      )}
                    </span>
                  )}
                </dt>
                <dd className="font-lesson text-base text-slate-700 dark:text-neutral-300 leading-relaxed">
                  <MathInline text={item.definition} />
                </dd>
                {item.formulaLink && (
                  <dd className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 pt-0.5 overflow-x-auto no-scrollbar">
                    <span className="font-semibold text-slate-700 dark:text-neutral-300 mr-1.5">
                      Formula Connection:
                    </span>
                    <MathInline text={item.formulaLink} />
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </Card>
      )}

      {/* Real-World Explanations & Everyday Examples */}
      {lesson.realWorldExamples && lesson.realWorldExamples.length > 0 && (
        <Card className="space-y-4 border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/25 dark:bg-emerald-950/10">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
              Philippine &amp; Real-World Applications
            </h2>
          </div>
          <ul className="space-y-3">
            {lesson.realWorldExamples.map((example, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 font-lesson text-base text-slate-800 dark:text-neutral-200 leading-relaxed"
              >
                <span className="h-6 w-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <MathInline text={example} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Step-by-Step Worked Examples (Foundation, Standard & DepEd Exam Challenge) */}
      {(() => {
        const allExamples = [
          lesson.workedExample,
          ...(lesson.additionalExamples || []),
        ];
        const visibleExamples = showAllExamples
          ? allExamples.map((ex, idx) => ({ ex, idx }))
          : [{ ex: allExamples[activeExampleIdx] || allExamples[0], idx: activeExampleIdx }];

        return (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
                  Step-by-Step Worked Examples ({allExamples.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Progress from core concept application to DepEd STEM exam-level problems
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {allExamples.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllExamples((v) => !v)}
                  >
                    {showAllExamples ? 'Tabbed View' : `Show All ${allExamples.length}`}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<Calculator className="h-3.5 w-3.5" />}
                  onClick={() => openCalculator()}
                >
                  Verify with Calculator
                </Button>
              </div>
            </div>

            {!showAllExamples && allExamples.length > 1 && (
              <div
                role="tablist"
                aria-label="Worked examples selector"
                className="flex flex-wrap items-center gap-1.5 pb-1"
              >
                {allExamples.map((ex, idx) => {
                  const active = idx === activeExampleIdx;
                  const shortLabel =
                    ex.difficulty === 'DepEd Exam Challenge'
                      ? `Example ${idx + 1} · Exam Challenge`
                      : ex.difficulty === 'Standard'
                      ? `Example ${idx + 1} · Standard`
                      : `Example ${idx + 1} · Core`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveExampleIdx(idx)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-700 text-white dark:bg-sky-500 dark:text-slate-950 shadow-xs'
                          : 'bg-stone-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 hover:bg-stone-200/80 dark:hover:bg-neutral-700'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            )}

            <div key={showAllExamples ? 'all' : `ex-${activeExampleIdx}`} className="space-y-6 animate-enter">
              {visibleExamples.map(({ ex, idx }) => (
                <div
                  key={idx}
                  className="space-y-4 pt-4 border-t border-stone-200/80 dark:border-neutral-800 first:border-t-0 first:pt-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-neutral-100">
                      <MathInline text={ex.title || `Worked Example ${idx + 1}`} />
                    </h3>
                    {ex.difficulty && (
                      <span className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                        {ex.difficulty}
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#FAF9F6] dark:bg-neutral-950 border border-stone-200 dark:border-neutral-800 p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                      Problem
                    </p>
                    <MathText
                      text={ex.problem}
                      className="font-lesson text-base text-slate-900 dark:text-neutral-100 leading-relaxed"
                    />
                  </div>

                  <ol className="space-y-2.5 pl-1">
                    {ex.solutionSteps.map((step, sIdx) => (
                      <li
                        key={sIdx}
                        className="flex items-start gap-3 text-base text-slate-800 dark:text-neutral-200 leading-relaxed"
                      >
                        <span className="h-6 w-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {sIdx + 1}
                        </span>
                        <div className="min-w-0 flex-1 font-lesson">
                          <MathInline text={step} />
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 text-left text-base font-semibold text-emerald-900 dark:text-emerald-200 leading-relaxed overflow-x-auto max-w-full min-w-0">
                    Final Answer: <MathInline text={ex.finalAnswer} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })()}

      {/* Common Mistakes & DepEd Exam Tips */}
      {lesson.commonMistakes && lesson.commonMistakes.length > 0 && (
        <Card className="space-y-3.5 border-amber-200/80 dark:border-amber-900/50 bg-amber-50/35 dark:bg-amber-950/15">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
              Common Mistakes &amp; DepEd Exam Tips
            </h2>
          </div>
          <ul className="space-y-2.5">
            {lesson.commonMistakes.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 font-lesson text-sm sm:text-base text-slate-800 dark:text-neutral-200 leading-relaxed"
              >
                <span className="font-bold text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
                  {idx + 1}.
                </span>
                <div className="min-w-0 flex-1">
                  <MathInline text={tip} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Interactive Physics Practice Activity */}
      <LessonInteractiveActivity lesson={lesson} />

      {/* Quick Check Questions + Full Quiz Upsell */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-neutral-100">
              Quick Check Questions
            </h2>
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              Test your understanding first, then launch the 30-question Full Lesson Quiz or 35-card Deck below.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Calculator className="h-3.5 w-3.5" />}
            onClick={() => openCalculator()}
          >
            Open Calculator
          </Button>
        </div>

        <div className="space-y-6">
          {lesson.checkQuestions.map((cq, qIdx) => {
            const picked = selectedChoices[qIdx];
            const revealed = Boolean(revealedChecks[qIdx]);
            const isRight = picked === cq.correctIndex;

            return (
              <div key={qIdx} className="space-y-3 pt-2 border-t border-stone-200/80 dark:border-neutral-800 first:border-t-0 first:pt-0">
                <p className="text-base font-semibold text-slate-900 dark:text-neutral-100 leading-relaxed">
                  {qIdx + 1}. <MathInline text={cq.prompt} />
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {cq.choices.map((choice, cIdx) => {
                    const isSelected = picked === cIdx;
                    const isAnswer = cIdx === cq.correctIndex;

                    let style =
                      'border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-blue-600';
                    if (revealed && isAnswer) {
                      style =
                        'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-500';
                    } else if (revealed && isSelected && !isAnswer) {
                      style =
                        'border-red-500 bg-red-50 dark:bg-red-950/40 dark:border-red-500';
                    } else if (!revealed && isSelected) {
                      style =
                        'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500';
                    }

                    return (
                      <button
                        key={cIdx}
                        type="button"
                        data-sound="none"
                        onClick={() => {
                          playUiSound(cIdx === cq.correctIndex ? 'correct' : 'wrong');
                          setSelectedChoices((prev) => ({ ...prev, [qIdx]: cIdx }));
                          setRevealedChecks((prev) => ({ ...prev, [qIdx]: true }));
                        }}
                        className={`w-full min-h-[46px] text-left px-4 py-2.5 rounded-xl border text-sm sm:text-base font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${style}`}
                      >
                        <span className="min-w-0 flex-1 break-words">
                          <span className="font-bold mr-2">{String.fromCharCode(65 + cIdx)}.</span>
                          <MathInline text={choice} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {revealed && (
                  <div
                    className={`animate-pop rounded-xl p-3 text-sm leading-relaxed ${
                      isRight
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                    }`}
                  >
                    <span className="font-bold">
                      {isRight ? 'Correct! ' : 'Good try — '}
                    </span>
                    <MathInline text={cq.explanation} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-stone-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
            Want comprehensive exam practice for {lesson.code}? Generate a 30-item mixed quiz or 35 flashcards.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              loading={generatingAction === 'quiz'}
              disabled={generatingAction !== null && generatingAction !== 'quiz'}
              icon={<ClipboardList className="h-4 w-4" />}
              onClick={() => {
                void handleOpenOrGenerateSet('quiz');
              }}
            >
              {fullQuizSet ? `Open Full Quiz (${fullQuizSet.quizQuestions.length})` : 'Full 30-Item Quiz'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={generatingAction === 'flashcards'}
              disabled={generatingAction !== null && generatingAction !== 'flashcards'}
              icon={<Layers className="h-4 w-4" />}
              onClick={() => {
                void handleOpenOrGenerateSet('flashcards');
              }}
            >
              {fullFlashcardsSet
                ? `Open Deck (${fullFlashcardsSet.flashcards.length})`
                : 'Full 35-Card Deck'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Bottom Lesson Footer Navigation */}
      <div className="space-y-4 pt-3 border-t border-stone-200/80 dark:border-neutral-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-500 dark:text-neutral-400">
            <span>{lesson.course}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>Lesson {lesson.code}</span>
          </div>

          <Button
            variant={isCompleted ? 'outline' : 'secondary'}
            data-sound="none"
            className="w-full sm:w-auto"
            icon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() => {
              playUiSound(isCompleted ? 'click' : 'celebrate');
              void toggleLessonCompleted(lesson.id).catch(() => undefined);
            }}
          >
            {isCompleted ? 'Completed (+15 XP)' : 'Mark Lesson Complete (+15 XP)'}
          </Button>
        </div>

        <nav aria-label="Lesson navigation" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {previousLesson ? (
            <Link
              to={`/lessons/${previousLesson.id}`}
              className="group flex items-center gap-3 rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 px-4 py-3.5 text-left transition-all duration-150 hover:border-blue-500/70 hover:bg-blue-50/40 dark:hover:bg-sky-950/30 active:scale-[0.99] min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <ArrowLeft
                className="h-4 w-4 text-slate-500 dark:text-neutral-400 group-hover:text-blue-700 dark:group-hover:text-sky-400 group-hover:-translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Previous Lesson
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 truncate">
                  {previousLesson.code} · <MathInline text={previousLesson.title} />
                </p>
              </div>
            </Link>
          ) : (
            <Link
              to="/lessons"
              className="group flex items-center gap-3 rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 px-4 py-3.5 text-left transition-all duration-150 hover:border-blue-500/70 hover:bg-blue-50/40 dark:hover:bg-sky-950/30 active:scale-[0.99] min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <ArrowLeft
                className="h-4 w-4 text-slate-500 dark:text-neutral-400 group-hover:text-blue-700 dark:group-hover:text-sky-400 group-hover:-translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Curriculum
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 truncate">
                  Back to All Lessons
                </p>
              </div>
            </Link>
          )}

          {nextLesson ? (
            <Link
              to={`/lessons/${nextLesson.id}`}
              onClick={() => {
                if (!isCompleted) {
                  void toggleLessonCompleted(lesson.id, true).catch(() => undefined);
                }
              }}
              className="group flex items-center justify-between gap-3 rounded-2xl bg-[#0066D6] hover:bg-[#0056B8] dark:bg-sky-500 dark:hover:bg-sky-400 px-4 py-3.5 text-left text-white dark:text-slate-950 shadow-xs transition-all duration-150 active:scale-[0.99] min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100 dark:text-slate-800">
                  Next Lesson
                </p>
                <p className="text-sm font-semibold truncate">
                  {nextLesson.code} · <MathInline text={nextLesson.title} />
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
            </Link>
          ) : (
            <Link
              to="/lessons"
              className="group flex items-center justify-between gap-3 rounded-2xl bg-[#0066D6] hover:bg-[#0056B8] dark:bg-sky-500 dark:hover:bg-sky-400 px-4 py-3.5 text-left text-white dark:text-slate-950 shadow-xs transition-all duration-150 active:scale-[0.99] min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100 dark:text-slate-800">
                  Completed Curriculum
                </p>
                <p className="text-sm font-semibold truncate">
                  Back to All Lessons
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
};

export default LessonDetailPage;
