import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookMarked,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  FileUp,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  RotateCw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  NATURAL_VOICE_OPTIONS,
  useSpeech,
  type SpeechFilterMode,
} from '../../hooks/useSpeech';
import {
  extractDocumentApi,
  generateStudySetApi,
  type NaturalVoiceName,
} from '../../lib/api';
import { createMaterialImagePreview, isImageFile } from '../../lib/imagePreview';
import { triggerIosIsland } from '../../lib/iosEffects';
import { playUiSound } from '../../lib/sound';
import {
  computeNextSM2Review,
  deleteStudySet,
  formatSM2IntervalLabel,
  isStrugglingCard,
  renameStudySet,
  saveStudyMaterial,
  saveStudySession,
  saveStudySet,
  sortFlashcardsBySM2Priority,
  updateStudySetFlashcards,
  updateStudySetReviewerSummary,
} from '../../lib/studyService';
import type {
  FlashcardItem,
  MaterialSourceType,
  PhysicsCourse,
  SM2Rating,
  StudyMaterial,
  StudySet,
} from '../../types';
import { AlertBanner } from '../ui/AlertBanner';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EquationKeyboard } from '../ui/EquationKeyboard';
import { Input, Select, Textarea } from '../ui/Input';
import { MathText } from '../ui/MathText';
import { ReviewerSheet } from './ReviewerSheet';
import { Sm2ScheduleSummary } from './Sm2ScheduleSummary';

