import React, { useEffect, useRef } from 'react';

/**
 * Hardware-accelerated Quantum Vector click ring feedback.
 * Preserves crisp native system pointers (default / pointer / text / grab) while giving
 * mouse clicks a subtle cobalt wave-interference pulse with zero layout reflow.
 */
export const InteractiveCursor: React.FC = () => {
  const pulseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    const pulse = pulseRef.current;
    if (!pulse || typeof pulse.animate !== 'function') return;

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
      pulse.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      activeAnim = pulse.animate(
        [
          { opacity: 0.65, transform: `translate3d(${e.clientX}px, ${e.clientY}px, 0) scale(0.55)` },
          { opacity: 0, transform: `translate3d(${e.clientX}px, ${e.clientY}px, 0) scale(1.45)` },
        ],
        {
          duration: 260,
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
        ref={pulseRef}
        className="physics-click-pulse"
        style={{ opacity: 0 }}
      />
    </div>
  );
};
