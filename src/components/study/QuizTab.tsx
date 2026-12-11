import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCalculator } from '../../contexts/CalculatorContext';
import { extractDocumentApi, generateStudySetApi } from '../../lib/api';
import { createMaterialImagePreview, isImageFile } from '../../lib/imagePreview';
import { triggerIosIsland } from '../../lib/iosEffects';
import { playUiSound } from '../../lib/sound';
import {
  saveQuizAttempt,
  saveStudyMaterial,
  saveStudySet,
  updateStudySetQuizQuestions,
} from '../../lib/studyService';
import type {
  MaterialSourceType,
  PhysicsCourse,
  QuizQuestion,
  StudyMaterial,
  StudySet,
} from '../../types';
import { AlertBanner } from '../ui/AlertBanner';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EquationKeyboard } from '../ui/EquationKeyboard';
import { CourseDropdown, type CourseDropdownOption } from '../ui/CourseDropdown';
import { Input, Textarea } from '../ui/Input';
import { MathInline } from '../ui/MathText';

interface QuizTabProps {
  studySets: StudySet[];
  materials?: StudyMaterial[];
  selectedSetId: string | null;
  onSelectSet: (id: string) => void;
  onGoToMaterials: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
type QuestionCountOption = 15 | 25 | 30 | 40;
type BuilderSourceMode = 'saved' | 'file' | 'text';
type AddQuestionField =
  | 'prompt'
  | 'choice0'
  | 'choice1'
  | 'choice2'
  | 'choice3'
  | 'acceptable'
  | 'explanation';

interface ShortAnswerInputRowProps {
  questionIndex: number;
  value: string;
  onChange: (val: string) => void;
  submitted: boolean;
  isCorrect: boolean;
  expectedDisplay: string;
}

const ShortAnswerInputRow: React.FC<ShortAnswerInputRowProps> = ({
  questionIndex,
  value,
  onChange,
  submitted,
  isCorrect,
  expectedDisplay,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [padOpen, setPadOpen] = useState(false);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="text"
        disabled={submitted}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type your answer (include SI units if numerical)..."
        aria-label={`Answer for question ${questionIndex + 1}`}
        className={`w-full min-h-[46px] rounded-xl border px-4 py-2.5 text-base text-slate-900 dark:text-neutral-100 bg-white dark:bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
          submitted
            ? isCorrect
              ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30'
              : 'border-red-500 bg-red-50/40 dark:bg-red-950/30'
            : 'border-stone-300 dark:border-neutral-700'
        }`}
      />
      {!submitted && (
        <EquationKeyboard
          targetRef={inputRef}
          value={value}
          onChange={onChange}
          open={padOpen}
          onToggleOpen={() => setPadOpen((o) => !o)}
          fieldLabel={`Answer #${questionIndex + 1}`}
          compact
        />
      )}
      {submitted && !isCorrect && expectedDisplay && (
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          Expected answer: <MathInline text={expectedDisplay} />
        </p>
      )}
    </div>
  );
};

function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\.0+(?=\s|$)/g, '')
    .replace(/,/g, '');
}

function isShortAnswerCorrect(userAnswer: string, q: QuizQuestion): boolean {
  const normUser = normalizeAnswer(userAnswer);
  if (!normUser) return false;
  const candidates =
    q.acceptableAnswers && q.acceptableAnswers.length > 0
      ? q.acceptableAnswers
      : [q.choices[q.correctIndex] || ''];

  return candidates.some((cand) => {
    const normCand = normalizeAnswer(cand);
    if (!normCand) return false;
    if (normUser === normCand) return true;
    const userNum = parseFloat(normUser);
    const candNum = parseFloat(normCand);
    if (
      !Number.isNaN(userNum) &&
      !Number.isNaN(candNum) &&
      String(userNum) === normUser.replace(/[^0-9.-]/g, '') &&
      Math.abs(userNum - candNum) <= Math.max(0.05, Math.abs(candNum) * 0.02)
    ) {
      return true;
    }
    return false;
  });
}

function isQuestionCorrect(
  q: QuizQuestion,
  choiceAnswers: Record<string, number>,
  textAnswers: Record<string, string>
): boolean {
  const kind = q.type || 'mcq';
  if (kind === 'short_answer') {
    return isShortAnswerCorrect(textAnswers[q.id] || '', q);
  }
  return choiceAnswers[q.id] === q.correctIndex;
}

function isQuestionAnswered(
  q: QuizQuestion,
  choiceAnswers: Record<string, number>,
  textAnswers: Record<string, string>
): boolean {
  const kind = q.type || 'mcq';
  if (kind === 'short_answer') {
    return Boolean((textAnswers[q.id] || '').trim());
  }
  return choiceAnswers[q.id] !== undefined;
}

