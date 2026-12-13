import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookMarked,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  SAMPLE_REVIEWER_STUDY_SETS,
  SEED_PHYSICS_MATERIALS,
} from '../../data/seedMaterials';
import { extractDocumentApi, generateStudySetApi } from '../../lib/api';
import { createMaterialImagePreview, isImageFile } from '../../lib/imagePreview';
import {
  deleteStudyMaterial,
  saveStudyMaterial,
  saveStudySet,
} from '../../lib/studyService';
import type {
  MaterialSourceType,
  PhysicsCourse,
  StudyMaterial,
  StudySet,
} from '../../types';
import { AlertBanner } from '../ui/AlertBanner';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EquationKeyboard } from '../ui/EquationKeyboard';
import { CourseDropdown, type CourseDropdownOption } from '../ui/CourseDropdown';
import { Input, Textarea } from '../ui/Input';
import { ReviewerSheet } from './ReviewerSheet';

interface MaterialsTabProps {
  materials: StudyMaterial[];
  studySets?: StudySet[];
  onGeneratedSet: (setId: string, targetTab?: 'flashcards' | 'quiz' | 'reviewer') => void;
}

type GenerateFocus =
  | 'all'
  | 'full_reviewer'
  | 'full_flashcards'
  | 'flashcards'
  | 'reviewer'
  | 'quiz'
  | 'full_quiz';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const MaterialsTab: React.FC<MaterialsTabProps> = ({
  materials,
  studySets = [],
  onGeneratedSet,
}) => {
  const { user, profile, toggleChecklistItem } = useAuth();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pasteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [pasteKeyboardOpen, setPasteKeyboardOpen] = useState(false);

  const [inputMode, setInputMode] = useState<'file' | 'text'>(
    searchParams.get('mode') === 'text' ? 'text' : 'file'
  );
  const sourceHint = searchParams.get('source');

  useEffect(() => {
    setInputMode(searchParams.get('mode') === 'text' ? 'text' : 'file');
  }, [searchParams]);

  const sourceHintLabel =
    sourceHint === 'pdf'
      ? 'Selected: PDF Document (.pdf)'
      : sourceHint === 'pptx'
      ? 'Selected: PowerPoint Deck (.pptx)'
      : sourceHint === 'docx'
      ? 'Selected: Word Document (.docx)'
      : sourceHint === 'image'
      ? 'Selected: Photo of Notes (.png, .jpg, .webp)'
      : null;

  const [title, setTitle] = useState('');
  const [course, setCourse] = useState<PhysicsCourse>(profile?.course || 'Physics 1');
  const [pastedText, setPastedText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localImagePreviewUrl, setLocalImagePreviewUrl] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [generateFocus, setGenerateFocus] = useState<GenerateFocus>('all');

  const [extracting, setExtracting] = useState(false);
  const [creatingDirectFlashcards, setCreatingDirectFlashcards] = useState(false);
  const [creatingDirectQuiz, setCreatingDirectQuiz] = useState(false);
  const [creatingDirectReviewer, setCreatingDirectReviewer] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [generatingFlashcardsId, setGeneratingFlashcardsId] = useState<string | null>(null);
  const [generatingQuizId, setGeneratingQuizId] = useState<string | null>(null);
  const [generatingReviewerId, setGeneratingReviewerId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [courseFilter, setCourseFilter] = useState<'All' | PhysicsCourse>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showOcrById, setShowOcrById] = useState<Record<string, boolean>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const applySelectedFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('File exceeds the 10 MB size limit. Please choose a smaller file.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const baseName = file.name.replace(/\.[^.]+$/, '');
      setTitle(baseName.slice(0, 120));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applySelectedFile(e.target.files?.[0] || null);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0] || null;
    if (file) {
      applySelectedFile(file);
    }
  };

  const extractAndSaveCurrentInput = async (): Promise<{
    materialId: string;
    title: string;
    course: PhysicsCourse;
    extractedText: string;
  } | null> => {
    if (!user) return null;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please enter a title for your study material.');
      return null;
    }

    let extractedText = '';
    let sourceType: MaterialSourceType = 'text';
    let previewImageUrl: string | undefined;

    if (inputMode === 'file') {
      if (!selectedFile) {
        setErrorMsg('Please select a photo, PDF, PPTX, DOCX, or TXT file.');
        return null;
      }
      const [result, preview] = await Promise.all([
        extractDocumentApi(selectedFile),
        isImageFile(selectedFile)
          ? createMaterialImagePreview(selectedFile)
          : Promise.resolve(undefined),
      ]);
      extractedText = result.extractedText;
      sourceType = result.sourceType;
      previewImageUrl = preview;
    } else {
      if (pastedText.trim().length < 20) {
        setErrorMsg('Please paste at least 20 characters of text or notes.');
        return null;
      }
      extractedText = pastedText.trim();
      sourceType = 'text';
    }

    const materialId = await saveStudyMaterial({
      userId: user.uid,
      title: cleanTitle,
      course,
      sourceType,
      extractedText,
      previewImageUrl,
    });

    void toggleChecklistItem('upload_material', true).catch(() => undefined);
    setTitle('');
    setPastedText('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    return { materialId, title: cleanTitle, course, extractedText };
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setExtracting(true);
    try {
      const saved = await extractAndSaveCurrentInput();
      if (saved) {
        setStatusMsg(
          `Saved "${saved.title}"! Tap "Full Reviewer", "Full Flashcards", "Full Quiz", or "Study Set" below.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save material.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveAndLaunchFullFlashcards = async () => {
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatingDirectFlashcards(true);
    try {
      const saved = await extractAndSaveCurrentInput();
      if (!saved) {
        setCreatingDirectFlashcards(false);
        return;
      }
      const generated = await generateStudySetApi({
        title: saved.title,
        course: saved.course,
        extractedText: saved.extractedText,
        focus: 'full_flashcards',
        cardCount: 35,
      });
      const setId = await saveStudySet({
        userId: user.uid,
        materialId: saved.materialId,
        title: `${saved.title} · Full Flashcards`,
        course: saved.course,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });
      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      onGeneratedSet(setId, 'flashcards');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not build full flashcard set from this material.'
      );
    } finally {
      setCreatingDirectFlashcards(false);
    }
  };

  const handleSaveAndLaunchFullQuiz = async () => {
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatingDirectQuiz(true);
    try {
      const saved = await extractAndSaveCurrentInput();
      if (!saved) {
        setCreatingDirectQuiz(false);
        return;
      }
      const generated = await generateStudySetApi({
        title: saved.title,
        course: saved.course,
        extractedText: saved.extractedText,
        focus: 'full_quiz',
        questionCount: 30,
      });
      const setId = await saveStudySet({
        userId: user.uid,
        materialId: saved.materialId,
        title: `${saved.title} · Full Quiz`,
        course: saved.course,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });
      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      onGeneratedSet(setId, 'quiz');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not build full quiz from this document.'
      );
    } finally {
      setCreatingDirectQuiz(false);
    }
  };

  const handleSaveAndLaunchFullReviewer = async () => {
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatingDirectReviewer(true);
    try {
      const saved = await extractAndSaveCurrentInput();
      if (!saved) {
        setCreatingDirectReviewer(false);
        return;
      }
      const generated = await generateStudySetApi({
        title: saved.title,
        course: saved.course,
        extractedText: saved.extractedText,
        focus: 'full_reviewer',
      });
      const setId = await saveStudySet({
        userId: user.uid,
        materialId: saved.materialId,
        title: `${saved.title} · Full Reviewer`,
        course: saved.course,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });
      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      onGeneratedSet(setId, 'reviewer');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not build full detailed reviewer from this material.'
      );
    } finally {
      setCreatingDirectReviewer(false);
    }
  };

  const handleLoadSeeds = async () => {
    if (!user) return;
    setSeeding(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const existingTitles = new Set(materials.map((m) => m.title));
      let added = 0;
      let firstMaterialId = '';
      for (const seed of SEED_PHYSICS_MATERIALS) {
        if (!existingTitles.has(seed.title)) {
          const matId = await saveStudyMaterial({
            userId: user.uid,
            title: seed.title,
            course: seed.course,
            sourceType: 'seed',
            extractedText: seed.extractedText,
          });
          if (!firstMaterialId) firstMaterialId = matId;
          added += 1;
        }
      }

      const existingSetTitles = new Set(studySets.map((s) => s.title));
      let addedSets = 0;
      for (const sampleSet of SAMPLE_REVIEWER_STUDY_SETS) {
        if (!existingSetTitles.has(sampleSet.title)) {
          await saveStudySet({
            userId: user.uid,
            materialId: firstMaterialId || 'seed_physics_2_reviewer',
            title: sampleSet.title,
            course: sampleSet.course,
            reviewerSummary: sampleSet.reviewerSummary,
            flashcards: sampleSet.flashcards,
            quizQuestions: sampleSet.quizQuestions,
          });
          addedSets += 1;
        }
      }

      if (added > 0 || addedSets > 0) {
        void toggleChecklistItem('upload_material', true).catch(() => undefined);
        setStatusMsg(
          `Loaded ${added} PDF-style Sample Physics Reviewers (Physics 1, 2 & 3) and ${addedSets} ready-to-study reviewer set.`
        );
      } else {
        setStatusMsg('Sample Physics reviewers are already in your library.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add sample materials.');
    } finally {
      setSeeding(false);
    }
  };

  const handleGenerateStudySet = async (mat: StudyMaterial, focusOverride?: GenerateFocus) => {
    if (!user) return;
    const activeFocus = focusOverride || generateFocus;
    const isFullQuiz = activeFocus === 'full_quiz';
    const isFullFlashcards = activeFocus === 'full_flashcards';
    const isFullReviewer = activeFocus === 'full_reviewer';
    const isReviewerTarget = isFullReviewer || activeFocus === 'reviewer';

    setErrorMsg(null);
    setStatusMsg(null);
    if (isFullQuiz) {
      setGeneratingQuizId(mat.id);
    } else if (isFullFlashcards) {
      setGeneratingFlashcardsId(mat.id);
    } else if (isFullReviewer) {
      setGeneratingReviewerId(mat.id);
    } else {
      setGeneratingId(mat.id);
    }

    try {
      const generated = await generateStudySetApi({
        title: mat.title,
        course: mat.course,
        extractedText: mat.extractedText,
        focus: activeFocus,
        ...(isFullQuiz ? { questionCount: 30 } : {}),
        ...(isFullFlashcards ? { cardCount: 35 } : {}),
      });

      const titleSuffix = isFullQuiz
        ? ' · Full Quiz'
        : isFullFlashcards
        ? ' · Full Flashcards'
        : isFullReviewer
        ? ' · Full Reviewer'
        : '';

      const setId = await saveStudySet({
        userId: user.uid,
        materialId: mat.id,
        title: `${mat.title}${titleSuffix}`,
        course: mat.course,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });

      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      onGeneratedSet(
        setId,
        isFullQuiz || activeFocus === 'quiz'
          ? 'quiz'
          : isReviewerTarget
          ? 'reviewer'
          : 'flashcards'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate study set.');
    } finally {
      setGeneratingId(null);
      setGeneratingFlashcardsId(null);
      setGeneratingQuizId(null);
      setGeneratingReviewerId(null);
    }
  };

  const filteredMaterials =
    courseFilter === 'All' ? materials : materials.filter((m) => m.course === courseFilter);
  const uploadBusy =
    extracting || creatingDirectFlashcards || creatingDirectQuiz || creatingDirectReviewer;

  return (
    <div className="space-y-6">
      {statusMsg && (
        <AlertBanner tone="success" title="Study Material Ready">
          {statusMsg}
        </AlertBanner>
      )}
      {errorMsg && (
        <AlertBanner tone="error" title="Upload Notice">
          {errorMsg}
        </AlertBanner>
      )}

      {/* Upload / Paste Card */}
      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
              Add Study Material
            </h2>
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              Upload photos of notes, PDFs, PPTX, DOCX, TXT/MD/CSV, or paste text (max 10 MB). Do not upload personal info.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            icon={<BookMarked className="h-4 w-4" />}
            loading={seeding}
            onClick={() => {
              void handleLoadSeeds();
            }}
          >
            Load Sample Physics Reviewers
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-800 w-full sm:max-w-xs">
          <button
            type="button"
            onClick={() => setInputMode('file')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              inputMode === 'file'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400'
            }`}
          >
            Upload Image / File
          </button>
          <button
            type="button"
            onClick={() => setInputMode('text')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              inputMode === 'text'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400'
            }`}
          >
            Paste Text
          </button>
        </div>

        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Input
                label="Material Title"
                placeholder="e.g., Week 3 Projectile Motion Notes"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                required
              />
            </div>
            <CourseDropdown
              variant="field"
              label="Course"
              value={course}
              onChange={(val) => setCourse(val)}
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

          {inputMode === 'file' ? (
            <div className="space-y-3">
              <label
                htmlFor="material-file-upload"
                className="block text-sm font-medium text-slate-800 dark:text-neutral-200"
              >
                Upload Photo / Image or Document (.png, .jpg, .webp, .pdf, .pptx, .docx, .txt, .md, .csv)
              </label>

              <input
                ref={fileInputRef}
                id="material-file-upload"
                type="file"
                accept=".pdf,.pptx,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="sr-only"
              />

              {localImagePreviewUrl && selectedFile ? (
                <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-[#FAF9F6] dark:bg-neutral-950 p-3 sm:p-4 space-y-3">
                  <div className="relative rounded-xl overflow-hidden bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-800 flex items-center justify-center">
                    <img
                      src={localImagePreviewUrl}
                      alt={selectedFile.name}
                      className="max-h-80 w-auto max-w-full object-contain mx-auto"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ImageIcon className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-neutral-200 truncate">
                        {selectedFile.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums shrink-0">
                        ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Change Image
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Remove selected image"
                        icon={<X className="h-4 w-4" />}
                        onClick={clearSelectedFile}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              ) : selectedFile ? (
                <div className="rounded-2xl border border-stone-200 dark:border-neutral-800 bg-[#FAF9F6] dark:bg-neutral-950 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-neutral-100 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                        {(selectedFile.size / 1024).toFixed(1)} KB · Ready to extract
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Change File
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Remove selected file"
                      icon={<X className="h-4 w-4" />}
                      onClick={clearSelectedFile}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDropFile}
                  className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer ${
                    isDraggingFile
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-stone-300 dark:border-neutral-700 bg-[#FAF9F6] dark:bg-neutral-950 hover:border-blue-500 dark:hover:border-blue-500'
                  }`}
                >
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mb-3">
                    <ImageIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  {sourceHintLabel && (
                    <p className="text-xs font-bold text-blue-700 dark:text-sky-400 mb-1.5">
                      {sourceHintLabel}
                    </p>
                  )}
                  <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                    Click to choose an image or document, or drag &amp; drop here
                  </p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1">
                    Images (PNG, JPG, WebP) show a live visual preview · Also supports PDF, DOCX, PPTX, TXT, MD, CSV
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <Textarea
                ref={pasteTextareaRef}
                label="Study Notes / Document Text"
                placeholder="Paste your lecture notes, reviewer text, or formulas here..."
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                rows={6}
              />
              <EquationKeyboard
                targetRef={pasteTextareaRef}
                value={pastedText}
                onChange={setPastedText}
                open={pasteKeyboardOpen}
                onToggleOpen={() => setPasteKeyboardOpen((o) => !o)}
                fieldLabel="Study Notes"
                compact
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              loading={extracting}
              disabled={uploadBusy && !extracting}
              icon={inputMode === 'file' ? <FileUp className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            >
              {extracting ? 'Saving Material...' : 'Extract & Save Material'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={creatingDirectReviewer}
              disabled={uploadBusy && !creatingDirectReviewer}
              icon={<BookMarked className="h-4 w-4" />}
              onClick={() => {
                void handleSaveAndLaunchFullReviewer();
              }}
            >
              {creatingDirectReviewer
                ? 'Building Full Reviewer...'
                : 'Extract & Open Full Reviewer'}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={creatingDirectFlashcards}
              disabled={uploadBusy && !creatingDirectFlashcards}
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => {
                void handleSaveAndLaunchFullFlashcards();
              }}
            >
              {creatingDirectFlashcards
                ? 'Building Full Flashcards...'
                : 'Extract & Start Full Flashcards'}
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={creatingDirectQuiz}
              disabled={uploadBusy && !creatingDirectQuiz}
              icon={<ClipboardCheck className="h-4 w-4" />}
              onClick={() => {
                void handleSaveAndLaunchFullQuiz();
              }}
            >
              {creatingDirectQuiz ? 'Building Full Quiz...' : 'Extract & Start Full Quiz'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Saved Materials List */}
      <div className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
              Your Study Materials ({filteredMaterials.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Generate a full detailed reviewer, a 35-card flashcard deck, a 30-item quiz, or a complete study set from any uploaded photo, PDF, document, or note.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3 min-w-0 w-full xl:w-auto">
            <div className="w-full sm:w-72">
              <CourseDropdown
                variant="field"
                icon={<Sparkles className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                label="What to generate"
                align="right"
                value={generateFocus}
                onChange={(val) => setGenerateFocus(val)}
                options={
                  [
                    {
                      value: 'all',
                      label: 'Complete Study Set',
                      subtitle: 'Full Reviewer, 20 Flashcards & 20 Quiz Items',
                    },
                    {
                      value: 'full_reviewer',
                      label: 'Full Detailed Reviewer',
                      subtitle: 'Complete PDF-style study guide',
                    },
                    {
                      value: 'full_flashcards',
                      label: 'Full Flashcards',
                      count: 35,
                      subtitle: '35-card active-recall deck',
                    },
                    {
                      value: 'full_quiz',
                      label: 'Full Mixed Quiz',
                      count: 30,
                      subtitle: '30 MCQ, True/False & Short Answer items',
                    },
                    {
                      value: 'flashcards',
                      label: 'Flashcards Focus',
                      count: 25,
                      subtitle: '25 targeted concept & formula cards',
                    },
                    {
                      value: 'reviewer',
                      label: 'Detailed Reviewer Focus',
                      subtitle: 'Structured summary & key equations',
                    },
                    {
                      value: 'quiz',
                      label: 'Mixed Quiz Focus',
                      count: 25,
                      subtitle: '25 practice test questions',
                    },
                  ] as CourseDropdownOption<GenerateFocus>[]
                }
              />
            </div>

            <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-800 w-full sm:w-auto">
              {(['All', 'Physics 1', 'Physics 2', 'Physics 3'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setCourseFilter(filter)}
                  className={`px-2 sm:px-3 min-h-[38px] rounded-lg text-[11px] sm:text-xs font-semibold transition-colors text-center leading-tight cursor-pointer ${
                    courseFilter === filter
                      ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                      : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredMaterials.length === 0 ? (
          <Card className="text-center py-10 space-y-3">
            <p className="text-base font-semibold text-slate-900 dark:text-neutral-100">
              No Study Materials yet
            </p>
            <p className="text-sm text-slate-600 dark:text-neutral-400 max-w-md mx-auto">
              Upload a photo of your notes, PDF, PPTX, DOCX, paste text above, or click Load Sample Physics Reviewers to preview PDF-style handouts right away.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredMaterials.map((mat) => {
              const isExpanded = expandedId === mat.id;
              const isGenerating = generatingId === mat.id;
              const isGeneratingFlashcards = generatingFlashcardsId === mat.id;
              const isGeneratingQuiz = generatingQuizId === mat.id;
              const isGeneratingReviewer = generatingReviewerId === mat.id;
              const busyElsewhere =
                (generatingId !== null && !isGenerating) ||
                (generatingFlashcardsId !== null && !isGeneratingFlashcards) ||
                (generatingQuizId !== null && !isGeneratingQuiz) ||
                (generatingReviewerId !== null && !isGeneratingReviewer);
              const showOcrText = Boolean(showOcrById[mat.id]);

              return (
                <Card key={mat.id} className="space-y-3.5">
                  <div className="flex flex-col min-[460px]:flex-row min-[460px]:items-start justify-between gap-2.5 min-w-0">
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1 w-full">
                      {mat.previewImageUrl && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : mat.id)}
                          aria-label={`View image for ${mat.title}`}
                          className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl overflow-hidden border border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={mat.previewImageUrl}
                            alt={mat.title}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <div className="space-y-1 min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-neutral-100 line-clamp-2 break-words">
                          {mat.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums break-words">
                          {mat.course} · {mat.sourceType.toUpperCase()}
                          {mat.previewImageUrl
                            ? ' · Image Saved'
                            : ` · ${mat.extractedText.length.toLocaleString()} characters`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1 shrink-0 self-end min-[460px]:self-start">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="px-2.5 sm:px-3"
                        icon={isExpanded ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        onClick={() => setExpandedId(isExpanded ? null : mat.id)}
                      >
                        {isExpanded
                          ? 'Hide'
                          : mat.previewImageUrl
                          ? 'View Image'
                          : 'Preview'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="px-2.5"
                        aria-label={`Delete ${mat.title}`}
                        icon={<Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />}
                        onClick={() => {
                          void deleteStudyMaterial(mat.id).catch((err) => {
                            setErrorMsg(
                              err instanceof Error ? err.message : 'Failed to delete material.'
                            );
                          });
                        }}
                      >
                        <span className="hidden sm:inline">Delete</span>
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-stone-200/75 dark:border-neutral-800/80">
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full sm:w-auto"
                      loading={isGeneratingReviewer}
                      disabled={
                        busyElsewhere || isGenerating || isGeneratingFlashcards || isGeneratingQuiz
                      }
                      icon={<BookMarked className="h-4 w-4" />}
                      onClick={() => {
                        void handleGenerateStudySet(mat, 'full_reviewer');
                      }}
                    >
                      {isGeneratingReviewer ? 'Writing Reviewer...' : 'Full Reviewer'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full sm:w-auto"
                      loading={isGeneratingFlashcards}
                      disabled={
                        busyElsewhere || isGenerating || isGeneratingQuiz || isGeneratingReviewer
                      }
                      icon={<Sparkles className="h-4 w-4" />}
                      onClick={() => {
                        void handleGenerateStudySet(mat, 'full_flashcards');
                      }}
                    >
                      {isGeneratingFlashcards ? 'Building Deck...' : 'Full Flashcards'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full sm:w-auto"
                      loading={isGeneratingQuiz}
                      disabled={
                        busyElsewhere || isGenerating || isGeneratingFlashcards || isGeneratingReviewer
                      }
                      icon={<ClipboardCheck className="h-4 w-4" />}
                      onClick={() => {
                        void handleGenerateStudySet(mat, 'full_quiz');
                      }}
                    >
                      {isGeneratingQuiz ? 'Building Quiz...' : 'Full Quiz'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full sm:w-auto"
                      loading={isGenerating}
                      disabled={
                        busyElsewhere ||
                        isGeneratingFlashcards ||
                        isGeneratingQuiz ||
                        isGeneratingReviewer
                      }
                      icon={<Layers className="h-4 w-4" />}
                      onClick={() => {
                        void handleGenerateStudySet(mat);
                      }}
                    >
                      {isGenerating ? 'Generating...' : 'Study Set'}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3">
                      {mat.previewImageUrl && (
                        <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-[#FAF9F6] dark:bg-neutral-950 p-3 space-y-2.5">
                          <img
                            src={mat.previewImageUrl}
                            alt={mat.title}
                            className="max-h-[420px] w-auto max-w-full rounded-lg object-contain mx-auto"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setShowOcrById((prev) => ({
                                  ...prev,
                                  [mat.id]: !prev[mat.id],
                                }))
                              }
                              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              {showOcrText ? 'Hide Extracted Notes' : 'Show Extracted Notes'}
                            </button>
                          </div>
                        </div>
                      )}

                      {(!mat.previewImageUrl || showOcrText) && (
                        <div className="max-h-[540px] overflow-y-auto pt-1">
                          <ReviewerSheet
                            title={mat.title}
                            course={mat.course}
                            content={mat.extractedText}
                            embedded
                          />
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
