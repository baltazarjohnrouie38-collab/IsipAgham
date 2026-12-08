import { ALL_LESSONS, getLessonsByCourse } from './lessons';
import type { AchievementId, QuizAttempt, UserProfile } from '../types';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  category: 'curriculum' | 'quizzes' | 'mastery';
  tier: AchievementTier;
  xpBonus: number;
  target: number;
  unitLabel: string;
  getProgress: (ctx: AchievementEvalContext) => number;
}

export interface AchievementEvalContext {
  profile: UserProfile;
  attempts?: QuizAttempt[];
}

const TOTAL_LESSONS = ALL_LESSONS.length;
const P1_LESSONS = getLessonsByCourse('Physics 1');
const P2_LESSONS = getLessonsByCourse('Physics 2');
const P3_LESSONS = getLessonsByCourse('Physics 3');

function countMatchingLessons(completed: Set<string>, courseLessons: typeof ALL_LESSONS): number {
  let count = 0;
  for (const lesson of courseLessons) {
    if (completed.has(lesson.id)) count += 1;
  }
  return count;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_lesson',
    title: 'First Principle',
    description: 'Complete your first DepEd Grade 12 Physics lesson.',
    category: 'curriculum',
    tier: 'bronze',
    xpBonus: 25,
    target: 1,
    unitLabel: 'lesson',
    getProgress: ({ profile }) => Math.min(1, (profile.lessonsCompleted || []).length),
  },
  {
    id: 'physics_1_master',
    title: 'Mechanics Scholar',
    description: `Complete all ${P1_LESSONS.length} Physics 1 lessons (Motion, Force & SHM).`,
    category: 'curriculum',
    tier: 'silver',
    xpBonus: 100,
    target: P1_LESSONS.length,
    unitLabel: 'lessons',
    getProgress: ({ profile }) =>
      countMatchingLessons(new Set(profile.lessonsCompleted || []), P1_LESSONS),
  },
  {
    id: 'physics_2_master',
    title: 'Fluids & Thermo Ace',
    description: `Complete all ${P2_LESSONS.length} Physics 2 lessons (Gravity, Fluids & Heat).`,
    category: 'curriculum',
    tier: 'silver',
    xpBonus: 100,
    target: P2_LESSONS.length,
    unitLabel: 'lessons',
    getProgress: ({ profile }) =>
      countMatchingLessons(new Set(profile.lessonsCompleted || []), P2_LESSONS),
  },
  {
    id: 'physics_3_master',
    title: 'Electromagnetism Pioneer',
    description: `Complete all ${P3_LESSONS.length} Physics 3 lessons (Fields, Circuits & Induction).`,
    category: 'curriculum',
    tier: 'silver',
    xpBonus: 100,
    target: P3_LESSONS.length,
    unitLabel: 'lessons',
    getProgress: ({ profile }) =>
      countMatchingLessons(new Set(profile.lessonsCompleted || []), P3_LESSONS),
  },
  {
    id: 'all_66_lessons',
    title: 'Curriculum Grandmaster',
    description: `Complete all ${TOTAL_LESSONS} lessons across Physics 1, 2 & 3.`,
    category: 'curriculum',
    tier: 'platinum',
    xpBonus: 250,
    target: TOTAL_LESSONS,
    unitLabel: 'lessons',
    getProgress: ({ profile }) =>
      countMatchingLessons(new Set(profile.lessonsCompleted || []), ALL_LESSONS),
  },
  {
    id: 'perfect_quiz',
    title: '100% Quiz Perfection',
    description: 'Score a perfect 100% on any completed Study Studio quiz.',
    category: 'quizzes',
    tier: 'gold',
    xpBonus: 75,
    target: 1,
    unitLabel: 'perfect quiz',
    getProgress: ({ profile, attempts = [] }) => {
      const fromAttempts = attempts.filter((a) => a.percentage >= 100).length;
      return Math.min(1, Math.max(profile.perfectQuizCount || 0, fromAttempts));
    },
  },
  {
    id: 'quiz_sharpshooter',
    title: 'Quiz Sharpshooter',
    description: 'Score 80% or higher on 5 completed Study Studio quizzes.',
    category: 'quizzes',
    tier: 'silver',
    xpBonus: 75,
    target: 5,
    unitLabel: 'high scores',
    getProgress: ({ profile, attempts = [] }) => {
      const fromAttempts = attempts.filter((a) => a.percentage >= 80).length;
      return Math.min(5, Math.max(profile.highScoreQuizCount || 0, fromAttempts));
    },
  },
  {
    id: 'flashcard_veteran',
    title: 'Active Recall Veteran',
    description: 'Review 100 flashcards with the SM-2 spaced repetition engine.',
    category: 'mastery',
    tier: 'silver',
    xpBonus: 75,
    target: 100,
    unitLabel: 'cards',
    getProgress: ({ profile }) => Math.min(100, profile.cardsReviewedCount || 0),
  },
  {
    id: 'streak_7',
    title: '7-Day Momentum',
    description: 'Maintain an active study streak for 7 consecutive days.',
    category: 'mastery',
    tier: 'gold',
    xpBonus: 75,
    target: 7,
    unitLabel: 'days',
    getProgress: ({ profile }) => Math.min(7, profile.streakDays || 0),
  },
  {
    id: 'xp_1000',
    title: '1,000 XP Physicist',
    description: 'Earn 1,000 total XP across lessons, quizzes, flashcards & labs.',
    category: 'mastery',
    tier: 'gold',
    xpBonus: 50,
    target: 1000,
    unitLabel: 'XP',
    getProgress: ({ profile }) => Math.min(1000, profile.xp || 0),
  },
  {
    id: 'all_3d_labs',
    title: '3D Lab Explorer',
    description: 'Explore interactive 3D simulations in Physics 1, Physics 2 & Physics 3.',
    category: 'mastery',
    tier: 'bronze',
    xpBonus: 50,
    target: 3,
    unitLabel: 'courses',
    getProgress: ({ profile }) => Math.min(3, (profile.visitedCourses || []).length),
  },
  {
    id: 'study_week_pro',
    title: 'Study Week Finisher',
    description: 'Complete all 10 tasks in the weekly Study Week checklist.',
    category: 'mastery',
    tier: 'gold',
    xpBonus: 100,
    target: 10,
    unitLabel: 'tasks',
    getProgress: ({ profile }) => {
      const checklist = profile.checklist || {};
      return Math.min(10, Object.values(checklist).filter(Boolean).length);
    },
  },
];

export function evaluateNewAchievements(
  profile: UserProfile,
  attempts: QuizAttempt[] = []
): {
  newlyUnlocked: AchievementDefinition[];
  nextAchievements: Partial<Record<AchievementId, number>>;
  bonusXp: number;
} {
  const existing = { ...(profile.achievements || {}) } as Partial<Record<AchievementId, number>>;
  const newlyUnlocked: AchievementDefinition[] = [];
  const now = Date.now();
  let bonusXp = 0;

  for (const def of ACHIEVEMENTS) {
    if (typeof existing[def.id] === 'number' && (existing[def.id] as number) > 0) {
      continue;
    }
    const progress = def.getProgress({ profile, attempts });
    if (progress >= def.target) {
      existing[def.id] = now;
      newlyUnlocked.push(def);
      bonusXp += def.xpBonus;
    }
  }

  return {
    newlyUnlocked,
    nextAchievements: existing,
    bonusXp,
  };
}
