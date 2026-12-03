import { useEffect, useState } from 'react';

export interface IosIslandPayload {
  title: string;
  subtitle?: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'neutral';
}

export interface IosAuthTransitionPayload {
  mode: 'login' | 'signup' | 'logout' | 'deleted';
  username?: string;
}

export const IOS_ISLAND_EVENT = 'isipagham:ios-island';
export const IOS_AUTH_TRANSITION_EVENT = 'isipagham:ios-auth-transition';

export function triggerIosIsland(payload: IosIslandPayload): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<IosIslandPayload>(IOS_ISLAND_EVENT, { detail: payload }));
}

export function triggerIosAuthTransition(payload: IosAuthTransitionPayload): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<IosAuthTransitionPayload>(IOS_AUTH_TRANSITION_EVENT, { detail: payload })
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function prefersReducedTransparency(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

export function useTabBarScrollMinimize(): boolean {
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || prefersReducedMotion()) return;

    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      if (y <= 32) {
        setMinimized(false);
      } else if (y - lastY > 14 && y > 96) {
        setMinimized(true);
      } else if (lastY - y > 12) {
        setMinimized(false);
      }
      lastY = y;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return minimized;
}

export function useIosInteractiveEffects(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let scrollRafId: number | null = null;
    let activeTouchAnim: Animation | null = null;

    const updateScrollAttr = () => {
      scrollRafId = null;
      const scrolled = window.scrollY > 18;
      if (scrolled) {
        document.documentElement.dataset.iosScrolled = 'true';
      } else {
        delete document.documentElement.dataset.iosScrolled;
      }
    };

    const handleScroll = () => {
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(updateScrollAttr);
      }
    };

    updateScrollAttr();

    const rippleEl = document.createElement('span');
    rippleEl.className = 'ios-touch-ripple';
    rippleEl.style.opacity = '0';
    rippleEl.style.left = '-100px';
    rippleEl.style.top = '-100px';
    document.body.appendChild(rippleEl);

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest(
        'button, a, [role="button"], [role="tab"], [data-ios-press]'
      ) as HTMLElement | null;

      if (!interactive) return;
      if (
        (interactive as HTMLButtonElement).disabled ||
        interactive.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }

      const isTouch = e.pointerType === 'touch';
      if (isTouch && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(6);
        } catch {
          // Ignore vibration permission errors
        }
      }

      if (!isTouch || prefersReducedMotion() || prefersReducedTransparency()) return;

      const x = e.clientX;
      const y = e.clientY;
      if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) return;

      rippleEl.style.left = `${x}px`;
      rippleEl.style.top = `${y}px`;
      if (typeof rippleEl.animate === 'function') {
        activeTouchAnim?.cancel();
        activeTouchAnim = rippleEl.animate(
          [
            { opacity: 0.52, transform: 'translate(-50%, -50%) scale(0.28)' },
            { opacity: 0, transform: 'translate(-50%, -50%) scale(1.9)' },
          ],
          { duration: 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
        );
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('scroll', handleScroll);
      if (scrollRafId !== null) window.cancelAnimationFrame(scrollRafId);
      activeTouchAnim?.cancel();
      rippleEl.remove();
      delete document.documentElement.dataset.iosScrolled;
    };
  }, []);
}
