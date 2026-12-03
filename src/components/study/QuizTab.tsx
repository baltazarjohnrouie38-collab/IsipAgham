import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { extractDocumentApi, generateStudySetApi } from '../../lib/api';
import { createMaterialImagePreview, isImageFile } from '../../lib/imagePreview';
import { triggerIosIsland } from '../../lib/iosEffects';
import { playUiSound } from '../../lib/sound';
import {
  saveQuizAttempt,
  saveStudyMaterial,
  saveStudySet,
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
import { Input, Select, Textarea } from '../ui/Input';
import { MathInline } from '../ui/MathText';

interface QuizTabProps {
  studySets: StudySet[];
  materials?: StudyMaterial[];
  selectedSetId: string | null;
  onSelectSet: (id: string) => void;
  onGoToMaterials: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
type QuestionCountOption = 10 | 15 | 20 | 25;
type BuilderSourceMode = 'saved' | 'file' | 'text';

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
  const activeSet = studySets.find((s) => s.id === selectedSetId) || studySets[0] || null;

  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastXp, setLastXp] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [questionFilter, setQuestionFilter] = useState<'all' | 'unanswered' | 'missed'>('all');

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
  const [questionCount, setQuestionCount] = useState<QuestionCountOption>(20);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [builderStatus, setBuilderStatus] = useState<string | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      await awardXp(xpEarned);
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

  return (
    <div className="space-y-6">
      {/* Top Quiz Selector + New Full Quiz Toggle */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-md">
            {activeSet ? (
              <Select
                label="Active Quiz"
                value={activeSet.id}
                onChange={(e) => onSelectSet(e.target.value)}
              >
                {studySets.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.title} ({set.quizQuestions.length} items · {set.course})
                  </option>
                ))}
              </Select>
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

          <div className="flex flex-wrap items-center gap-3">
            {activeSet && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 tabular-nums">
                {questions.length} mixed questions · {answeredCount} answered
              </p>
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
              <div className="flex items-center gap-1.5">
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

            <div className="w-full sm:w-48 shrink-0">
              <Select
                label="Quiz Length"
                value={String(questionCount)}
                onChange={(e) => setQuestionCount(Number(e.target.value) as QuestionCountOption)}
              >
                <option value="10">10 Questions (Quick)</option>
                <option value="15">15 Questions (Full Quiz)</option>
                <option value="20">20 Questions (Comprehensive)</option>
                <option value="25">25 Questions (Exam Mode)</option>
              </Select>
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
                <Select
                  label="Choose Uploaded PDF / Document / Notes"
                  value={selectedMaterialId}
                  onChange={(e) => setSelectedMaterialId(e.target.value)}
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.sourceType.toUpperCase()} · {m.course})
                    </option>
                  ))}
                </Select>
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
                  <Select
                    label="Course Tag"
                    value={uploadCourse}
                    onChange={(e) => setUploadCourse(e.target.value as PhysicsCourse)}
                  >
                    <option value="Physics 1">Physics 1</option>
                    <option value="Physics 2">Physics 2</option>
                    <option value="Physics 3">Physics 3</option>
                  </Select>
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
                  <Textarea
                    label="Paste Text / Notes / Reading Passage"
                    placeholder="Paste your PDF text, lecture notes, or study guide here..."
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    rows={5}
                  />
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
                  <div className="space-y-2">
                    <input
                      type="text"
                      disabled={submitted}
                      value={textAnswers[q.id] || ''}
                      onChange={(e) =>
                        setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Type your answer (include SI units if numerical)..."
                      aria-label={`Answer for question ${idx + 1}`}
                      className={`w-full min-h-[46px] rounded-xl border px-4 py-2.5 text-base text-slate-900 dark:text-neutral-100 bg-white dark:bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        submitted
                          ? isCorrect
                            ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30'
                            : 'border-red-500 bg-red-50/40 dark:bg-red-950/30'
                          : 'border-stone-300 dark:border-neutral-700'
                      }`}
                    />
                    {submitted && !isCorrect && expectedDisplay && (
                      <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        Expected answer: <MathInline text={expectedDisplay} />
                      </p>
                    )}
                  </div>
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
                          className={`w-full min-h-[46px] text-left px-4 py-3 rounded-xl border text-sm sm:text-base font-medium transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${borderStyle}`}
                        >
                          <span className="min-w-0 flex-1 text-slate-900 dark:text-neutral-100 break-words">
                            {kind !== 'true_false' && (
                              <span className="font-bold mr-2">{letter}.</span>
                            )}
                            <MathInline text={choice} />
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