export const QuizTab: React.FC<QuizTabProps> = ({
  studySets,
  materials = [],
  selectedSetId,
  onSelectSet,
  onGoToMaterials,
}) => {
  const { user, profile, awardXp, toggleChecklistItem } = useAuth();
  const { openCalculator } = useCalculator();
  const activeSet = studySets.find((s) => s.id === selectedSetId) || studySets[0] || null;

  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastXp, setLastXp] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [questionFilter, setQuestionFilter] = useState<'all' | 'unanswered' | 'missed'>('all');

  // Custom Add Question state
  const [addQuestionOpen, setAddQuestionOpen] = useState(false);
  const [newQType, setNewQType] = useState<'mcq' | 'true_false' | 'short_answer'>('mcq');
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQChoices, setNewQChoices] = useState<[string, string, string, string]>(['', '', '', '']);
  const [newQCorrectIndex, setNewQCorrectIndex] = useState(0);
  const [newQAcceptable, setNewQAcceptable] = useState('');
  const [newQExplanation, setNewQExplanation] = useState('');
  const [savingCustomQ, setSavingCustomQ] = useState(false);
  const [addKeyboardOpen, setAddKeyboardOpen] = useState(true);
  const [activeAddField, setActiveAddField] = useState<AddQuestionField>('prompt');
  const addPromptRef = useRef<HTMLTextAreaElement | null>(null);
  const addChoice0Ref = useRef<HTMLInputElement | null>(null);
  const addChoice1Ref = useRef<HTMLInputElement | null>(null);
  const addChoice2Ref = useRef<HTMLInputElement | null>(null);
  const addChoice3Ref = useRef<HTMLInputElement | null>(null);
  const addAcceptableRef = useRef<HTMLInputElement | null>(null);
  const addExplanationRef = useRef<HTMLTextAreaElement | null>(null);

  // Full Quiz Generator state
  const [builderOpen, setBuilderOpen] = useState(studySets.length === 0);
  const [sourceMode, setSourceMode] = useState<BuilderSourceMode>(
    materials.length > 0 ? 'saved' : 'file'
  );
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(materials[0]?.id || '');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCourse, setUploadCourse] = useState<PhysicsCourse>(profile?.course || 'Physics 1');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localImagePreviewUrl, setLocalImagePreviewUrl] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [questionCount, setQuestionCount] = useState<QuestionCountOption>(30);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [builderStatus, setBuilderStatus] = useState<string | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [builderKeyboardOpen, setBuilderKeyboardOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const builderTextRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!selectedFile || !isImageFile(selectedFile)) {
      setLocalImagePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setLocalImagePreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  useEffect(() => {
    if (materials.length > 0 && !materials.some((m) => m.id === selectedMaterialId)) {
      setSelectedMaterialId(materials[0].id);
    }
  }, [materials, selectedMaterialId]);

  useEffect(() => {
    setChoiceAnswers({});
    setTextAnswers({});
    setSubmitted(false);
    setLastXp(0);
    setErrorMsg(null);
    setQuestionFilter('all');
  }, [activeSet?.id]);

  const handleBuilderFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBuilderError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setBuilderError('File exceeds the 10 MB size limit. Please choose a smaller file.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!uploadTitle.trim()) {
      setUploadTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
    }
  };

  const handleGenerateFullQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBuilderError(null);
    setBuilderStatus(null);
    setGeneratingQuiz(true);

    try {
      let targetMaterialId = '';
      let targetTitle = '';
      let targetCourse: PhysicsCourse = uploadCourse;
      let targetText = '';

      if (sourceMode === 'saved') {
        const chosen = materials.find((m) => m.id === selectedMaterialId) || materials[0];
        if (!chosen) {
          setBuilderError('No saved material selected. Upload a file or paste text instead.');
          setGeneratingQuiz(false);
          return;
        }
        targetMaterialId = chosen.id;
        targetTitle = chosen.title;
        targetCourse = chosen.course;
        targetText = chosen.extractedText;
      } else {
        const cleanTitle = uploadTitle.trim();
        if (!cleanTitle) {
          setBuilderError('Please enter a title for your document or quiz.');
          setGeneratingQuiz(false);
          return;
        }

        let sourceType: MaterialSourceType = 'text';
        let previewImageUrl: string | undefined;
        if (sourceMode === 'file') {
          if (!selectedFile) {
            setBuilderError('Please select a PDF, DOCX, PPTX, TXT, MD, CSV, or image file.');
            setGeneratingQuiz(false);
            return;
          }
          setBuilderStatus(`Reading text from "${selectedFile.name}"...`);
          const [extracted, preview] = await Promise.all([
            extractDocumentApi(selectedFile),
            isImageFile(selectedFile)
              ? createMaterialImagePreview(selectedFile)
              : Promise.resolve(undefined),
          ]);
          targetText = extracted.extractedText;
          sourceType = extracted.sourceType;
          previewImageUrl = preview;
        } else {
          if (pastedText.trim().length < 20) {
            setBuilderError('Please paste at least 20 characters of text or notes.');
            setGeneratingQuiz(false);
            return;
          }
          targetText = pastedText.trim();
          sourceType = 'text';
        }

        setBuilderStatus('Saving document to your library...');
        targetMaterialId = await saveStudyMaterial({
          userId: user.uid,
          title: cleanTitle,
          course: uploadCourse,
          sourceType,
          extractedText: targetText,
          previewImageUrl,
        });
        targetTitle = cleanTitle;
        targetCourse = uploadCourse;
        void toggleChecklistItem('upload_material', true).catch(() => undefined);
      }

      setBuilderStatus(
        `Creating ${questionCount}-question Full Quiz covering "${targetTitle}"...`
      );
      const generated = await generateStudySetApi({
        title: targetTitle,
        course: targetCourse,
        extractedText: targetText,
        focus: 'full_quiz',
        questionCount,
      });

      const newSetId = await saveStudySet({
        userId: user.uid,
        materialId: targetMaterialId,
        title: `${targetTitle} · Full Quiz`,
        course: targetCourse,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });

      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      setUploadTitle('');
      setPastedText('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setBuilderStatus(null);
      setBuilderOpen(false);
      onSelectSet(newSetId);
      triggerIosIsland({
        title: 'Full Quiz Ready',
        subtitle: `${generated.quizQuestions.length} questions generated`,
        tone: 'emerald',
      });
    } catch (err) {
      setBuilderStatus(null);
      setBuilderError(
        err instanceof Error ? err.message : 'Could not build full quiz from this document.'
      );
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const questions = activeSet?.quizQuestions || [];
  const answeredCount = questions.filter((q) =>
    isQuestionAnswered(q, choiceAnswers, textAnswers)
  ).length;
  const score = questions.reduce(
    (acc, q) => (isQuestionCorrect(q, choiceAnswers, textAnswers) ? acc + 1 : acc),
    0
  );
  const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
  const missedCount = submitted ? Math.max(0, questions.length - score) : 0;
  const progressPct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  const displayedQuestions = useMemo(() => {
    const indexed = questions.map((q, index) => ({ q, index }));
    if (questionFilter === 'unanswered' && !submitted) {
      return indexed.filter(({ q }) => !isQuestionAnswered(q, choiceAnswers, textAnswers));
    }
    if (questionFilter === 'missed' && submitted) {
      return indexed.filter(({ q }) => !isQuestionCorrect(q, choiceAnswers, textAnswers));
    }
    return indexed;
  }, [questions, questionFilter, submitted, choiceAnswers, textAnswers]);

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeSet || questions.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const xpEarned = score * 10 + 15;
      await saveQuizAttempt({
        userId: user.uid,
        studySetId: activeSet.id,
        studySetTitle: activeSet.title,
        course: activeSet.course,
        score,
        totalQuestions: questions.length,
        xpEarned,
      });
      await awardXp(xpEarned, { quizPercentage: percentage });
      void toggleChecklistItem('take_quiz', true).catch(() => undefined);
      setLastXp(xpEarned);
      setSubmitted(true);
      setQuestionFilter('all');
      playUiSound(percentage >= 70 ? 'celebrate' : score > 0 ? 'correct' : 'wrong');
      triggerIosIsland({
        title: percentage >= 70 ? 'Quiz Complete' : 'Quiz Submitted',
        subtitle: `${score}/${questions.length} correct · +${xpEarned} XP`,
        tone: percentage >= 70 ? 'emerald' : 'blue',
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save quiz results. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRetake = () => {
    setChoiceAnswers({});
    setTextAnswers({});
    setSubmitted(false);
    setLastXp(0);
    setQuestionFilter('all');
  };

  const handleRetryMissedOnly = () => {
    if (!submitted) return;
    const nextChoices = { ...choiceAnswers };
    const nextTexts = { ...textAnswers };
    for (const q of questions) {
      if (!isQuestionCorrect(q, choiceAnswers, textAnswers)) {
        delete nextChoices[q.id];
        delete nextTexts[q.id];
      }
    }
    setChoiceAnswers(nextChoices);
    setTextAnswers(nextTexts);
    setSubmitted(false);
    setLastXp(0);
    setQuestionFilter('unanswered');
  };

  const handleSaveCustomQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSet) return;
    if (activeSet.quizQuestions.length >= 50) {
      setErrorMsg('Each quiz supports up to 50 questions. Create a new Full Quiz set for more items.');
      return;
    }

    const promptClean = newQPrompt.trim();
    if (!promptClean) {
      setErrorMsg('Please enter a question prompt.');
      return;
    }

    let finalChoices: string[] = [];
    let finalCorrectIndex = 0;
    let finalAcceptable: string[] | undefined;

    if (newQType === 'mcq') {
      const filled = newQChoices.map((c) => c.trim()).filter(Boolean);
      if (filled.length < 2) {
        setErrorMsg('Please enter at least 2 answer choices for Multiple Choice.');
        return;
      }
      finalChoices = newQChoices.map((c) => c.trim());
      if (!finalChoices[newQCorrectIndex]) {
        const firstNonEmpty = finalChoices.findIndex(Boolean);
        finalCorrectIndex = firstNonEmpty >= 0 ? firstNonEmpty : 0;
      } else {
        finalCorrectIndex = newQCorrectIndex;
      }
      const compacted: string[] = [];
      let mappedCorrect = 0;
      finalChoices.forEach((choice, idx) => {
        if (!choice) return;
        if (idx === finalCorrectIndex) {
          mappedCorrect = compacted.length;
        }
        compacted.push(choice);
      });
      finalChoices = compacted.slice(0, 4);
      finalCorrectIndex = mappedCorrect;
    } else if (newQType === 'true_false') {
      finalChoices = ['True', 'False'];
      finalCorrectIndex = newQCorrectIndex === 1 ? 1 : 0;
    } else {
      const answers = newQAcceptable
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
        .slice(0, 5);
      if (answers.length === 0) {
        setErrorMsg('Please enter at least one acceptable answer (comma-separated) for Short Answer.');
        return;
      }
      finalAcceptable = answers;
      finalChoices = [answers[0]];
      finalCorrectIndex = 0;
    }

    const createdQ: QuizQuestion = {
      id: `q_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: newQType,
      question: promptClean.slice(0, 500),
      choices: finalChoices,
      correctIndex: finalCorrectIndex,
      ...(finalAcceptable ? { acceptableAnswers: finalAcceptable } : {}),
      explanation:
        newQExplanation.trim().slice(0, 600) ||
        `Review the formula and units for: ${finalChoices[finalCorrectIndex] || finalAcceptable?.[0] || ''}.`,
    };

    setSavingCustomQ(true);
    setErrorMsg(null);
    try {
      await updateStudySetQuizQuestions(activeSet.id, [...activeSet.quizQuestions, createdQ]);
      setNewQPrompt('');
      setNewQChoices(['', '', '', '']);
      setNewQCorrectIndex(0);
      setNewQAcceptable('');
      setNewQExplanation('');
      setAddQuestionOpen(false);
      if (submitted) {
        setSubmitted(false);
      }
      triggerIosIsland({
        title: 'Question Added',
        subtitle: `Quiz now has ${activeSet.quizQuestions.length + 1} questions`,
        tone: 'emerald',
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save your custom quiz question.'
      );
    } finally {
      setSavingCustomQ(false);
    }
  };

  const activeAddBinding = (() => {
    switch (activeAddField) {
      case 'choice0':
        return {
          ref: addChoice0Ref,
          value: newQChoices[0],
          onChange: (val: string) =>
            setNewQChoices((prev) => [val, prev[1], prev[2], prev[3]]),
          label: 'Choice A',
        };
      case 'choice1':
        return {
          ref: addChoice1Ref,
          value: newQChoices[1],
          onChange: (val: string) =>
            setNewQChoices((prev) => [prev[0], val, prev[2], prev[3]]),
          label: 'Choice B',
        };
      case 'choice2':
        return {
          ref: addChoice2Ref,
          value: newQChoices[2],
          onChange: (val: string) =>
            setNewQChoices((prev) => [prev[0], prev[1], val, prev[3]]),
          label: 'Choice C',
        };
      case 'choice3':
        return {
          ref: addChoice3Ref,
          value: newQChoices[3],
          onChange: (val: string) =>
            setNewQChoices((prev) => [prev[0], prev[1], prev[2], val]),
          label: 'Choice D',
        };
      case 'acceptable':
        return {
          ref: addAcceptableRef,
          value: newQAcceptable,
          onChange: setNewQAcceptable,
          label: 'Acceptable Answers',
        };
      case 'explanation':
        return {
          ref: addExplanationRef,
          value: newQExplanation,
          onChange: setNewQExplanation,
          label: 'Explanation',
        };
      default:
        return {
          ref: addPromptRef,
          value: newQPrompt,
          onChange: setNewQPrompt,
          label: 'Question Prompt',
        };
    }
  })();

  return (
    <div className="space-y-6">
      {/* Top Quiz Selector + New Full Quiz Toggle */}
      <Card className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="w-full xl:flex-1 xl:max-w-md min-w-0">
            {activeSet ? (
              <CourseDropdown
                variant="field"
                icon={<ClipboardCheck className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                label="Active Quiz"
                value={activeSet.id}
                onChange={(val) => onSelectSet(val)}
                options={studySets.map((set) => ({
                  value: set.id,
                  label: set.title,
                  count: set.quizQuestions.length,
                  badge: set.course,
                  subtitle: `${set.quizQuestions.length} mixed test items`,
                }))}
              />
            ) : (
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                  Create a Full Quiz from Any Document
                </p>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Upload a PDF, Word doc, PowerPoint, text file, or paste notes below.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full xl:w-auto">
            {activeSet && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 tabular-nums">
                {questions.length} mixed questions · {answeredCount} answered
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Calculator className="h-4 w-4" />}
              onClick={() => openCalculator()}
            >
              Calculator
            </Button>
            {activeSet && (
              <Button
                type="button"
                variant={addQuestionOpen ? 'secondary' : 'outline'}
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setAddQuestionOpen((prev) => !prev)}
              >
                {addQuestionOpen ? 'Close Question Editor' : 'Add Question'}
              </Button>
            )}
            <Button
              type="button"
              variant={builderOpen ? 'outline' : 'primary'}
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setBuilderOpen((prev) => !prev)}
            >
              {builderOpen ? 'Hide Generator' : 'New Full Quiz from Doc'}
            </Button>
          </div>
        </div>

        {activeSet && questions.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-stone-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
              <span className="tabular-nums">
                Progress: {answeredCount} of {questions.length} ({progressPct}%)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuestionFilter('all')}
                  className={`px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    questionFilter === 'all'
                      ? 'bg-blue-700 text-white dark:bg-blue-600'
                      : 'bg-stone-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300'
                  }`}
                >
                  All ({questions.length})
                </button>
                {!submitted && answeredCount > 0 && answeredCount < questions.length && (
                  <button
                    type="button"
                    onClick={() => setQuestionFilter('unanswered')}
                    className={`px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                      questionFilter === 'unanswered'
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'bg-stone-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300'
                    }`}
                  >
                    Unanswered ({questions.length - answeredCount})
                  </button>
                )}
                {submitted && missedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuestionFilter('missed')}
                    className={`px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                      questionFilter === 'missed'
                        ? 'bg-red-600 text-white'
                        : 'bg-stone-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300'
                    }`}
                  >
                    Incorrect ({missedCount})
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Inline Full Quiz Generator from PDF / Docs / Text */}
      {builderOpen && (
        <Card className="space-y-5 border-blue-200/80 dark:border-blue-800/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
                  Full Document Quiz Generator
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
                  Builds a full mixed quiz (Multiple Choice, True/False &amp; Short Answer) across your entire uploaded PDF, DOCX, PPTX, TXT, or pasted notes.
                </p>
              </div>
            </div>

            <div className="w-full sm:w-60 shrink-0">
              <CourseDropdown
                variant="field"
                icon={<SlidersHorizontal className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                label="Quiz Length"
                align="right"
                value={String(questionCount)}
                onChange={(val) => setQuestionCount(Number(val) as QuestionCountOption)}
                options={[
                  { value: '15', label: '15 Questions', subtitle: 'Standard quick check' },
                  { value: '25', label: '25 Questions', subtitle: 'Expanded topic coverage' },
                  { value: '30', label: '30 Questions', subtitle: 'Full mixed assessment' },
                  { value: '40', label: '40 Questions', subtitle: 'Comprehensive exam mode' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-800 w-full sm:max-w-md">
            <button
              type="button"
              onClick={() => setSourceMode('saved')}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                sourceMode === 'saved'
                  ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              Uploaded ({materials.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('file')}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                sourceMode === 'file'
                  ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              Upload Doc / PDF
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('text')}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                sourceMode === 'text'
                  ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              Paste Text
            </button>
          </div>

          {builderError && (
            <AlertBanner tone="error" title="Quiz Generator Notice">
              {builderError}
            </AlertBanner>
          )}
          {builderStatus && (
            <AlertBanner tone="info" title="Preparing Your Quiz">
              {builderStatus}
            </AlertBanner>
          )}

          <form onSubmit={handleGenerateFullQuiz} className="space-y-4">
            {sourceMode === 'saved' ? (
              materials.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F6] dark:bg-neutral-950 border border-stone-200 dark:border-neutral-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-sm text-slate-600 dark:text-neutral-400">
                    No saved documents yet. Switch to &ldquo;Upload Doc / PDF&rdquo; or &ldquo;Paste Text&rdquo; above, or load sample notes in Materials.
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={onGoToMaterials}>
                    Open Materials
                  </Button>
                </div>
              ) : (
                <CourseDropdown
                  variant="field"
                  icon={<FileText className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                  label="Choose Uploaded PDF / Document / Notes"
                  value={selectedMaterialId}
                  onChange={(val) => setSelectedMaterialId(val)}
                  options={materials.map((m) => ({
                    value: m.id,
                    label: m.title,
                    badge: m.sourceType.toUpperCase(),
                    subtitle: `${m.course} · Saved study material`,
                  }))}
                />
              )
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <Input
                      label="Quiz / Document Title"
                      placeholder="e.g., Chapter 4 Thermodynamics Lecture PDF"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      maxLength={160}
                      required
                    />
                  </div>
                  <CourseDropdown
                    variant="field"
                    label="Course Tag"
                    value={uploadCourse}
                    onChange={(val) => setUploadCourse(val)}
                    options={
                      [
                        {
                          value: 'Physics 1',
                          label: 'Physics 1',
                          subtitle: 'Kinematics, Dynamics & SHM',
                        },
                        {
                          value: 'Physics 2',
                          label: 'Physics 2',
                          subtitle: 'Gravity, Fluids & Thermodynamics',
                        },
                        {
                          value: 'Physics 3',
                          label: 'Physics 3',
                          subtitle: 'Electricity & Electromagnetism',
                        },
                      ] as CourseDropdownOption<PhysicsCourse>[]
                    }
                  />
                </div>

                {sourceMode === 'file' ? (
                  <div className="space-y-3">
                    <label
                      htmlFor="quiz-builder-file"
                      className="block text-sm font-medium text-slate-800 dark:text-neutral-200"
                    >
                      Upload Photo / Image (.png, .jpg, .webp) or Document (.pdf, .docx, .pptx, .txt, .md, .csv)
                    </label>
                    <input
                      ref={fileInputRef}
                      id="quiz-builder-file"
                      type="file"
                      accept=".pdf,.pptx,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp"
                      onChange={handleBuilderFileChange}
                      className="block w-full max-w-full rounded-xl border border-stone-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs sm:text-sm text-slate-700 dark:text-neutral-300 file:mr-3 sm:file:mr-4 file:py-2.5 file:px-3 sm:file:px-4 file:rounded-l-xl file:border-0 file:text-xs sm:file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-800 dark:file:bg-blue-950 dark:file:text-blue-300 hover:file:bg-blue-100 cursor-pointer overflow-hidden text-ellipsis"
                    />
                    {localImagePreviewUrl && selectedFile ? (
                      <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-[#FAF9F6] dark:bg-neutral-950 p-3 space-y-2">
                        <img
                          src={localImagePreviewUrl}
                          alt={selectedFile.name}
                          className="max-h-56 w-auto max-w-full rounded-lg object-contain mx-auto"
                        />
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-neutral-400">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <ImageIcon className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                            {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(null);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400 cursor-pointer shrink-0"
                          >
                            <X className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                    ) : selectedFile ? (
                      <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                        Ready: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Textarea
                      ref={builderTextRef}
                      label="Paste Text / Notes / Reading Passage"
                      placeholder="Paste your PDF text, lecture notes, or study guide here..."
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      rows={5}
                    />
                    <EquationKeyboard
                      targetRef={builderTextRef}
                      value={pastedText}
                      onChange={setPastedText}
                      open={builderKeyboardOpen}
                      onToggleOpen={() => setBuilderKeyboardOpen((o) => !o)}
                      fieldLabel="Notes Text"
                      compact
                    />
                  </div>
                )}
              </>
            )}

            {(sourceMode !== 'saved' || materials.length > 0) && (
              <Button
                type="submit"
                loading={generatingQuiz}
                icon={
                  sourceMode === 'file' ? (
                    <FileUp className="h-4 w-4" />
                  ) : sourceMode === 'text' ? (
                    <FileText className="h-4 w-4" />
                  ) : (
                    <ClipboardCheck className="h-4 w-4" />
                  )
                }
              >
                {generatingQuiz
                  ? `Generating ${questionCount}-Question Quiz...`
                  : `Generate ${questionCount}-Question Full Quiz`}
              </Button>
            )}
          </form>
        </Card>
      )}

      {addQuestionOpen && activeSet && (
        <Card className="space-y-4 border-blue-200/80 dark:border-blue-800/60">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-100">
                Add Custom Physics Question
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Tap any field below, then use the Equation Keyboard or Calculator to insert formulas and units.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddQuestionOpen(false)}
              aria-label="Close custom question editor"
              className="p-2 rounded-lg text-slate-500 hover:bg-stone-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveCustomQuestion} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CourseDropdown
                variant="field"
                icon={<Sparkles className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                label="Question Type"
                value={newQType}
                onChange={(val) => {
                  const nextType = val as 'mcq' | 'true_false' | 'short_answer';
                  setNewQType(nextType);
                  setNewQCorrectIndex(0);
                  setActiveAddField('prompt');
                }}
                options={[
                  { value: 'mcq', label: 'Multiple Choice', subtitle: '2 to 4 answer choices' },
                  { value: 'true_false', label: 'True or False', subtitle: 'Concept verification statement' },
                  { value: 'short_answer', label: 'Short Answer / Numerical', subtitle: 'Free-response or formula answer' },
                ]}
              />
              {newQType === 'mcq' && (
                <CourseDropdown
                  variant="field"
                  icon={null}
                  label="Correct Option"
                  value={String(newQCorrectIndex)}
                  onChange={(val) => setNewQCorrectIndex(Number(val))}
                  options={[
                    { value: '0', label: 'Choice A', subtitle: 'First option is correct' },
                    { value: '1', label: 'Choice B', subtitle: 'Second option is correct' },
                    { value: '2', label: 'Choice C', subtitle: 'Third option is correct' },
                    { value: '3', label: 'Choice D', subtitle: 'Fourth option is correct' },
                  ]}
                />
              )}
              {newQType === 'true_false' && (
                <CourseDropdown
                  variant="field"
                  icon={null}
                  label="Correct Answer"
                  value={String(newQCorrectIndex)}
                  onChange={(val) => setNewQCorrectIndex(Number(val))}
                  options={[
                    { value: '0', label: 'True', subtitle: 'Statement is accurate' },
                    { value: '1', label: 'False', subtitle: 'Statement is incorrect' },
                  ]}
                />
              )}
            </div>

            <Textarea
              ref={addPromptRef}
              label="Question Prompt (supports $LaTeX$)"
              placeholder="e.g., Calculate the centripetal force for $m = 2\\text{ kg}$, $v = 6\\text{ m/s}$, $r = 3\\text{ m}$."
              value={newQPrompt}
              onFocus={() => setActiveAddField('prompt')}
              onChange={(e) => setNewQPrompt(e.target.value)}
              rows={2}
              required
            />

            {newQType === 'mcq' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { idx: 0, label: 'Choice A', ref: addChoice0Ref, field: 'choice0' as const },
                  { idx: 1, label: 'Choice B', ref: addChoice1Ref, field: 'choice1' as const },
                  { idx: 2, label: 'Choice C (optional)', ref: addChoice2Ref, field: 'choice2' as const },
                  { idx: 3, label: 'Choice D (optional)', ref: addChoice3Ref, field: 'choice3' as const },
                ].map((opt) => (
                  <div key={opt.idx} className="space-y-1">
                    <label className="block text-sm font-medium text-slate-800 dark:text-neutral-200">
                      {opt.label}
                    </label>
                    <input
                      ref={opt.ref}
                      type="text"
                      value={newQChoices[opt.idx]}
                      onFocus={() => setActiveAddField(opt.field)}
                      onChange={(e) =>
                        setNewQChoices((prev) => {
                          const next = [...prev] as [string, string, string, string];
                          next[opt.idx] = e.target.value;
                          return next;
                        })
                      }
                      placeholder={`Enter ${opt.label.toLowerCase()}...`}
                      className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                    />
                  </div>
                ))}
              </div>
            )}

            {newQType === 'short_answer' && (
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-800 dark:text-neutral-200">
                  Acceptable Answers (comma-separated, e.g. 24 N, 24)
                </label>
                <input
                  ref={addAcceptableRef}
                  type="text"
                  value={newQAcceptable}
                  onFocus={() => setActiveAddField('acceptable')}
                  onChange={(e) => setNewQAcceptable(e.target.value)}
                  placeholder="e.g., 24 N, 24"
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm text-slate-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                />
              </div>
            )}

            <Textarea
              ref={addExplanationRef}
              label="Solution / Explanation (optional)"
              placeholder="e.g., Using $F_c = \\frac{mv^2}{r} = \\frac{2(6)^2}{3} = 24\\text{ N}$."
              value={newQExplanation}
              onFocus={() => setActiveAddField('explanation')}
              onChange={(e) => setNewQExplanation(e.target.value)}
              rows={2}
            />

            <EquationKeyboard
              targetRef={activeAddBinding.ref}
              value={activeAddBinding.value}
              onChange={activeAddBinding.onChange}
              open={addKeyboardOpen}
              onToggleOpen={() => setAddKeyboardOpen((o) => !o)}
              fieldLabel={activeAddBinding.label}
            />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" size="sm" loading={savingCustomQ} icon={<Plus className="h-4 w-4" />}>
                Save Question to Quiz
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAddQuestionOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {errorMsg && (
        <AlertBanner tone="error" title="Quiz Notice">
          {errorMsg}
        </AlertBanner>
      )}

      {submitted && (
        <AlertBanner
          tone={percentage >= 70 ? 'success' : 'info'}
          title={`Score: ${score} / ${questions.length} (${percentage}%) · +${lastXp} XP earned`}
        >
          {percentage >= 70
            ? 'Magaling! Review every explanation below to lock in the concepts and formulas.'
            : "Kaya mo 'yan! Check the step-by-step explanations below and retry any missed items."}
        </AlertBanner>
      )}

      {activeSet && questions.length > 0 && (
        <form onSubmit={handleSubmitQuiz} className="space-y-4">
          {displayedQuestions.map(({ q, index: idx }) => {
            const kind = q.type || 'mcq';
            const isCorrect = isQuestionCorrect(q, choiceAnswers, textAnswers);
            const expectedDisplay =
              q.acceptableAnswers?.[0] || q.choices?.[q.correctIndex] || '';

            return (
              <Card key={q.id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      {kind === 'true_false'
                        ? 'True or False'
                        : kind === 'short_answer'
                        ? 'Short Answer'
                        : 'Multiple Choice'}
                    </span>
                    <p className="text-base font-bold text-slate-900 dark:text-neutral-100 leading-relaxed">
                      {idx + 1}. <MathInline text={q.question} />
                    </p>
                  </div>

                  {submitted && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Incorrect</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                {kind === 'short_answer' ? (
                  <ShortAnswerInputRow
                    questionIndex={idx}
                    value={textAnswers[q.id] || ''}
                    onChange={(val) =>
                      setTextAnswers((prev) => ({ ...prev, [q.id]: val }))
                    }
                    submitted={submitted}
                    isCorrect={isCorrect}
                    expectedDisplay={expectedDisplay}
                  />
                ) : (
                  <div
                    className={
                      kind === 'true_false'
                        ? 'grid grid-cols-2 gap-2.5'
                        : 'grid grid-cols-1 gap-2'
                    }
                  >
                    {(kind === 'true_false' && (!q.choices || q.choices.length < 2)
                      ? ['True', 'False']
                      : q.choices
                    ).map((choice, cIdx) => {
                      const picked = choiceAnswers[q.id];
                      const isSelected = picked === cIdx;
                      const isAnswer = cIdx === q.correctIndex;

                      let borderStyle =
                        'border-stone-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-blue-600 dark:hover:border-blue-500';

                      if (!submitted && isSelected) {
                        borderStyle =
                          'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40';
                      } else if (submitted && isAnswer) {
                        borderStyle =
                          'border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
                      } else if (submitted && isSelected && !isAnswer) {
                        borderStyle =
                          'border-red-600 dark:border-red-500 bg-red-50 dark:bg-red-950/40';
                      }

                      const letter = String.fromCharCode(65 + cIdx);
                      return (
                        <button
                          key={cIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setChoiceAnswers((prev) => ({ ...prev, [q.id]: cIdx }))
                          }
                          className={`w-full min-h-[46px] text-left px-4 py-3 rounded-xl border text-sm sm:text-base font-medium transition-colors flex items-start sm:items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${borderStyle}`}
                        >
                          <span className="min-w-0 flex-1 flex items-baseline gap-2 text-slate-900 dark:text-neutral-100 break-words leading-relaxed">
                            {kind !== 'true_false' && (
                              <span className="font-bold shrink-0">{letter}.</span>
                            )}
                            <span className="min-w-0 flex-1">
                              <MathInline text={choice} />
                            </span>
                          </span>
                          {submitted && isAnswer && (
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                              Correct
                            </span>
                          )}
                          {submitted && isSelected && !isAnswer && (
                            <span className="text-xs font-semibold text-red-700 dark:text-red-400 shrink-0">
                              Your Choice
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {submitted && (
                  <div className="rounded-xl bg-[#FAF9F6] dark:bg-neutral-950 border border-stone-200 dark:border-neutral-800 p-3.5 text-sm sm:text-base text-slate-700 dark:text-neutral-300 leading-relaxed font-lesson">
                    <span className="font-sans font-semibold text-slate-900 dark:text-neutral-100">
                      Explanation:{' '}
                    </span>
                    <MathInline text={q.explanation} />
                  </div>
                )}
              </Card>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            {!submitted ? (
              <Button
                type="submit"
                size="lg"
                className="w-full sm:w-auto"
                data-sound="none"
                loading={saving}
                disabled={answeredCount < questions.length}
              >
                {answeredCount < questions.length
                  ? `Answer all questions (${answeredCount}/${questions.length})`
                  : 'Submit Quiz'}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  icon={<RotateCcw className="h-4 w-4" />}
                  onClick={handleRetake}
                >
                  Retake Full Quiz
                </Button>
                {missedCount > 0 && (
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleRetryMissedOnly}
                  >
                    Retry {missedCount} Missed Only
                  </Button>
                )}
              </>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
