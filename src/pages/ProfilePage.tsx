import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BookOpen,
  Box,
  Camera,
  Check,
  CheckSquare,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  ShieldCheck,
  Sigma,
  Sun,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth, type DeleteAccountProgress } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useTheme } from '../contexts/ThemeContext';
import { ALL_LESSONS } from '../data/lessons';
import { NATURAL_VOICE_OPTIONS, useSpeech } from '../hooks/useSpeech';
import type { NaturalVoiceName } from '../lib/api';
import { validateAvatarImageFile } from '../lib/avatar';
import {
  registerStudyNotifications,
  showDueCardsNotification,
} from '../lib/notifications';
import { useSoundSettings } from '../lib/sound';
import type { ChecklistKey, PhysicsCourse } from '../types';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { CourseDropdown, type CourseDropdownOption } from '../components/ui/CourseDropdown';
import { Input } from '../components/ui/Input';
import { PWAInstallButton } from '../components/ui/PWAInstallButton';
import { UserAvatar } from '../components/ui/UserAvatar';
import { AvatarCropModal } from '../components/profile/AvatarCropModal';
import { JoinLeaderboardModal } from '../components/study/JoinLeaderboardModal';

type ProfileTabKey = 'overview' | 'reminders' | 'privacy';

const ALL_CHECKLIST_KEYS: ChecklistKey[] = [
  'upload_material',
  'generate_flashcards',
  'take_quiz',
  'use_timer_sr',
  'ask_ai_three',
  'open_3d_all_courses',
  'try_tts_darkmode',
  'enable_notifications',
  'check_dashboard_leaderboard',
  'add_home_screen',
];

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    updateUserProfile,
    toggleChecklistItem,
    leaveGlobalLeaderboard,
    signOutUser,
    deleteAccountAndData,
  } = useAuth();
  const { dueTodayCount, pushCustomNotification } = useNotifications();
  const { darkMode, toggleDarkMode } = useTheme();
  const { soundEnabled, toggleSound } = useSoundSettings();
  const {
    voice,
    setVoice,
    speaking: previewSpeaking,
    loading: previewLoading,
    speechError: previewError,
    speak: previewSpeak,
    stop: previewStop,
  } = useSpeech();

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<ProfileTabKey>(
    initialTab === 'reminders' || initialTab === 'privacy' ? initialTab : 'overview'
  );
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [course, setCourse] = useState<PhysicsCourse>(profile?.course || 'Physics 1');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(
    profile?.dailyGoalMinutes || 15
  );

  const [notifEnabled, setNotifEnabled] = useState(Boolean(profile?.notificationsEnabled));
  const [notifTime, setNotifTime] = useState(profile?.notificationTime || '19:00');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingNotif, setSavingNotif] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [deleteProgress, setDeleteProgress] = useState<DeleteAccountProgress | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [joinLeaderboardOpen, setJoinLeaderboardOpen] = useState(false);
  const [confirmingLeaveBoard, setConfirmingLeaveBoard] = useState(false);
  const [leavingBoard, setLeavingBoard] = useState(false);
  const [editingHeroName, setEditingHeroName] = useState(false);
  const [heroNameDraft, setHeroNameDraft] = useState(profile?.nickname || profile?.username || '');
  const [savingHeroName, setSavingHeroName] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'overview' || tabParam === 'reminders' || tabParam === 'privacy') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (profile) {
      const nextName = profile.nickname || profile.username || 'Student';
      setNickname(nextName);
      setHeroNameDraft(nextName);
      setCourse(profile.course || 'Physics 1');
      setDailyGoalMinutes(profile.dailyGoalMinutes || 15);
      setNotifEnabled(Boolean(profile.notificationsEnabled));
      setNotifTime(profile.notificationTime || '19:00');
    }
  }, [
    profile?.uid,
    profile?.nickname,
    profile?.username,
    profile?.course,
    profile?.dailyGoalMinutes,
    profile?.notificationsEnabled,
    profile?.notificationTime,
  ]);

  const formatSaveError = (err: unknown, fallback: string) => {
    if (!(err instanceof Error)) return fallback;
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error) {
        return parsed.error;
      }
    } catch {
      // plain error message
    }
    return err.message || fallback;
  };

  const handleSaveHeroUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const cleaned = heroNameDraft.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 2 || cleaned.length > 24) {
      setErrorMsg('Username must be between 2 and 24 characters.');
      return;
    }
    setSavingHeroName(true);
    try {
      await updateUserProfile({
        username: cleaned,
        nickname: cleaned,
      });
      setNickname(cleaned);
      setHeroNameDraft(cleaned);
      setEditingHeroName(false);
      setStatusMsg(`Username updated to "${cleaned}".`);
    } catch (err) {
      setErrorMsg(formatSaveError(err, 'Could not update username. Please try again.'));
    } finally {
      setSavingHeroName(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setSettingsFeedback(null);
    const trimmed = nickname.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2 || trimmed.length > 24) {
      setErrorMsg('Username must be between 2 and 24 characters.');
      return;
    }
    const safeGoal = Math.min(180, Math.max(5, Math.round(dailyGoalMinutes)));

    setSaving(true);
    try {
      await updateUserProfile({
        username: trimmed,
        nickname: trimmed,
        course,
        dailyGoalMinutes: safeGoal,
      });
      setNickname(trimmed);
      setHeroNameDraft(trimmed);
      setStatusMsg('Profile, Physics course, and daily goal saved.');
      setSettingsFeedback(`Saved! Your username is now "${trimmed}".`);
    } catch (err) {
      setErrorMsg(formatSaveError(err, 'Failed to update settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDark = () => {
    const next = !darkMode;
    toggleDarkMode();
    void updateUserProfile({ darkMode: next }).catch(() => undefined);
    void toggleChecklistItem('try_tts_darkmode', true).catch(() => undefined);
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setSavingNotif(true);

    try {
      if (notifEnabled) {
        const res = await registerStudyNotifications();
        await updateUserProfile({
          notificationsEnabled: true,
          notificationTime: notifTime,
          ...(res.fcmToken ? { fcmToken: res.fcmToken } : {}),
        });
        void toggleChecklistItem('enable_notifications', true).catch(() => undefined);
        setStatusMsg(`${res.note} Daily reminder time set to ${notifTime}.`);
      } else {
        await updateUserProfile({
          notificationsEnabled: false,
          notificationTime: notifTime,
        });
        setStatusMsg('Study reminder notifications turned off.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update notification settings.');
    } finally {
      setSavingNotif(false);
    }
  };

  const openDeleteModal = () => {
    setDeleteStep(1);
    setDeleteAcknowledged(false);
    setDeleteConfirmText('');
    setDeleteModalError(null);
    setDeleteProgress(null);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteModalOpen(false);
    setDeleteModalError(null);
  };

  const isDeletePhraseMatched = deleteConfirmText.trim().toUpperCase() === 'DELETE';

  const handleDeleteAccount = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isDeletePhraseMatched) {
      setDeleteModalError('Please type DELETE to confirm permanent account deletion.');
      return;
    }

    setDeleting(true);
    setDeleteModalError(null);
    setDeleteProgress({
      step: 'collections',
      percent: 25,
      label: 'Removing study materials, flashcards & AI history…',
    });

    try {
      await deleteAccountAndData({
        onProgress: (progress) => setDeleteProgress(progress),
      });
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteModalError(err instanceof Error ? err.message : 'Could not delete account.');
      setDeleteProgress(null);
      setDeleting(false);
    }
  };

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMsg(null);
    setErrorMsg(null);
    try {
      validateAvatarImageFile(file);
      setPendingAvatarFile(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open selected image.');
    }
  };

  const handleSaveCroppedAvatar = async (avatarDataUrl: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      await updateUserProfile({ avatarUrl: avatarDataUrl });
      setPendingAvatarFile(null);
      setStatusMsg('Profile picture updated!');
    } catch (err) {
      setErrorMsg(formatSaveError(err, 'Could not upload profile picture.'));
      throw err;
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      await updateUserProfile({ avatarUrl: '' });
      setStatusMsg('Profile picture removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove profile picture.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLeaveLeaderboard = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setLeavingBoard(true);
    try {
      await leaveGlobalLeaderboard();
      setConfirmingLeaveBoard(false);
      setStatusMsg('Left Global Leadership Board. Your XP is now private.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not leave Global Leadership Board.');
    } finally {
      setLeavingBoard(false);
    }
  };

  const isLeaderboardJoined = Boolean(profile?.leaderboardJoined);
  const displayName = profile?.nickname || profile?.username || 'Student';
  const checklistDoneCount = ALL_CHECKLIST_KEYS.filter((k) =>
    Boolean(profile?.checklist?.[k])
  ).length;
  const visitedCoursesCount = profile?.visitedCourses?.length ?? 0;

  return (
    <div className="space-y-6">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        aria-label="Upload profile picture"
        onChange={(e) => {
          void handleAvatarSelected(e);
        }}
      />

      {/* Profile Hero Card */}
      <Card padding="md" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="h-20 sm:h-24 -mx-5 sm:-mx-6 -mt-5 sm:-mt-6 bg-gradient-to-r from-[#007AFF]/18 via-sky-400/14 to-indigo-500/18 dark:from-[#0A84FF]/28 dark:via-sky-500/16 dark:to-indigo-500/24 border-b border-slate-900/5 dark:border-white/10"
        />

        <div className="relative -mt-10 sm:-mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left min-w-0 flex-1">
            <div className="relative inline-flex shrink-0">
              <UserAvatar
                name={displayName}
                avatarUrl={profile?.avatarUrl}
                size="xl"
                className="!h-22 !w-22 sm:!h-24 sm:!w-24 text-2xl sm:text-3xl ring-4 ring-white dark:ring-[#1c1c1e] shadow-md"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                aria-label={profile?.avatarUrl ? 'Change profile picture' : 'Upload profile picture'}
                title={profile?.avatarUrl ? 'Change profile picture' : 'Upload profile picture'}
                className="absolute -bottom-0.5 -right-0.5 h-9 w-9 rounded-full bg-[#007AFF] hover:bg-[#0062D6] text-white border-2 border-white dark:border-[#1c1c1e] flex items-center justify-center shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1.5 min-w-0 w-full sm:flex-1 sm:pb-0.5">
              {editingHeroName ? (
                <form
                  onSubmit={handleSaveHeroUsername}
                  className="flex flex-wrap items-center justify-center sm:justify-start gap-2 max-w-md mx-auto sm:mx-0"
                >
                  <input
                    type="text"
                    value={heroNameDraft}
                    onChange={(e) => setHeroNameDraft(e.target.value)}
                    minLength={2}
                    maxLength={24}
                    required
                    autoFocus
                    aria-label="New username"
                    placeholder="Enter username (2–24 chars)"
                    className="min-h-[40px] min-w-0 w-full min-[420px]:w-auto min-[420px]:flex-1 rounded-xl border border-blue-400 dark:border-blue-500 bg-white dark:bg-neutral-950 px-3 text-base sm:text-sm font-semibold text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <Button type="submit" size="sm" loading={savingHeroName}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingHeroName}
                    onClick={() => {
                      setHeroNameDraft(displayName);
                      setEditingHeroName(false);
                    }}
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className="flex items-center justify-center sm:justify-start gap-2 min-w-0">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-neutral-100 truncate">
                    {displayName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setHeroNameDraft(displayName);
                      setEditingHeroName(true);
                    }}
                    aria-label="Edit username"
                    title="Change username"
                    className="h-9 w-9 rounded-full border border-stone-200 dark:border-neutral-700 bg-white/80 dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 hover:text-[#007AFF] dark:hover:text-sky-400 hover:border-blue-300 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 truncate">
                Grade 12 · {profile?.course || 'Physics 1'} ·{' '}
                {profile?.email || 'Username account'}
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <Button
                  size="sm"
                  loading={uploadingAvatar}
                  icon={<Upload className="h-3.5 w-3.5" />}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {profile?.avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </Button>
                {profile?.avatarUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={uploadingAvatar}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      void handleRemoveAvatar();
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              icon={darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              onClick={handleToggleDark}
            >
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => {
                void signOutUser();
              }}
            >
              Sign Out
            </Button>
          </div>
        </div>

        {/* Integrated Profile Stat Strip */}
        <div className="mt-5 pt-4 border-t border-slate-900/8 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
              <span>Total XP</span>
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-slate-950 dark:text-white tabular-nums">
              {(profile?.xp ?? 0).toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-orange-500 shrink-0" aria-hidden="true" />
              <span>Daily Streak</span>
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-slate-950 dark:text-white tabular-nums">
              {profile?.streakDays ?? 0}d
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>Lessons Done</span>
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-slate-950 dark:text-white tabular-nums">
              {(profile?.lessonsCompleted || []).length}/{ALL_LESSONS.length}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
              <CheckSquare className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Study Week</span>
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-slate-950 dark:text-white tabular-nums">
              {checklistDoneCount}/10
            </p>
          </div>
        </div>
      </Card>

      {/* Frosted Liquid Glass Profile Tabs */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 md:inline-flex md:flex-nowrap items-center gap-1 p-1.5 rounded-[22px] md:rounded-full liquid-glass w-full md:w-fit">
        {(
          [
            { key: 'overview', label: 'Course & Account' },
            { key: 'reminders', label: 'Study Reminders' },
            { key: 'privacy', label: 'Privacy & Home Screen' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            data-sound="tab"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 sm:px-4 py-2 min-h-[42px] rounded-[16px] md:rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 inline-flex items-center justify-center text-center leading-tight md:whitespace-nowrap cursor-pointer ${
              activeTab === tab.key
                ? 'liquid-lens-active text-[#007AFF] dark:text-[#4DA3FF]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <AlertBanner tone="success" title="Saved">
          {statusMsg}
        </AlertBanner>
      )}

      {errorMsg && (
        <AlertBanner tone="error" title="Notice">
          {errorMsg}
        </AlertBanner>
      )}

      <div key={activeTab} className="animate-enter">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Primary Settings Card */}
            <Card className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
                  Student Profile &amp; Study Goal
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-0.5">
                  Keep your display name, active Grade 12 Physics course, and daily target up to date.
                </p>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <Input
                  ref={nicknameInputRef}
                  label="Username (Leaderboard Name)"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (settingsFeedback) setSettingsFeedback(null);
                  }}
                  maxLength={24}
                  minLength={2}
                  required
                  hint={
                    isLeaderboardJoined
                      ? '2–24 characters. Updates both your profile and Global Leadership Board name.'
                      : '2–24 characters. Used across your profile and if you join the Global Leadership Board.'
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <CourseDropdown
                    variant="field"
                    label="Physics Course"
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

                  <CourseDropdown
                    variant="field"
                    icon={<Clock className="h-4 w-4 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                    label="Daily Study Goal"
                    value={String(dailyGoalMinutes)}
                    onChange={(val) => setDailyGoalMinutes(Number(val))}
                    options={[
                      { value: '10', label: '10 minutes / day', subtitle: 'Quick daily warm-up' },
                      { value: '15', label: '15 minutes / day', subtitle: 'Steady streak builder' },
                      { value: '25', label: '25 minutes / day', subtitle: 'Recommended Pomodoro block' },
                      { value: '45', label: '45 minutes / day', subtitle: 'Deep DepEd mastery pace' },
                      { value: '60', label: '60 minutes / day', subtitle: 'Intensive exam preparation' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button type="submit" loading={saving}>
                    Save Profile Settings
                  </Button>
                  {settingsFeedback && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {settingsFeedback}
                    </span>
                  )}
                </div>
              </form>

              <div className="pt-5 border-t border-stone-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                    <span>Global Leaderboard Visibility</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    {isLeaderboardJoined
                      ? `Activated — Visible as "${displayName}" (${(profile?.xp ?? 0).toLocaleString()} XP)`
                      : 'Private — Join to publish your username, avatar, and XP'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isLeaderboardJoined ? (
                    <Button
                      type="button"
                      size="sm"
                      icon={<Trophy className="h-3.5 w-3.5" />}
                      onClick={() => setJoinLeaderboardOpen(true)}
                    >
                      Join Leaderboard
                    </Button>
                  ) : confirmingLeaveBoard ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        loading={leavingBoard}
                        onClick={() => {
                          void handleLeaveLeaderboard();
                        }}
                      >
                        Confirm Leave
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={leavingBoard}
                        onClick={() => setConfirmingLeaveBoard(false)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmingLeaveBoard(true)}
                    >
                      Leave Leaderboard
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* Right Quick Shortcuts & Progress Card */}
            <Card padding="sm" className="lg:col-span-5 divide-y divide-stone-100 dark:divide-neutral-800">
              <Link
                to="/study?tab=progress"
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-neutral-800/50 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                      Global Leadership Board &amp; XP
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                      {isLeaderboardJoined ? 'Joined (Active)' : 'Private'} · {(profile?.xp ?? 0).toLocaleString()} XP · {profile?.streakDays ?? 0}d streak
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </Link>

              <Link
                to="/checklist"
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-neutral-800/50 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <CheckSquare className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                      Study Week Checklist
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                      {checklistDoneCount} of 10 weekly study tasks completed
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </Link>

              <Link
                to="/visualizer"
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-neutral-800/50 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Box className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                      3D Physics Visualizer
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 tabular-nums">
                      {visitedCoursesCount} of 3 courses explored (Physics 1, 2 &amp; 3)
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </Link>

              <Link
                to="/formulas"
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-neutral-800/50 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Sigma className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                      Quick Formulas Reference
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">
                      Browse Physics 1, 2 &amp; 3 equations offline anytime
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </Link>
            </Card>
          </div>
        )}

        {activeTab === 'reminders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
                  Study Reminder Notifications (FCM)
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-0.5">
                  Receive a friendly reminder for due spaced-repetition flashcards at your chosen study time.
                </p>
              </div>

              <form onSubmit={handleSaveNotifications} className="space-y-4">
                <div className="flex items-center justify-between gap-3 py-1">
                  <span className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Daily Due-Review Reminders
                  </span>
                  <Button
                    type="button"
                    variant={notifEnabled ? 'primary' : 'outline'}
                    size="sm"
                    icon={notifEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                    onClick={() => setNotifEnabled((v) => !v)}
                  >
                    {notifEnabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>

                <Input
                  label="Reminder Time"
                  type="time"
                  value={notifTime}
                  onChange={(e) => setNotifTime(e.target.value)}
                  required
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" loading={savingNotif}>
                    Save Reminder Settings
                  </Button>
                  {notifEnabled && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setStatusMsg(null);
                        setErrorMsg(null);
                        const title = 'Study Reminder Alert';
                        const body =
                          dueTodayCount > 0
                            ? `You have ${dueTodayCount} flashcard${dueTodayCount === 1 ? '' : 's'} due today. Tap to review!`
                            : `Ready for your daily Grade 12 ${profile?.course || 'Physics 1'} session! Kaya mo 'yan!`;
                        const newId = pushCustomNotification({
                          title,
                          message: body,
                          category: 'reminder',
                          actionLabel: dueTodayCount > 0 ? 'Review Due Cards' : 'Open Study Hub',
                          actionTo: dueTodayCount > 0 ? '/study?tab=flashcards' : '/study?tab=timer',
                        });
                        void showDueCardsNotification(dueTodayCount, title, body, newId).then((res) => {
                          if (res.ok) setStatusMsg(res.message);
                          else setErrorMsg(res.message);
                        });
                      }}
                    >
                      Send Test Notification
                    </Button>
                  )}
                </div>
              </form>
            </Card>

            <Card className="lg:col-span-5 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-neutral-100">
                Current Reminder Schedule
              </h3>
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-neutral-300">
                <div className="flex items-center justify-between py-2 border-b border-stone-200/70 dark:border-neutral-800">
                  <span className="text-slate-500 dark:text-neutral-400">Status</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {notifEnabled ? 'Active' : 'Paused'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-stone-200/70 dark:border-neutral-800">
                  <span className="text-slate-500 dark:text-neutral-400">Check-In Time</span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {notifTime}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500 dark:text-neutral-400">Due Cards Today</span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {dueTodayCount}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed pt-1">
                Notifications also appear in your in-app bell inbox so you never miss a review even if browser alerts are muted.
              </p>
            </Card>
          </div>
        )}

        {activeTab === 'privacy' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
                Appearance &amp; Phone Home Screen
              </h2>

              <div className="flex flex-col min-[400px]:flex-row min-[400px]:items-center justify-between gap-3 sm:gap-4 py-2 border-b border-stone-200 dark:border-neutral-800">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">Dark Mode</p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Saved to your account across devices.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start min-[400px]:self-auto"
                  icon={darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  onClick={handleToggleDark}
                >
                  {darkMode ? 'Light Mode' : 'Dark Mode'}
                </Button>
              </div>

              <div className="flex flex-col min-[400px]:flex-row min-[400px]:items-center justify-between gap-3 sm:gap-4 py-2 border-b border-stone-200 dark:border-neutral-800">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Click Sound Effects
                  </p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Plays a subtle tactile click on buttons, navigation, and flashcards.
                  </p>
                </div>
                <Button
                  variant={soundEnabled ? 'primary' : 'outline'}
                  size="sm"
                  className="shrink-0 self-start min-[400px]:self-auto"
                  icon={soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  onClick={toggleSound}
                >
                  {soundEnabled ? 'Sound On' : 'Muted'}
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-stone-200 dark:border-neutral-800">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Natural Reading Voice
                  </p>
                  <p className="text-xs text-slate-500 dark:text-neutral-400">
                    Used when listening to lessons, flashcards, and AI Tutor answers.
                  </p>
                </div>
                <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
                  <div className="flex-1 sm:flex-initial min-w-[200px] sm:w-56">
                    <CourseDropdown
                      variant="pill"
                      size="sm"
                      icon={<Volume2 className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400" aria-hidden="true" />}
                      ariaLabel="Natural Reading Voice"
                      align="right"
                      menuMinWidth={240}
                      value={voice}
                      onChange={(val) => setVoice(val)}
                      options={NATURAL_VOICE_OPTIONS.map(
                        (v): CourseDropdownOption<NaturalVoiceName> => ({
                          value: v.id,
                          label: v.label,
                          subtitle: v.description,
                        })
                      )}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={previewLoading}
                    icon={<Volume2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (previewSpeaking || previewLoading) {
                        previewStop();
                      } else {
                        previewSpeak(
                          'Kumusta! I am your IsipAgham Physics tutor. Let us master Grade 12 Physics together!'
                        );
                      }
                    }}
                  >
                    {previewSpeaking ? 'Stop' : 'Preview'}
                  </Button>
                </div>
              </div>
              {previewError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {previewError}
                </p>
              )}

              <p className="text-sm text-slate-600 dark:text-neutral-400 leading-relaxed">
                IsipAgham can be added to your Android or iPhone home screen for full-screen app launch. Core Physics 1–3 lessons and Quick Formulas remain cached for offline review; cloud sync, file extraction, and AI Tutor require an internet connection.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <PWAInstallButton />
                <Link to="/checklist">
                  <Button variant="outline" icon={<CheckSquare className="h-4 w-4" />}>
                    Study Week Checklist
                  </Button>
                </Link>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-neutral-100">
                  Data Privacy &amp; Account Controls (RA 10173)
                </h2>
              </div>
              <p className="text-sm sm:text-base text-slate-600 dark:text-neutral-400 leading-relaxed">
                IsipAgham collects only your chosen username and optional email. We never ask for your full name, home address, or phone number. You can sign out or permanently delete your account and all study records anytime.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="outline"
                  icon={<LogOut className="h-4 w-4" />}
                  onClick={() => {
                    void signOutUser();
                  }}
                >
                  Sign Out
                </Button>

                <Button
                  variant="danger"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={openDeleteModal}
                >
                  Delete Account &amp; Data
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Multi-step Permanent Account Deletion Confirmation Modal */}
      {deleteModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-modal-title"
            onClick={closeDeleteModal}
          >
          <Card
            padding="md"
            className="animate-pop w-full max-w-md max-h-[88dvh] overflow-y-auto space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="delete-account-modal-title"
                    className="font-display text-lg font-bold text-slate-950 dark:text-white"
                  >
                    {deleting
                      ? 'Deleting Your Account…'
                      : deleteStep === 1
                      ? 'Delete Account Permanently?'
                      : 'Final Verification Required'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {deleting
                      ? 'Please wait while we erase all records and return you to Sign In'
                      : `Step ${deleteStep} of 2 · Cannot be undone`}
                  </p>
                </div>
              </div>
              {!deleting && (
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  aria-label="Close delete account dialog"
                  className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {deleting ? (
              <div className="space-y-4 py-1" aria-live="polite">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-200 truncate">
                      {deleteProgress?.label || 'Processing deletion…'}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                      {deleteProgress?.percent ?? 15}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-200/85 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 via-rose-600 to-amber-500 transition-[width] duration-300 ease-out"
                      style={{ width: `${deleteProgress?.percent ?? 15}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-3.5 space-y-2.5 text-xs">
                  {(
                    [
                      { key: 'collections', label: 'Erase materials, flashcards, quizzes & AI chats' },
                      { key: 'profile', label: 'Remove profile, XP & Global Leadership Board' },
                      { key: 'auth', label: 'Finalize account removal & return to Sign In' },
                    ] as const
                  ).map((item, idx) => {
                    const order = ['collections', 'profile', 'auth', 'done'];
                    const activeIndex = order.indexOf(deleteProgress?.step || 'collections');
                    const isDone = activeIndex > idx || deleteProgress?.step === 'done';
                    const isCurrent = activeIndex === idx && deleteProgress?.step !== 'done';
                    return (
                      <div key={item.key} className="flex items-center gap-2.5">
                        {isDone ? (
                          <span className="h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                          </span>
                        ) : isCurrent ? (
                          <span className="h-5 w-5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="h-5 w-5 rounded-full border border-slate-300 dark:border-white/20 shrink-0" />
                        )}
                        <span
                          className={
                            isDone
                              ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                              : isCurrent
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : deleteStep === 1 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-rose-200/80 dark:border-rose-500/25 bg-rose-50/75 dark:bg-rose-950/35 p-3.5 space-y-2 text-xs sm:text-sm text-rose-950 dark:text-rose-100">
                  <p className="font-semibold">
                    The following data for <span className="font-bold">{displayName}</span> will be permanently erased:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                    <li>Your login account, profile photo, XP, streak, and settings</li>
                    <li>Your entry on the Global Leadership Board</li>
                    <li>All uploaded PDFs/notes, generated flashcards, and quizzes</li>
                    <li>All quiz scores, Pomodoro logs, and AI Physics Tutor chats</li>
                  </ul>
                </div>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] cursor-pointer select-none min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={deleteAcknowledged}
                    onChange={(e) => setDeleteAcknowledged(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-rose-600 cursor-pointer shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug">
                    I understand this permanently deletes my account and all study records, and cannot be recovered.
                  </span>
                </label>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                  <Button variant="outline" onClick={closeDeleteModal}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    disabled={!deleteAcknowledged}
                    onClick={() => {
                      setDeleteModalError(null);
                      setDeleteStep(2);
                    }}
                  >
                    Continue to Final Step
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleDeleteAccount} className="space-y-4">
                {deleteModalError && (
                  <AlertBanner tone="error" title="Deletion notice">
                    {deleteModalError}
                  </AlertBanner>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="delete-confirm-phrase"
                      className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      Type <span className="font-bold text-rose-600 dark:text-rose-400">DELETE</span> to confirm
                    </label>
                    {isDeletePhraseMatched && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Matched
                      </span>
                    )}
                  </div>
                  <Input
                    id="delete-confirm-phrase"
                    placeholder="Type DELETE"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    autoComplete="off"
                    autoFocus
                    required
                  />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed rounded-xl bg-slate-100/80 dark:bg-white/[0.04] p-3">
                  Once confirmed, all your saved Physics study records and profile will be erased immediately and you will be returned to the Sign In page.
                </p>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setDeleteModalError(null);
                      setDeleteStep(1);
                    }}
                  >
                    Back
                  </Button>
                  <div className="flex flex-col-reverse sm:flex-row gap-2">
                    <Button type="button" variant="outline" onClick={closeDeleteModal}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="danger"
                      icon={<Trash2 className="h-4 w-4" />}
                      disabled={!isDeletePhraseMatched}
                    >
                      Permanently Delete
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </Card>
        </div>,
          document.body
        )}
      <JoinLeaderboardModal
        open={joinLeaderboardOpen}
        onClose={() => setJoinLeaderboardOpen(false)}
        onJoined={() => setStatusMsg('Joined the Global Leadership Board!')}
      />

      <AvatarCropModal
        file={pendingAvatarFile}
        saving={uploadingAvatar}
        onChooseAnother={() => avatarInputRef.current?.click()}
        onCancel={() => {
          if (!uploadingAvatar) setPendingAvatarFile(null);
        }}
        onSave={handleSaveCroppedAvatar}
      />
    </div>
  );
};

export default ProfilePage;
