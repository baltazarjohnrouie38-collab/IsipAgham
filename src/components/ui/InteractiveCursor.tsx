import React, { useEffect, useRef } from 'react';

/**
 * Hardware-accelerated Dog Paw cursor enhancer.
 * The dog paw mouse pointer itself is rendered at 0ms OS latency via CSS `cursor: url(...)`.
 * This component adds only a zero-reflow click paw-print stamp on mouse clicks (never tracks pointermove).
 */
export const InteractiveCursor: React.FC = () => {
  const stampRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    const stamp = stampRef.current;
    if (!stamp || typeof stamp.animate !== 'function') return;

    let activeAnim: Animation | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button > 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'
        )
      ) {
        return;
      }

      activeAnim?.cancel();
      stamp.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      activeAnim = stamp.animate(
        [
          { opacity: 0.72, transform: `translate3d(${e.clientX}px, ${e.clientY}px, 0) scale(0.72)` },
          { opacity: 0, transform: `translate3d(${e.clientX}px, ${e.clientY}px, 0) scale(1.38)` },
        ],
        {
          duration: 240,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'forwards',
        }
      );
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      activeAnim?.cancel();
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-[120] hidden md:block" aria-hidden="true">
      <div
        ref={stampRef}
        className="paw-cursor-stamp"
        style={{ opacity: 0 }}
      >
        <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current">
          <ellipse cx="7" cy="12" rx="2.6" ry="3.4" transform="rotate(-16 7 12)" />
          <ellipse cx="13" cy="7.5" rx="2.6" ry="3.6" transform="rotate(-5 13 7.5)" />
          <ellipse cx="19.5" cy="7.5" rx="2.6" ry="3.6" transform="rotate(6 19.5 7.5)" />
          <ellipse cx="25" cy="12.5" rx="2.6" ry="3.4" transform="rotate(18 25 12.5)" />
          <path d="M16 13.5c-4 0-7.2 3.3-7.2 6.8 0 2.5 1.8 4.2 4.1 4.2 1.2 0 2.1-.6 3.1-.6s1.9.6 3.1.6c2.3 0 4.1-1.7 4.1-4.2 0-3.5-3.2-6.8-7.2-6.8z" />
        </svg>
      </div>
    </div>
  );
};