interface FlashcardsTabProps {
  studySets: StudySet[];
  materials?: StudyMaterial[];
  selectedSetId: string | null;
  onSelectSet: (id: string) => void;
  onGoToMaterials: () => void;
  onStartQuiz: (setId: string) => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
type CardCountOption = 20 | 30 | 35 | 40 | 50;
type BuilderSourceMode = 'saved' | 'file' | 'text';

interface CrossDeckCard {
  key: string;
  setId: string;
  setTitle: string;
  course: string;
  card: FlashcardItem;
}

function makeCardKey(setId: string, cardId: string): string {
  return `${setId}::${cardId}`;
}

const COURSE_BANNER: Record<string, string> = {
  'Physics 1': 'bg-blue-700',
  'Physics 2': 'bg-amber-600',
  'Physics 3': 'bg-sky-600',
};

const SM2_BUTTONS: Array<{
  rating: SM2Rating;
  label: string;
  xp: number;
  style: string;
}> = [
  {
    rating: 'again',
    label: 'Again',
    xp: 2,
    style:
      'border-red-300 text-red-700 bg-red-50/70 hover:bg-red-100 dark:border-red-900 dark:text-red-300 dark:bg-red-950/40 dark:hover:bg-red-950/70',
  },
  {
    rating: 'hard',
    label: 'Hard',
    xp: 4,
    style:
      'border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100 dark:border-amber-900 dark:text-amber-300 dark:bg-amber-950/40 dark:hover:bg-amber-950/70',
  },
  {
    rating: 'good',
    label: 'Good',
    xp: 5,
    style:
      'border-blue-600 text-white bg-blue-700 hover:bg-blue-800 dark:border-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500',
  },
  {
    rating: 'easy',
    label: 'Easy',
    xp: 6,
    style:
      'border-emerald-300 text-emerald-800 bg-emerald-50/80 hover:bg-emerald-100 dark:border-emerald-900 dark:text-emerald-300 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70',
  },
];

function getCardDifficultyBadge(card: FlashcardItem): {
  label: string;
  className: string;
  struggling: boolean;
} {
  const lapses = card.lapses ?? 0;
  const reps = card.repetitions ?? Math.max(0, (card.box || 1) - 1);
  if (card.lastRating === 'again' || (lapses > 0 && reps === 0)) {
    return {
      label: lapses > 1 ? `Struggling · Lapsed ×${lapses}` : 'Struggling · Needs Retry',
      className: 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900',
      struggling: true,
    };
  }
  if (isStrugglingCard(card)) {
    return {
      label: `Priority Review · EF ${(card.easeFactor || 2.5).toFixed(2)}`,
      className:
        'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-900',
      struggling: true,
    };
  }
  if (!card.lastReviewedAt) {
    return {
      label: 'New Card',
      className:
        'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900',
      struggling: false,
    };
  }
  if (card.nextReviewAt <= Date.now()) {
    return {
      label: 'Due Now',
      className:
        'text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-900',
      struggling: false,
    };
  }
  return {
    label: `Mastered · Reps ${reps}`,
    className:
      'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
    struggling: false,
  };
}

export const FlashcardsTab: React.FC<FlashcardsTabProps> = ({
  studySets,
  materials = [],
  selectedSetId,
  onSelectSet,
  onGoToMaterials,
  onStartQuiz,
}) => {
  const { user, profile, awardXp, toggleChecklistItem } = useAuth();
  const {
    supported: ttsSupported,
    speaking,
    loading: ttsLoading,
    speechError,
    rate,
    setRate,
    voice,
    setVoice,
    speak,
    stop,
  } = useSpeech();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'flashcards' | 'schedule' | 'reviewer' | 'sets'>(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'sets') return 'sets';
    if (viewParam === 'reviewer') return 'reviewer';
    if (viewParam === 'schedule') return 'schedule';
    return 'flashcards';
  });
  const [reviewAllDueMode, setReviewAllDueMode] = useState(false);
  const [smartPrioritySort, setSmartPrioritySort] = useState(true);
  const [expandingReviewer, setExpandingReviewer] = useState(false);
  const [copiedReviewer, setCopiedReviewer] = useState(false);
  const [reviewerOverrideById, setReviewerOverrideById] = useState<Record<string, string>>({});
  const [reviewerFeedback, setReviewerFeedback] = useState<string | null>(null);
  const [reviewerError, setReviewerError] = useState<string | null>(null);
  const pendingJumpKeyRef = useRef<string | null>(null);

  const [sessionQueueKeys, setSessionQueueKeys] = useState<string[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dueOnlyInSet, setDueOnlyInSet] = useState(false);
  const lastHandledCardJumpRef = useRef<string | null>(null);

  useEffect(() => {
    const viewParam = searchParams.get('view');
    const cardIdParam = searchParams.get('cardId');
    const setIdParam = searchParams.get('setId');

    if (cardIdParam && (setIdParam || selectedSetId)) {
      const targetSetId = setIdParam || selectedSetId!;
      const targetKey = makeCardKey(targetSetId, cardIdParam);
      if (lastHandledCardJumpRef.current !== targetKey) {
        lastHandledCardJumpRef.current = targetKey;
        setReviewAllDueMode(false);
        setDueOnlyInSet(false);
        setViewMode('flashcards');
        const idx = sessionQueueKeys.indexOf(targetKey);
        if (idx >= 0) {
          setCardIndex(idx);
          setFlipped(false);
        } else {
          pendingJumpKeyRef.current = targetKey;
        }
      }
      return;
    }

    lastHandledCardJumpRef.current = null;
    if (viewParam === 'sets') {
      setReviewAllDueMode(false);
      setViewMode('sets');
    } else if (viewParam === 'reviewer') {
      setReviewAllDueMode(false);
      setViewMode('reviewer');
    } else if (viewParam === 'schedule') {
      setReviewAllDueMode(false);
      setViewMode('schedule');
    } else if (viewParam === 'flashcards') {
      setViewMode('flashcards');
    }
  }, [searchParams, selectedSetId, sessionQueueKeys]);
  const [showAllSets, setShowAllSets] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionReviewed, setSessionReviewed] = useState(0);

  // Set rename state
  const [renamingSet, setRenamingSet] = useState(false);
  const [setTitleDraft, setSetTitleDraft] = useState('');

  // Card add / edit state
  const [editingCardMode, setEditingCardMode] = useState<'none' | 'add' | 'edit'>('none');
  const [cardFrontDraft, setCardFrontDraft] = useState('');
  const [cardBackDraft, setCardBackDraft] = useState('');
  const [activeCardField, setActiveCardField] = useState<'front' | 'back'>('front');
  const [cardKeyboardOpen, setCardKeyboardOpen] = useState(true);
  const cardFrontRef = useRef<HTMLTextAreaElement | null>(null);
  const cardBackRef = useRef<HTMLTextAreaElement | null>(null);

  // Full Flashcard Set Generator state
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
  const [cardCount, setCardCount] = useState<CardCountOption>(35);
  const [generatingDeck, setGeneratingDeck] = useState(false);
  const [builderStatus, setBuilderStatus] = useState<string | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [showSourceImage, setShowSourceImage] = useState(false);
  const [builderKeyboardOpen, setBuilderKeyboardOpen] = useState(false);
  const builderFileInputRef = useRef<HTMLInputElement | null>(null);
  const builderTextRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (materials.length > 0 && !materials.some((m) => m.id === selectedMaterialId)) {
      setSelectedMaterialId(materials[0].id);
    }
  }, [materials, selectedMaterialId]);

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

  const activeSet = studySets.find((s) => s.id === selectedSetId) || studySets[0] || null;
  const activeSourceMaterial = activeSet
    ? materials.find((m) => m.id === activeSet.materialId) || null
    : null;

  useEffect(() => {
    setShowSourceImage(false);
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

  const handleGenerateFullFlashcards = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBuilderError(null);
    setBuilderStatus(null);
    setGeneratingDeck(true);

    try {
      let targetMaterialId = '';
      let targetTitle = '';
      let targetCourse: PhysicsCourse = uploadCourse;
      let targetText = '';

      if (sourceMode === 'saved') {
        const chosen = materials.find((m) => m.id === selectedMaterialId) || materials[0];
        if (!chosen) {
          setBuilderError('No saved material selected. Upload a file or paste text instead.');
          setGeneratingDeck(false);
          return;
        }
        targetMaterialId = chosen.id;
        targetTitle = chosen.title;
        targetCourse = chosen.course;
        targetText = chosen.extractedText;
      } else {
        const cleanTitle = uploadTitle.trim();
        if (!cleanTitle) {
          setBuilderError('Please enter a title for your document or flashcard deck.');
          setGeneratingDeck(false);
          return;
        }

        let sourceType: MaterialSourceType = 'text';
        let previewImageUrl: string | undefined;
        if (sourceMode === 'file') {
          if (!selectedFile) {
            setBuilderError('Please select a photo, PDF, DOCX, PPTX, TXT, MD, or CSV file.');
            setGeneratingDeck(false);
            return;
          }
          setBuilderStatus(`Reading content from "${selectedFile.name}"...`);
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
            setGeneratingDeck(false);
            return;
          }
          targetText = pastedText.trim();
          sourceType = 'text';
        }

        setBuilderStatus('Saving material to your library...');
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
        `Creating ${cardCount}-card Full Flashcard Set covering "${targetTitle}"...`
      );
      const generated = await generateStudySetApi({
        title: targetTitle,
        course: targetCourse,
        extractedText: targetText,
        focus: 'full_flashcards',
        cardCount,
      });

      const newSetId = await saveStudySet({
        userId: user.uid,
        materialId: targetMaterialId,
        title: `${targetTitle} · Full Flashcards`,
        course: targetCourse,
        reviewerSummary: generated.reviewerSummary,
        flashcards: generated.flashcards,
        quizQuestions: generated.quizQuestions,
      });

      void toggleChecklistItem('generate_flashcards', true).catch(() => undefined);
      setUploadTitle('');
      setPastedText('');
      setSelectedFile(null);
      if (builderFileInputRef.current) builderFileInputRef.current.value = '';
      setBuilderStatus(null);
      setBuilderOpen(false);
      setReviewAllDueMode(false);
      setViewMode('flashcards');
      onSelectSet(newSetId);
      triggerIosIsland({
        title: 'Full Flashcard Set Ready',
        subtitle: `${generated.flashcards.length} cards created`,
        tone: 'emerald',
      });
    } catch (err) {
      setBuilderStatus(null);
      setBuilderError(
        err instanceof Error ? err.message : 'Could not create full flashcard set from this document.'
      );
    } finally {
      setGeneratingDeck(false);
    }
  };

  const endOfTodayMs = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }, []);

  const allDueTodayCards: CrossDeckCard[] = useMemo(() => {
    const list: CrossDeckCard[] = [];
    for (const set of studySets) {
      for (const card of set.flashcards) {
        if (card.nextReviewAt <= endOfTodayMs || isStrugglingCard(card)) {
          list.push({
            key: makeCardKey(set.id, card.id),
            setId: set.id,
            setTitle: set.title,
            course: set.course,
            card,
          });
        }
      }
    }
    return sortFlashcardsBySM2Priority(list, Date.now(), endOfTodayMs);
  }, [studySets, endOfTodayMs]);

  const allStrugglingCount = useMemo(() => {
    let count = 0;
    for (const set of studySets) {
      for (const card of set.flashcards) {
        if (isStrugglingCard(card)) count += 1;
      }
    }
    return count;
  }, [studySets]);

  // Pool of candidate cards for the current mode
  const candidatePool: CrossDeckCard[] = useMemo(() => {
    if (!activeSet) return [];
    if (reviewAllDueMode) return allDueTodayCards;

    const base = (
      dueOnlyInSet
        ? activeSet.flashcards.filter(
            (c) => c.nextReviewAt <= endOfTodayMs || isStrugglingCard(c)
          )
        : activeSet.flashcards
    ).map((card) => ({
      key: makeCardKey(activeSet.id, card.id),
      setId: activeSet.id,
      setTitle: activeSet.title,
      course: activeSet.course,
      card,
    }));

    return smartPrioritySort
      ? sortFlashcardsBySM2Priority(base, Date.now(), endOfTodayMs)
      : base;
  }, [activeSet, reviewAllDueMode, allDueTodayCards, dueOnlyInSet, endOfTodayMs, smartPrioritySort]);

  const candidateByKey = useMemo(() => {
    const map = new Map<string, CrossDeckCard>();
    for (const item of candidatePool) {
      map.set(item.key, item);
    }
    // Also index all cards across studySets so a rated card stays visible in sessionQueueKeys
    for (const set of studySets) {
      for (const card of set.flashcards) {
        const key = makeCardKey(set.id, card.id);
        if (!map.has(key)) {
          map.set(key, {
            key,
            setId: set.id,
            setTitle: set.title,
            course: set.course,
            card,
          });
        }
      }
    }
    return map;
  }, [candidatePool, studySets]);

  const queueSignature = `${activeSet?.id || ''}|${reviewAllDueMode}|${dueOnlyInSet}|${smartPrioritySort}`;
  const lastSignatureRef = useRef<string>('');
  const candidatePoolRef = useRef<CrossDeckCard[]>(candidatePool);
  candidatePoolRef.current = candidatePool;

  // Rebuild priority-sorted session queue ONLY when context/mode/sort changes
  useEffect(() => {
    if (lastSignatureRef.current !== queueSignature) {
      lastSignatureRef.current = queueSignature;
      const keys = candidatePoolRef.current.map((c) => c.key);
      setSessionQueueKeys(keys);
      if (pendingJumpKeyRef.current) {
        const jumpIdx = keys.indexOf(pendingJumpKeyRef.current);
        setCardIndex(jumpIdx >= 0 ? jumpIdx : 0);
        pendingJumpKeyRef.current = null;
      } else {
        setCardIndex(0);
      }
      setFlipped(false);
      setFeedback(null);
      setErrorMsg(null);
      setSessionReviewed(0);
      setRenamingSet(false);
      setEditingCardMode('none');
      stop();
    }
  }, [queueSignature, stop]);

  // Keep sessionQueueKeys synced if cards are added/deleted in Firestore without resetting position
  useEffect(() => {
    const poolKeys = candidatePool.map((c) => c.key);
    setSessionQueueKeys((prev) => {
      if (prev.length === 0 && poolKeys.length > 0) {
        return poolKeys;
      }
      const existingAllKeys = new Set<string>();
      for (const set of studySets) {
        for (const card of set.flashcards) {
          existingAllKeys.add(makeCardKey(set.id, card.id));
        }
      }
      const filtered = prev.filter((k) => existingAllKeys.has(k));
      const seen = new Set(filtered);
      const added = poolKeys.filter((k) => !seen.has(k));
      if (added.length === 0 && filtered.length === prev.length) return prev;
      return [...filtered, ...added];
    });
  }, [candidatePool, studySets]);

  const renderFullFlashcardsBuilder = () => (
    <Card className="space-y-5 border-blue-200/80 dark:border-blue-800/60">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
              Full Document Flashcard Generator
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
              Creates a complete active-recall flashcard deck covering every concept, formula, and unit in your uploaded image, PDF, DOCX, PPTX, TXT, or pasted notes.
            </p>
          </div>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select
            label="Deck Size"
            value={String(cardCount)}
            onChange={(e) => setCardCount(Number(e.target.value) as CardCountOption)}
          >
            <option value="20">20 Cards (Standard)</option>
            <option value="30">30 Cards (Expanded)</option>
            <option value="35">35 Cards (Full Set)</option>
            <option value="40">40 Cards (Comprehensive)</option>
            <option value="50">50 Cards (Complete Mastery)</option>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-800 w-full sm:max-w-md">
        <button
          type="button"
          onClick={() => setSourceMode('saved')}
          className={`min-h-[40px] px-1.5 rounded-lg text-[11px] sm:text-sm font-semibold transition-colors leading-tight cursor-pointer ${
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
          className={`min-h-[40px] px-1.5 rounded-lg text-[11px] sm:text-sm font-semibold transition-colors leading-tight cursor-pointer ${
            sourceMode === 'file'
              ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
              : 'text-slate-600 dark:text-neutral-400'
          }`}
        >
          Upload File
        </button>
        <button
          type="button"
          onClick={() => setSourceMode('text')}
          className={`min-h-[40px] px-1.5 rounded-lg text-[11px] sm:text-sm font-semibold transition-colors leading-tight cursor-pointer ${
            sourceMode === 'text'
              ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
              : 'text-slate-600 dark:text-neutral-400'
          }`}
        >
          Paste Text
        </button>
      </div>

      {builderError && (
        <AlertBanner tone="error" title="Flashcard Generator Notice">
          {builderError}
        </AlertBanner>
      )}
      {builderStatus && (
        <AlertBanner tone="info" title="Building Full Flashcards">
          {builderStatus}
        </AlertBanner>
      )}

      <form onSubmit={handleGenerateFullFlashcards} className="space-y-4">
        {sourceMode === 'saved' ? (
          materials.length === 0 ? (
            <div className="rounded-xl bg-[#FAF9F6] dark:bg-neutral-950 border border-stone-200 dark:border-neutral-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-600 dark:text-neutral-400">
                No saved documents yet. Switch to &ldquo;Upload Image / Doc&rdquo; or &ldquo;Paste Text&rdquo; above, or load sample notes in Materials.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={onGoToMaterials}>
                Open Materials
              </Button>
            </div>
          ) : (
            <Select
              label="Choose Uploaded Image / PDF / Document / Notes"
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
                  label="Flashcard Deck / Material Title"
                  placeholder="e.g., Electrostatics Lecture Notes"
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
                  htmlFor="flashcards-builder-file"
                  className="block text-sm font-medium text-slate-800 dark:text-neutral-200"
                >
                  Upload Photo / Image (.png, .jpg, .webp) or Document (.pdf, .docx, .pptx, .txt, .md, .csv)
                </label>
                <input
                  ref={builderFileInputRef}
                  id="flashcards-builder-file"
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
                          if (builderFileInputRef.current) builderFileInputRef.current.value = '';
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
                  placeholder="Paste your lecture notes, reviewer text, or study guide here..."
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
            loading={generatingDeck}
            icon={
              sourceMode === 'file' ? (
                <FileUp className="h-4 w-4" />
              ) : sourceMode === 'text' ? (
                <FileText className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
          >
            {generatingDeck
              ? `Generating ${cardCount}-Card Deck...`
              : `Generate ${cardCount}-Card Full Flashcard Set`}
          </Button>
        )}
      </form>
    </Card>
  );

  if (!activeSet) {
    return (
      <div className="space-y-6">
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
              Create a Full Flashcard Set
            </h2>
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              Upload a photo of your notes, PDF, DOCX, PPTX, or paste text below to generate a complete 20–50 card SM-2 deck.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onGoToMaterials}>
            Go to Materials
          </Button>
        </Card>
        {renderFullFlashcardsBuilder()}
      </div>
    );
  }

  const orderedSessionCards: CrossDeckCard[] = sessionQueueKeys
    .map((k) => candidateByKey.get(k))
    .filter((item): item is CrossDeckCard => Boolean(item));

  const safeIndex =
    orderedSessionCards.length > 0 ? Math.min(cardIndex, orderedSessionCards.length - 1) : 0;
  const activeItem = orderedSessionCards[safeIndex];
  const dueInActiveSet = activeSet.flashcards.filter(
    (c) => c.nextReviewAt <= endOfTodayMs || isStrugglingCard(c)
  ).length;
  const strugglingInActiveSet = activeSet.flashcards.filter((c) => isStrugglingCard(c)).length;

  const handleListen = (text: string, mode: SpeechFilterMode = 'important') => {
    if (speaking || ttsLoading) {
      stop();
      return;
    }
    speak(text, { mode });
    void toggleChecklistItem('try_tts_darkmode', true).catch(() => undefined);
  };

  const handleBuildFullReviewerForActiveSet = async () => {
    if (!activeSet) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setReviewerError('You are offline right now. Reconnect to rebuild this reviewer.');
      return;
    }

    setExpandingReviewer(true);
    setErrorMsg(null);
    setFeedback(null);
    setReviewerError(null);
    setReviewerFeedback(null);
    try {
      const currentSummary = reviewerOverrideById[activeSet.id] || activeSet.reviewerSummary;
      const sourceText =
        activeSourceMaterial?.extractedText ||
        [
          `Topic: ${activeSet.title}`,
          currentSummary && !/^summary unavailable\.?$/i.test(currentSummary.trim())
            ? currentSummary
            : '',
          ...activeSet.flashcards.map((c) => `${c.front}\n${c.back}`),
        ]
          .filter(Boolean)
          .join('\n\n');

      if (sourceText.trim().length < 20) {
        setReviewerError('Not enough source notes found to build a Full Detailed Reviewer.');
        return;
      }

      const generated = await generateStudySetApi({
        title: activeSet.title,
        course: activeSet.course,
        extractedText: sourceText,
        focus: 'full_reviewer',
      });

      const nextSummary = generated.reviewerSummary.trim();
      setReviewerOverrideById((prev) => ({
        ...prev,
        [activeSet.id]: nextSummary,
      }));
      await updateStudySetReviewerSummary(activeSet.id, nextSummary);
      setReviewerFeedback(
        'Reviewer rebuilt with organized sections, formulas, variable guides, and worked examples.'
      );
    } catch (err) {
      setReviewerError(
        err instanceof Error ? err.message : 'Could not build Full Detailed Reviewer right now.'
      );
    } finally {
      setExpandingReviewer(false);
    }
  };

  const handleCopyReviewer = async () => {
    const summaryText = activeSet
      ? reviewerOverrideById[activeSet.id] || activeSet.reviewerSummary
      : '';
    if (!summaryText || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedReviewer(true);
      window.setTimeout(() => setCopiedReviewer(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRateCard = async (rating: SM2Rating) => {
    if (!user || !activeItem) return;
    const targetSet = studySets.find((s) => s.id === activeItem.setId);
    if (!targetSet) return;

    const btnMeta = SM2_BUTTONS.find((b) => b.rating === rating)!;
    const labelStr = formatSM2IntervalLabel(activeItem.card, rating);

    setSavingCard(true);
    setFeedback(null);
    setErrorMsg(null);
    stop();
    try {
      const sm2 = computeNextSM2Review(activeItem.card, rating);
      const updated = targetSet.flashcards.map((c) =>
        c.id === activeItem.card.id
          ? {
              ...c,
              box: sm2.nextBox,
              easeFactor: sm2.easeFactor,
              intervalDays: sm2.intervalDays,
              repetitions: sm2.repetitions,
              lapses: sm2.lapses,
              lastRating: sm2.lastRating,
              nextReviewAt: sm2.nextReviewAt,
              lastReviewedAt: Date.now(),
            }
          : c
      );

      await updateStudySetFlashcards(targetSet.id, updated);
      await awardXp(btnMeta.xp, { cardsReviewed: 1 });
      await saveStudySession({
        userId: user.uid,
        type: 'flashcard_review',
        durationSeconds: 15,
        cardsReviewed: 1,
        xpEarned: btnMeta.xp,
      });

      setSessionReviewed((n) => n + 1);

      // Update active session queue: re-queue struggling cards ("Again" / "Hard") soon so they get repeated!
      const ratedKey = activeItem.key;
      let nextQueue = [...sessionQueueKeys];
      let nextIdx = safeIndex + 1;

      if (rating === 'again') {
        // Re-insert 2 cards ahead (or at the end if queue is short) so the student immediately practices it again
        const insertAt = Math.min(nextQueue.length, safeIndex + 3);
        nextQueue.splice(insertAt, 0, ratedKey);
        if (nextIdx >= nextQueue.length) nextIdx = 0;
        setFeedback(
          `Rated Again — queued again in 2 cards for active recall (${labelStr} SM-2 interval) · +${btnMeta.xp} XP`
        );
      } else if (rating === 'hard') {
        // Reinforce once more ~4 cards later if not already pending ahead
        const hasPendingAhead = nextQueue.slice(safeIndex + 1).includes(ratedKey);
        if (!hasPendingAhead) {
          const insertAt = Math.min(nextQueue.length, safeIndex + 5);
          nextQueue.splice(insertAt, 0, ratedKey);
        }
        if (nextIdx >= nextQueue.length) nextIdx = 0;
        setFeedback(
          `Rated Hard — prioritized for follow-up review (${labelStr}) · +${btnMeta.xp} XP`
        );
      } else {
        // Good or Easy: remove any duplicate future retries of this card in the current session
        const head = nextQueue.slice(0, safeIndex + 1);
        const tail = nextQueue.slice(safeIndex + 1).filter((k) => k !== ratedKey);
        nextQueue = [...head, ...tail];
        if (reviewAllDueMode || dueOnlyInSet) {
          // Remove from due queue once mastered for today
          nextQueue.splice(safeIndex, 1);
          nextIdx = safeIndex < nextQueue.length ? safeIndex : 0;
        } else if (nextIdx >= nextQueue.length) {
          nextIdx = 0;
        }
        setFeedback(`Rated ${btnMeta.label} — next review in ${labelStr} · +${btnMeta.xp} XP`);
      }

      setSessionQueueKeys(nextQueue);
      setCardIndex(nextIdx);
      setFlipped(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save your flashcard rating. Please try again.'
      );
    } finally {
      setSavingCard(false);
    }
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = setTitleDraft.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    try {
      await renameStudySet(activeSet.id, trimmed);
      setRenamingSet(false);
      setFeedback(`Renamed study set to "${trimmed}".`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not rename study set. Please try again.'
      );
    }
  };

  const openAddCard = () => {
    setEditingCardMode('add');
    setCardFrontDraft('');
    setCardBackDraft('');
    setActiveCardField('front');
    setCardKeyboardOpen(true);
  };

  const openEditCard = () => {
    if (!activeItem) return;
    setEditingCardMode('edit');
    setCardFrontDraft(activeItem.card.front);
    setCardBackDraft(activeItem.card.back);
    setActiveCardField('front');
    setCardKeyboardOpen(true);
  };

  const handleSaveCardEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const front = cardFrontDraft.trim();
    const back = cardBackDraft.trim();
    if (!front || !back) return;

    const targetSet =
      editingCardMode === 'edit' && activeItem
        ? studySets.find((s) => s.id === activeItem.setId) || activeSet
        : activeSet;

    if (editingCardMode === 'add' && targetSet.flashcards.length >= 50) {
      setErrorMsg('Each flashcard set supports up to 50 cards. Create a new deck or edit an existing card.');
      return;
    }

    setSavingCard(true);
    setErrorMsg(null);
    try {
      if (editingCardMode === 'add') {
        const now = Date.now();
        const newCard: FlashcardItem = {
          id: `card_custom_${now}`,
          front: front.slice(0, 500),
          back: back.slice(0, 1000),
          box: 1,
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          nextReviewAt: now,
        };
        const newKey = makeCardKey(targetSet.id, newCard.id);
        await updateStudySetFlashcards(targetSet.id, [...targetSet.flashcards, newCard]);
        setSessionQueueKeys((prev) => [newKey, ...prev]);
        setCardIndex(0);
        setFeedback('Added new flashcard at the front of your queue.');
      } else if (editingCardMode === 'edit' && activeItem) {
        const updated = targetSet.flashcards.map((c) =>
          c.id === activeItem.card.id
            ? { ...c, front: front.slice(0, 500), back: back.slice(0, 1000) }
            : c
        );
        await updateStudySetFlashcards(targetSet.id, updated);
        setFeedback('Updated flashcard.');
      }
      setEditingCardMode('none');
      setFlipped(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save flashcard changes. Please try again.'
      );
    } finally {
      setSavingCard(false);
    }
  };

  const handleDeleteCurrentCard = async () => {
    if (!activeItem) return;
    const targetSet = studySets.find((s) => s.id === activeItem.setId);
    if (!targetSet || targetSet.flashcards.length <= 1) {
      setFeedback('A study set must keep at least 1 flashcard. You can edit it or delete the set.');
      return;
    }
    setSavingCard(true);
    setErrorMsg(null);
    try {
      const updated = targetSet.flashcards.filter((c) => c.id !== activeItem.card.id);
      await updateStudySetFlashcards(targetSet.id, updated);
      setSessionQueueKeys((prev) => prev.filter((k) => k !== activeItem.key));
      setCardIndex((prev) => Math.max(0, prev - 1));
      setFlipped(false);
      setFeedback('Removed flashcard.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not remove flashcard. Please try again.'
      );
    } finally {
      setSavingCard(false);
    }
  };

  const handlePrioritizeNow = () => {
    const sorted = sortFlashcardsBySM2Priority(candidatePool, Date.now(), endOfTodayMs);
    setSmartPrioritySort(true);
    setSessionQueueKeys(sorted.map((c) => c.key));
    setCardIndex(0);
    setFlipped(false);
    setFeedback('Re-sorted queue with struggling and overdue flashcards first.');
  };

  const activeBadge = activeItem ? getCardDifficultyBadge(activeItem.card) : null;

  return (
    <div className="space-y-6">
      {/* Due Today & Struggling Banner */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-bold text-slate-900 dark:text-neutral-100 tabular-nums">
              Due Today: {allDueTodayCards.length} flashcard{allDueTodayCards.length === 1 ? '' : 's'} across {studySets.length} set{studySets.length === 1 ? '' : 's'}
            </p>
            {allStrugglingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {allStrugglingCount} struggling prioritized
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            SM-2 spaced repetition automatically surfaces cards you struggle with first and re-queues Again/Hard cards during your session.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allDueTodayCards.length > 0 && (
            <Button
              variant={reviewAllDueMode ? 'secondary' : 'primary'}
              size="sm"
              icon={<Layers className="h-4 w-4" />}
              onClick={() => {
                setViewMode('flashcards');
                setReviewAllDueMode((v) => !v);
              }}
            >
              {reviewAllDueMode
                ? 'Exit Due Queue'
                : `Review Priority Due (${allDueTodayCards.length})`}
            </Button>
          )}
        </div>
      </Card>

      {/* Study Set Selector, Rename & Sub-mode Tabs */}
      <Card className="space-y-3.5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="w-full xl:flex-1 min-w-0 xl:max-w-lg space-y-2">
            {!renamingSet ? (
              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <div className="flex-1 min-w-0">
                  <Select
                    label="Active Study Set"
                    value={activeSet.id}
                    disabled={reviewAllDueMode}
                    onChange={(e) => onSelectSet(e.target.value)}
                  >
                    {studySets.map((set) => (
                      <option key={set.id} value={set.id}>
                        {set.title} ({set.course})
                      </option>
                    ))}
                  </Select>
                </div>
                {!reviewAllDueMode && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Rename study set"
                    icon={<Pencil className="h-4 w-4" />}
                    onClick={() => {
                      setSetTitleDraft(activeSet.title);
                      setRenamingSet(true);
                    }}
                  >
                    Rename
                  </Button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveRename} className="flex flex-wrap sm:flex-nowrap items-end gap-2">
                <div className="flex-1 min-w-0 w-full sm:w-auto">
                  <Input
                    label="Rename Study Set"
                    value={setTitleDraft}
                    onChange={(e) => setSetTitleDraft(e.target.value)}
                    maxLength={160}
                    required
                  />
                </div>
                <Button type="submit" size="sm" icon={<Check className="h-4 w-4" />}>
                  Save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<X className="h-4 w-4" />}
                  onClick={() => setRenamingSet(false)}
                >
                  Cancel
                </Button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            <Button variant="outline" size="sm" onClick={() => onStartQuiz(activeSet.id)}>
              Take Quiz ({activeSet.quizQuestions.length})
            </Button>
            {activeSourceMaterial?.previewImageUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<ImageIcon className="h-4 w-4" />}
                onClick={() => setShowSourceImage((v) => !v)}
              >
                {showSourceImage ? 'Hide Image' : 'Source Image'}
              </Button>
            )}
            <Button
              type="button"
              variant={builderOpen ? 'outline' : 'primary'}
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setBuilderOpen((v) => !v)}
            >
              {builderOpen ? 'Hide Generator' : 'New Full Flashcards'}
            </Button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Study set views"
          className="grid grid-cols-2 sm:inline-flex sm:flex-wrap gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-800 w-full sm:w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'flashcards'}
            data-sound="tab"
            onClick={() => setViewMode('flashcards')}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center text-center leading-tight cursor-pointer ${
              viewMode === 'flashcards'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
            }`}
          >
            Flashcards ({activeSet.flashcards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'schedule'}
            data-sound="tab"
            onClick={() => {
              setReviewAllDueMode(false);
              setViewMode('schedule');
            }}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 text-center leading-tight cursor-pointer ${
              viewMode === 'schedule'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>SM-2 Schedule</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'reviewer'}
            data-sound="tab"
            onClick={() => {
              setReviewAllDueMode(false);
              setViewMode('reviewer');
            }}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center text-center leading-tight cursor-pointer ${
              viewMode === 'reviewer'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
            }`}
          >
            Reviewer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'sets'}
            data-sound="tab"
            onClick={() => {
              setReviewAllDueMode(false);
              setViewMode('sets');
            }}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center text-center leading-tight cursor-pointer ${
              viewMode === 'sets'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-xs'
                : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100'
            }`}
          >
            Saved Study Sets ({studySets.length})
          </button>
        </div>
      </Card>

      {builderOpen && renderFullFlashcardsBuilder()}

      {showSourceImage && activeSourceMaterial?.previewImageUrl && (
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
              Source Image · {activeSourceMaterial.title}
            </p>
            <button
              type="button"
              onClick={() => setShowSourceImage(false)}
              aria-label="Close source image preview"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-stone-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="rounded-xl border border-stone-200 dark:border-neutral-800 bg-[#FAF9F6] dark:bg-neutral-950 p-3">
            <img
              src={activeSourceMaterial.previewImageUrl}
              alt={activeSourceMaterial.title}
              className="max-h-96 w-auto max-w-full rounded-lg object-contain mx-auto"
            />
          </div>
        </Card>
      )}

      {viewMode !== 'reviewer' && feedback && (
        <AlertBanner tone="success" title="SM-2 Study Queue Updated">
          {feedback}
        </AlertBanner>
      )}
      {viewMode !== 'reviewer' && errorMsg && (
        <AlertBanner tone="error" title="Flashcard Notice">
          {errorMsg}
        </AlertBanner>
      )}

      {viewMode === 'schedule' ? (
        <div key="schedule" className="animate-enter">
          <Sm2ScheduleSummary
            studySets={studySets}
            activeSetId={activeSet.id}
            onGoToMaterials={onGoToMaterials}
            onStartDueQueue={(targetSetId) => {
              if (targetSetId) {
                onSelectSet(targetSetId);
                setReviewAllDueMode(false);
                setDueOnlyInSet(true);
              } else {
                setReviewAllDueMode(true);
              }
              setViewMode('flashcards');
            }}
            onOpenCard={(targetSetId, cardId) => {
              const targetKey = makeCardKey(targetSetId, cardId);
              setReviewAllDueMode(false);
              setDueOnlyInSet(false);
              setFlipped(false);
              setViewMode('flashcards');
              if (targetSetId === activeSet.id && !reviewAllDueMode && !dueOnlyInSet) {
                const idx = sessionQueueKeys.indexOf(targetKey);
                if (idx >= 0) setCardIndex(idx);
              } else {
                pendingJumpKeyRef.current = targetKey;
                onSelectSet(targetSetId);
              }
            }}
          />
        </div>
      ) : viewMode === 'sets' ? (
        <div key="sets" className="animate-enter space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-100">
              Saved Study Sets ({studySets.length})
            </h2>
            <Button variant="outline" size="sm" onClick={onGoToMaterials}>
              Upload Notes
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(showAllSets ? studySets : studySets.slice(0, 6)).map((set) => {
              const setDue = set.flashcards.filter(
                (c) => c.nextReviewAt <= endOfTodayMs || isStrugglingCard(c)
              ).length;
              const setStruggling = set.flashcards.filter((c) => isStrugglingCard(c)).length;
              const bannerClass = COURSE_BANNER[set.course] || 'bg-blue-700';
              return (
                <div
                  key={set.id}
                  className="apple-surface rounded-[22px] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className={`h-12 ${bannerClass} px-4 flex items-center justify-end`}>
                      <span className="text-[11px] font-bold text-white/95 tracking-wide">
                        {set.course}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-neutral-100 line-clamp-2">
                        {set.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                        {set.flashcards.length} cards · {setDue} due
                        {setStruggling > 0 ? ` · ${setStruggling} struggling` : ''} ·{' '}
                        {set.quizQuestions.length} quiz items
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => {
                        onSelectSet(set.id);
                        setViewMode('flashcards');
                      }}
                    >
                      Study
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onSelectSet(set.id);
                        setViewMode('reviewer');
                      }}
                    >
                      Reviewer
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onStartQuiz(set.id)}
                    >
                      Quiz
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${set.title}`}
                      icon={<Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />}
                      onClick={() => {
                        setErrorMsg(null);
                        void deleteStudySet(set.id).catch((err) => {
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Could not delete study set.'
                          );
                        });
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {studySets.length > 6 && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAllSets((v) => !v)}
              >
                {showAllSets ? 'Show fewer sets' : `See more (${studySets.length - 6} more)`}
              </Button>
            </div>
          )}
        </div>
      ) : viewMode === 'reviewer' ? (
        <Card className="space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3.5 border-b border-stone-200/85 dark:border-neutral-800">
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-neutral-100 break-words">
                {activeSet.title} — Full Reviewer
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                {activeSet.course} · Structured handout with formulas, variable guides, tables &amp; examples
              </p>
            </div>

            <div className="w-full xl:w-auto flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={expandingReviewer}
                icon={<BookMarked className="h-4 w-4" />}
                onClick={() => {
                  void handleBuildFullReviewerForActiveSet();
                }}
              >
                {expandingReviewer ? 'Writing Reviewer...' : 'Rebuild Reviewer'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={copiedReviewer ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                onClick={() => {
                  void handleCopyReviewer();
                }}
              >
                {copiedReviewer ? 'Copied' : 'Copy'}
              </Button>
              {ttsSupported && (
                <>
                  <div className="flex-1 sm:flex-initial min-w-[140px]">
                    <Select
                      compact
                      aria-label="Natural voice"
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
                  <div className="flex-1 sm:flex-initial min-w-[128px]">
                    <Select
                      compact
                      aria-label="Speech speed"
                      value={String(rate)}
                      onChange={(e) => setRate(Number(e.target.value))}
                    >
                      <option value="0.85">0.85x Speed</option>
                      <option value="1">1.0x Normal</option>
                      <option value="1.15">1.15x Fast</option>
                    </Select>
                  </div>
                  <Button
                    variant={speaking || ttsLoading ? 'danger' : 'outline'}
                    size="sm"
                    loading={ttsLoading}
                    aria-label="Read key points aloud"
                    icon={speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    onClick={() =>
                      handleListen(
                        `${activeSet.title}. ${
                          reviewerOverrideById[activeSet.id] || activeSet.reviewerSummary
                        }`,
                        'important'
                      )
                    }
                  >
                    {ttsLoading ? 'Preparing...' : speaking ? 'Stop Reading' : 'Read Key Points'}
                  </Button>
                </>
              )}
            </div>
          </div>

          {expandingReviewer && (
            <AlertBanner tone="info" title="Building Full Reviewer">
              Organizing topics, formulas, variable guides, and worked examples from your notes...
            </AlertBanner>
          )}
          {reviewerFeedback && !expandingReviewer && (
            <AlertBanner tone="success" title="Reviewer Updated">
              {reviewerFeedback}
            </AlertBanner>
          )}
          {reviewerError && (
            <AlertBanner tone="error" title="Reviewer Notice">
              {reviewerError}
            </AlertBanner>
          )}
          {speechError && (
            <AlertBanner tone="warning" title="Voice Notice">
              {speechError}
            </AlertBanner>
          )}

          <ReviewerSheet
            title={activeSet.title}
            course={activeSet.course}
            content={reviewerOverrideById[activeSet.id] || activeSet.reviewerSummary}
            compactHeader
            embedded
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-neutral-400 tabular-nums">
              {reviewAllDueMode
                ? `Reviewing priority due queue (${orderedSessionCards.length} left${
                    sessionReviewed > 0 ? ` · ${sessionReviewed} rated this session` : ''
                  })`
                : `${dueInActiveSet} due · ${strugglingInActiveSet} struggling · ${activeSet.flashcards.length} total cards`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!reviewAllDueMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setSmartPrioritySort((prev) => !prev)}
                    className={`px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      smartPrioritySort
                        ? 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                        : 'bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 border-stone-200 dark:border-neutral-700 hover:bg-stone-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{smartPrioritySort ? 'SM-2 Priority: ON' : 'Original Order'}</span>
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePrioritizeNow}
                  >
                    Re-sort Struggling First
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Plus className="h-4 w-4" />}
                    onClick={openAddCard}
                  >
                    Add Card
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDueOnlyInSet((prev) => !prev)}
                    className={`px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      dueOnlyInSet
                        ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-600'
                        : 'bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 border-stone-200 dark:border-neutral-700 hover:bg-stone-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {dueOnlyInSet ? 'Showing Due Today Only' : 'Show Due Today Only'}
                  </button>
                </>
              )}
            </div>
          </div>

          {editingCardMode !== 'none' && (
            <Card className="space-y-4 border-blue-300 dark:border-blue-800">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
                  {editingCardMode === 'add' ? 'Add Flashcard' : 'Edit Current Flashcard'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCardMode('none')}
                  aria-label="Close card editor"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-stone-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveCardEdit} className="space-y-3">
                <Textarea
                  ref={cardFrontRef}
                  label="Front (Question / Prompt — supports $LaTeX$)"
                  value={cardFrontDraft}
                  onFocus={() => setActiveCardField('front')}
                  onChange={(e) => setCardFrontDraft(e.target.value)}
                  rows={2}
                  required
                />
                <Textarea
                  ref={cardBackRef}
                  label="Back (Answer & Units — supports $LaTeX$)"
                  value={cardBackDraft}
                  onFocus={() => setActiveCardField('back')}
                  onChange={(e) => setCardBackDraft(e.target.value)}
                  rows={3}
                  required
                />
                <EquationKeyboard
                  targetRef={activeCardField === 'front' ? cardFrontRef : cardBackRef}
                  value={activeCardField === 'front' ? cardFrontDraft : cardBackDraft}
                  onChange={activeCardField === 'front' ? setCardFrontDraft : setCardBackDraft}
                  open={cardKeyboardOpen}
                  onToggleOpen={() => setCardKeyboardOpen((o) => !o)}
                  fieldLabel={activeCardField === 'front' ? 'Card Front' : 'Card Back'}
                />
                <div className="flex items-center gap-2 pt-1">
                  <Button type="submit" size="sm" loading={savingCard}>
                    {editingCardMode === 'add' ? 'Add Flashcard' : 'Save Changes'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingCardMode('none')}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {!activeItem ? (
            <Card className="text-center py-10 space-y-3">
              <p className="text-base font-bold text-slate-900 dark:text-neutral-100">
                All due and struggling cards are reviewed for today!
              </p>
              <p className="text-sm text-slate-600 dark:text-neutral-400">
                Great focus. Switch off Due Only to practice any card anytime.
              </p>
              <div className="flex justify-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setReviewAllDueMode(false);
                    setDueOnlyInSet(false);
                  }}
                >
                  Show All Cards
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flip-perspective w-full min-w-0 max-w-full overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  data-sound="flip"
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                  aria-label={flipped ? 'Flip flashcard to question' : 'Flip flashcard to answer'}
                  className={`flip-card-inner cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded-2xl ${
                    flipped ? 'is-flipped' : ''
                  }`}
                >
                  {/* Front Face (Question) */}
                  <div className="flip-card-face apple-surface rounded-[24px] p-5 sm:p-10 min-h-[240px] sm:min-h-[260px] min-w-0 max-w-full overflow-hidden flex flex-col justify-between transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="truncate max-w-full">Question · {activeItem.setTitle}</span>
                        {activeBadge && (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${activeBadge.className}`}
                          >
                            {activeBadge.label}
                          </span>
                        )}
                      </div>
                      <span>
                        Card {safeIndex + 1} of {orderedSessionCards.length} · Reps{' '}
                        {activeItem.card.repetitions ?? Math.max(0, (activeItem.card.box || 1) - 1)}
                      </span>
                    </div>

                    <div className="py-5 sm:py-6 text-center min-w-0 w-full">
                      <MathText
                        text={activeItem.card.front}
                        align="center"
                        className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-neutral-100 leading-relaxed"
                      />
                    </div>

                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Tap card to reveal answer
                      </span>
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleListen(activeItem.card.front, 'exact');
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border border-stone-200 dark:border-neutral-700 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-stone-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          {ttsLoading ? (
                            <>
                              <Volume2 className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                              <span>Preparing...</span>
                            </>
                          ) : speaking ? (
                            <>
                              <Square className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Back Face (Answer) */}
                  <div className="flip-card-face flip-card-back apple-surface rounded-[24px] border-[#007AFF]/35 dark:border-[#4DA3FF]/35 p-5 sm:p-10 min-h-[240px] sm:min-h-[260px] min-w-0 max-w-full overflow-hidden flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-700 dark:text-blue-400 font-semibold tabular-nums">
                      <span className="truncate max-w-full">Answer · {activeItem.setTitle}</span>
                      <span>
                        Card {safeIndex + 1} of {orderedSessionCards.length} · EF{' '}
                        {(activeItem.card.easeFactor || 2.5).toFixed(2)}
                      </span>
                    </div>

                    <div className="py-5 sm:py-6 text-center min-w-0 w-full">
                      <MathText
                        text={activeItem.card.back}
                        align="center"
                        className="font-lesson text-lg sm:text-xl font-semibold text-slate-900 dark:text-neutral-100 leading-relaxed"
                      />
                    </div>

                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Tap card to flip back
                      </span>
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleListen(activeItem.card.back, 'exact');
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border border-stone-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-stone-100 dark:hover:bg-neutral-700 cursor-pointer"
                        >
                          {ttsLoading ? (
                            <>
                              <Volume2 className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                              <span>Preparing...</span>
                            </>
                          ) : speaking ? (
                            <>
                              <Square className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Button SM-2 Spaced Repetition Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SM2_BUTTONS.map((btn) => {
                  const nextLabel = formatSM2IntervalLabel(activeItem.card, btn.rating);
                  return (
                    <button
                      key={btn.rating}
                      type="button"
                      data-sound="none"
                      disabled={savingCard}
                      onClick={() => {
                        playUiSound(
                          btn.rating === 'easy' || btn.rating === 'good'
                            ? 'correct'
                            : btn.rating === 'again'
                            ? 'wrong'
                            : 'click'
                        );
                        void handleRateCard(btn.rating);
                      }}
                      className={`min-h-[52px] px-3 py-2 rounded-xl border font-semibold transition-[transform,background-color] duration-150 active:scale-[0.97] flex flex-col items-center justify-center cursor-pointer disabled:opacity-50 ${btn.style}`}
                    >
                      <span className="text-sm font-bold">{btn.label}</span>
                      <span className="text-[11px] opacity-85 tabular-nums">
                        {nextLabel} · +{btn.xp} XP
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation & Card Edit Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ChevronLeft className="h-4 w-4" />}
                    onClick={() => {
                      stop();
                      setFlipped(false);
                      setCardIndex((prev) =>
                        prev > 0 ? prev - 1 : orderedSessionCards.length - 1
                      );
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ChevronRight className="h-4 w-4" />}
                    onClick={() => {
                      stop();
                      setFlipped(false);
                      setCardIndex((prev) =>
                        prev < orderedSessionCards.length - 1 ? prev + 1 : 0
                      );
                    }}
                  >
                    Next
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={openEditCard}
                  >
                    Edit Card
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />}
                    onClick={() => {
                      void handleDeleteCurrentCard();
                    }}
                  >
                    Delete Card
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
