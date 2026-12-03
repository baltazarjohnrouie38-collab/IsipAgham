import React, { useEffect, useRef } from 'react';

type CursorVariant = 'default' | 'pointer' | 'grab' | 'grabbing' | 'text';

/**
 * Custom JavaScript-driven Dog Paw mouse cursor.
 * - Replaces the default pointer on fine desktop mice with an instant 1:1 SVG dog paw.
 * - Tilts & highlights toe pads dynamically on interactive hover, curls on 3D grab, and stamps a paw on click.
 * - Restores native text cursor automatically inside editable text fields for clean typing.
 */
export const InteractiveCursor: React.FC = () => {
  const pawRef = useRef<HTMLDivElement | null>(null);
  const stampRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    const paw = pawRef.current;
    const stamp = stampRef.current;
    const badge = badgeRef.current;
    if (!paw || !stamp || !badge) return;

    let mouseX = -100;
    let mouseY = -100;
    let visible = false;
    let pressed = false;
    let currentVariant: CursorVariant = 'default';
    let currentLabel = '';
    let stampTimer: number | null = null;
    let rafId: number | null = null;

    const root = document.documentElement;
    root.classList.add('has-paw-cursor');

    const applyState = (variant: CursorVariant, label: string, isPressed: boolean) => {
      paw.dataset.variant = variant;
      paw.dataset.pressed = isPressed ? 'true' : 'false';
      root.dataset.cursorVariant = variant;

      if (variant === 'text') {
        paw.style.opacity = '0';
      } else if (visible) {
        paw.style.opacity = '1';
      }

      if (label && variant !== 'text') {
        badge.textContent = label;
        badge.style.opacity = '1';
      } else {
        badge.style.opacity = '0';
      }
    };

    const inspectTarget = (target: HTMLElement | null) => {
      if (!target) {
        if (currentVariant !== 'default' || currentLabel !== '') {
          currentVariant = 'default';
          currentLabel = '';
          applyState(currentVariant, currentLabel, pressed);
        }
        return;
      }

      const customBadgeEl = target.closest('[data-cursor]') as HTMLElement | null;
      const nextLabel = customBadgeEl?.getAttribute('data-cursor') || '';

      let nextVariant: CursorVariant = 'default';

      if (
        target.closest(
          'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'
        )
      ) {
        nextVariant = 'text';
      } else if (target.closest('canvas, [data-canvas-stage="true"]')) {
        nextVariant = pressed ? 'grabbing' : 'grab';
      } else if (
        target.closest(
          'a, button, [role="button"], [role="tab"], [role="option"], [role="menuitem"], select, summary, label, input[type="range"], input[type="checkbox"], input[type="radio"], [data-interactive], .cursor-pointer, .apple-surface, .liquid-glass, .liquid-glass-strong'
        )
      ) {
        nextVariant = 'pointer';
      }

      if (nextVariant !== currentVariant || nextLabel !== currentLabel) {
        currentVariant = nextVariant;
        currentLabel = nextLabel;
        applyState(currentVariant, currentLabel, pressed);
      }
    };

    const renderPosition = () => {
      rafId = null;
      paw.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        if (visible) {
          visible = false;
          paw.style.opacity = '0';
          root.classList.remove('has-paw-cursor');
        }
        return;
      }

      if (!root.classList.contains('has-paw-cursor')) {
        root.classList.add('has-paw-cursor');
      }

      mouseX = e.clientX;
      mouseY = e.clientY;
      visible = true;

      inspectTarget(e.target as HTMLElement | null);
      if (currentVariant !== 'text') {
        paw.style.opacity = '1';
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(renderPosition);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pressed = true;
      mouseX = e.clientX;
      mouseY = e.clientY;
      inspectTarget(e.target as HTMLElement | null);
      applyState(currentVariant, currentLabel, true);

      if (currentVariant !== 'text') {
        if (stampTimer !== null) window.clearTimeout(stampTimer);
        stamp.classList.remove('is-stamping');
        stamp.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
        stamp.style.opacity = '1';
        void stamp.offsetWidth;
        stamp.classList.add('is-stamping');
        stampTimer = window.setTimeout(() => {
          stamp.classList.remove('is-stamping');
          stamp.style.opacity = '0';
          stampTimer = null;
        }, 320);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pressed = false;
      inspectTarget(e.target as HTMLElement | null);
      applyState(currentVariant, currentLabel, false);
    };

    const handleMouseLeave = () => {
      visible = false;
      paw.style.opacity = '0';
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    document.addEventListener('pointerup', handlePointerUp, { passive: true, capture: true });
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      document.removeEventListener('pointerup', handlePointerUp, { capture: true });
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (stampTimer !== null) window.clearTimeout(stampTimer);
      root.classList.remove('has-paw-cursor');
      delete root.dataset.cursorVariant;
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-[120] hidden md:block" aria-hidden="true">
      {/* Recycled click paw-print stamp */}
      <div ref={stampRef} className="paw-cursor-stamp" style={{ opacity: 0 }}>
        <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current">
          <ellipse cx="7" cy="12" rx="2.6" ry="3.4" transform="rotate(-16 7 12)" />
          <ellipse cx="13" cy="7.5" rx="2.6" ry="3.6" transform="rotate(-5 13 7.5)" />
          <ellipse cx="19.5" cy="7.5" rx="2.6" ry="3.6" transform="rotate(6 19.5 7.5)" />
          <ellipse cx="25" cy="12.5" rx="2.6" ry="3.4" transform="rotate(18 25 12.5)" />
          <path d="M16 13.5c-4 0-7.2 3.3-7.2 6.8 0 2.5 1.8 4.2 4.1 4.2 1.2 0 2.1-.6 3.1-.6s1.9.6 3.1.6c2.3 0 4.1-1.7 4.1-4.2 0-3.5-3.2-6.8-7.2-6.8z" />
        </svg>
      </div>

      {/* Main 1:1 SVG Dog Paw Cursor */}
      <div ref={pawRef} className="paw-cursor" style={{ opacity: 0 }}>
        <svg
          viewBox="0 0 32 32"
          className="paw-cursor-svg h-7 w-7 drop-shadow-[0_2px_4px_rgba(15,23,42,0.28)]"
        >
          {/* Outer crisp white border for light & dark mode readability */}
          <g fill="#1e293b" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round">
            <ellipse cx="6.8" cy="12" rx="2.8" ry="3.6" transform="rotate(-18 6.8 12)" />
            <ellipse cx="12.8" cy="7.2" rx="2.7" ry="3.8" transform="rotate(-6 12.8 7.2)" />
            <ellipse cx="19.4" cy="7.2" rx="2.7" ry="3.8" transform="rotate(6 19.4 7.2)" />
            <ellipse cx="25.2" cy="12.2" rx="2.8" ry="3.6" transform="rotate(18 25.2 12.2)" />
            <path d="M16 13.2c-4.3 0-7.8 3.6-7.8 7.3 0 2.8 2 4.7 4.5 4.7 1.3 0 2.2-.6 3.3-.6s2 .6 3.3.6c2.5 0 4.5-1.9 4.5-4.7 0-3.7-3.5-7.3-7.8-7.3z" />
          </g>
          {/* Inner toe beans & heart pad */}
          <g className="paw-cursor-pads">
            <ellipse cx="6.8" cy="12" rx="1.4" ry="2.0" transform="rotate(-18 6.8 12)" />
            <ellipse cx="12.8" cy="7.2" rx="1.4" ry="2.1" transform="rotate(-6 12.8 7.2)" />
            <ellipse cx="19.4" cy="7.2" rx="1.4" ry="2.1" transform="rotate(6 19.4 7.2)" />
            <ellipse cx="25.2" cy="12.2" rx="1.4" ry="2.0" transform="rotate(18 25.2 12.2)" />
            <path d="M16 15.6c-2.6 0-4.7 2.2-4.7 4.5 0 1.6 1.1 2.7 2.5 2.7.9 0 1.4-.4 2.2-.4s1.3.4 2.2.4c1.4 0 2.5-1.1 2.5-2.7 0-2.3-2.1-4.5-4.7-4.5z" />
          </g>
        </svg>
        <span ref={badgeRef} className="js-cursor-badge" style={{ opacity: 0 }} />
      </div>
    </div>
  );
};
