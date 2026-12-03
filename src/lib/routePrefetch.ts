import type React from 'react';

type PageModule = Promise<{ default: React.ComponentType }>;

export const pageLoaders = {
  home: () => import('../pages/HomePage') as PageModule,
  lessons: () => import('../pages/LessonsPage') as PageModule,
  lessonDetail: () => import('../pages/LessonDetailPage') as PageModule,
  formulas: () => import('../pages/FormulasPage') as PageModule,
  study: () => import('../pages/StudyPage') as PageModule,
  visualizer: () => import('../pages/VisualizerPage') as PageModule,
  ai: () => import('../pages/AiTutorPage') as PageModule,
  profile: () => import('../pages/ProfilePage') as PageModule,
  checklist: () => import('../pages/ChecklistPage') as PageModule,
  notifications: () => import('../pages/NotificationsPage') as PageModule,
};

const warmedPaths = new Set<string>();

export function prefetchRoute(to: string): void {
  const path = to.split('?')[0];
  if (warmedPaths.has(path)) return;
  warmedPaths.add(path);

  if (path === '/') {
    void pageLoaders.home().catch(() => undefined);
  } else if (path === '/lessons') {
    void pageLoaders.lessons().catch(() => undefined);
    void pageLoaders.lessonDetail().catch(() => undefined);
  } else if (path.startsWith('/lessons/')) {
    void pageLoaders.lessonDetail().catch(() => undefined);
  } else if (path === '/formulas') {
    void pageLoaders.formulas().catch(() => undefined);
  } else if (path === '/study') {
    void pageLoaders.study().catch(() => undefined);
  } else if (path === '/visualizer') {
    void pageLoaders.visualizer().catch(() => undefined);
  } else if (path === '/ai') {
    void pageLoaders.ai().catch(() => undefined);
  } else if (path === '/profile') {
    void pageLoaders.profile().catch(() => undefined);
  } else if (path === '/checklist') {
    void pageLoaders.checklist().catch(() => undefined);
  } else if (path === '/notifications') {
    void pageLoaders.notifications().catch(() => undefined);
  }
}

export function prefetchAllRoutes(): void {
  Object.values(pageLoaders).forEach((loader) => {
    void loader().catch(() => undefined);
  });
}
