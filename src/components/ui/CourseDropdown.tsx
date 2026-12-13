import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, ChevronDown, GraduationCap } from 'lucide-react';

export interface CourseDropdownOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  count?: number;
  badge?: string;
  visited?: boolean;
  group?: string;
  disabled?: boolean;
}

interface CourseDropdownProps<T extends string = string> {
  value: T;
  options: CourseDropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  prefixLabel?: string;
  label?: string;
  hint?: string;
  error?: string;
  id?: string;
  placeholder?: string;
  icon?: React.ReactNode;
  variant?: 'pill' | 'field';
  size?: 'sm' | 'md';
  disabled?: boolean;
  align?: 'left' | 'right';
  menuMinWidth?: number;
  className?: string;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function CourseDropdown<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  prefixLabel,
  label,
  hint,
  error,
  id,
  placeholder = 'Select an option',
  icon,
  variant = 'pill',
  size = 'md',
  disabled = false,
  align = 'left',
  menuMinWidth,
  className = '',
}: CourseDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const resolvedAriaLabel = ariaLabel || label || prefixLabel || 'Select option';

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minW = menuMinWidth ?? (variant === 'pill' ? 240 : 210);
    const maxAllowedW = Math.max(160, vw - margin * 2);
    const width = Math.min(maxAllowedW, Math.max(rect.width, minW));

    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(margin, Math.min(left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const preferTop = spaceBelow < 200 && spaceAbove > spaceBelow;

    if (preferTop) {
      setCoords({
        left,
        width,
        bottom: vh - rect.top + 6,
        maxHeight: Math.min(300, Math.max(140, spaceAbove)),
        placement: 'top',
      });
    } else {
      setCoords({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(300, Math.max(140, spaceBelow)),
        placement: 'bottom',
      });
    }
  }, [align, menuMinWidth, variant]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, options.length]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const insideTrigger = containerRef.current?.contains(target);
      const insideMenu = menuRef.current?.contains(target);
      if (!insideTrigger && !insideMenu) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (options.length === 0) return;
        setFocusedIndex((prev) => {
          let next = (prev + 1) % options.length;
          let guard = 0;
          while (options[next]?.disabled && guard < options.length) {
            next = (next + 1) % options.length;
            guard++;
          }
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (options.length === 0) return;
        setFocusedIndex((prev) => {
          let next = prev <= 0 ? options.length - 1 : prev - 1;
          let guard = 0;
          while (options[next]?.disabled && guard < options.length) {
            next = next <= 0 ? options.length - 1 : next - 1;
            guard++;
          }
          return next;
        });
      } else if (e.key === 'Home') {
        e.preventDefault();
        const firstIdx = options.findIndex((o) => !o.disabled);
        if (firstIdx >= 0) setFocusedIndex(firstIdx);
      } else if (e.key === 'End') {
        e.preventDefault();
        for (let i = options.length - 1; i >= 0; i--) {
          if (!options[i]?.disabled) {
            setFocusedIndex(i);
            break;
          }
        }
      } else if (e.key === 'Enter' && focusedIndex >= 0 && focusedIndex < options.length) {
        const picked = options[focusedIndex];
        if (!picked || picked.disabled) return;
        e.preventDefault();
        onChange(picked.value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
    };
  }, [open, focusedIndex, options, onChange, updatePosition]);

  useEffect(() => {
    if (!open || focusedIndex < 0) return;
    optionRefs.current[focusedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, focusedIndex]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const handleToggle = () => {
    if (disabled || options.length === 0) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex((o) => o.value === value && !o.disabled);
        const fallback = options.findIndex((o) => !o.disabled);
        setFocusedIndex(idx >= 0 ? idx : fallback);
      }
      return next;
    });
  };

  const renderedIcon =
    icon === undefined ? (
      <GraduationCap className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
    ) : (
      icon
    );

  const heightClass = size === 'sm' ? 'min-h-[38px] py-1.5' : 'min-h-[44px] py-2';
  const shapeClass = variant === 'pill' ? 'rounded-full px-4' : 'rounded-[16px] px-3.5';
  const widthDefaultClass = variant === 'pill' ? 'w-full sm:w-auto sm:min-w-[240px]' : 'w-full';

  const triggerNode = (
    <button
      ref={triggerRef}
      id={controlId}
      type="button"
      disabled={disabled}
      data-sound="tab"
      data-cursor={disabled ? undefined : 'Select'}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listboxId}
      aria-label={resolvedAriaLabel}
      onClick={handleToggle}
      className={`w-full ${heightClass} ${shapeClass} liquid-glass flex items-center justify-between gap-2.5 text-left ${
        size === 'sm' ? 'text-xs sm:text-sm' : 'text-sm'
      } font-semibold text-slate-900 dark:text-white transition-all duration-100 ${
        disabled
          ? 'opacity-55 cursor-not-allowed'
          : open
          ? 'border-[#007AFF]/50 dark:border-sky-400/50 ring-4 ring-[#007AFF]/15 cursor-pointer'
          : 'hover:border-[#007AFF]/45 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20 cursor-pointer'
      } ${error ? 'border-red-500 focus:ring-red-500/20' : ''}`}
    >
      <span className="flex items-center gap-2 min-w-0 flex-1">
        {renderedIcon && <span className="shrink-0 inline-flex items-center">{renderedIcon}</span>}
        {prefixLabel && (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            {prefixLabel}:
          </span>
        )}
        <span className={`truncate ${selectedOption ? '' : 'text-slate-400 dark:text-slate-500 font-normal'}`}>
          {selectedOption?.label ?? placeholder}
        </span>
        {typeof selectedOption?.count === 'number' && (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            ({selectedOption.count})
          </span>
        )}
        {selectedOption?.badge && (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#007AFF]/10 dark:bg-sky-400/15 text-[#0066E6] dark:text-sky-300 shrink-0">
            {selectedOption.badge}
          </span>
        )}
      </span>
      <ChevronDown
        className={`h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
          open ? 'rotate-180 text-[#007AFF] dark:text-sky-400' : ''
        }`}
        aria-hidden="true"
      />
    </button>
  );

  const menuPortal =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={resolvedAriaLabel}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 1200,
            }}
            className={`animate-pop ${
              coords.placement === 'top' ? 'origin-bottom' : 'origin-top'
            } rounded-[22px] bg-white/[0.98] dark:bg-neutral-900/[0.98] backdrop-blur-xl border border-stone-200/90 dark:border-neutral-700/80 p-1.5 shadow-xl overflow-y-auto overscroll-contain`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isFocused = idx === focusedIndex;
              const prevGroup = idx > 0 ? options[idx - 1]?.group : undefined;
              const showGroupHeader = Boolean(opt.group && opt.group !== prevGroup);

              return (
                <React.Fragment key={`${opt.value}-${idx}`}>
                  {showGroupHeader && (
                    <div
                      role="presentation"
                      className={`px-3.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 ${
                        idx > 0 ? 'mt-1 border-t border-slate-900/8 dark:border-white/10' : ''
                      }`}
                    >
                      {opt.group}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    disabled={opt.disabled}
                    aria-selected={isSelected}
                    data-sound="tab"
                    onMouseEnter={() => {
                      if (!opt.disabled) setFocusedIndex(idx);
                    }}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[16px] text-left transition-colors duration-75 ${
                      opt.disabled
                        ? 'opacity-45 cursor-not-allowed text-slate-400 dark:text-slate-500'
                        : isSelected
                        ? 'bg-[#007AFF]/12 dark:bg-sky-400/18 text-[#0066E6] dark:text-sky-300 cursor-pointer'
                        : isFocused
                        ? 'bg-white/75 dark:bg-white/10 text-slate-950 dark:text-white cursor-pointer'
                        : 'text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold break-words">{opt.label}</span>
                        {typeof opt.count === 'number' && (
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                            ({opt.count})
                          </span>
                        )}
                        {opt.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-900/6 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0">
                            {opt.badge}
                          </span>
                        )}
                        {opt.visited && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-label="Visited"
                          />
                        )}
                      </div>
                      {opt.subtitle && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check
                        className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )
      : null;

  if (label || hint || error) {
    return (
      <div ref={containerRef} className={`relative space-y-1.5 w-full ${className}`}>
        {label && (
          <label
            htmlFor={controlId}
            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            {label}
          </label>
        )}
        {triggerNode}
        {error ? (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        ) : hint ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
        ) : null}
        {menuPortal}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative ${widthDefaultClass} ${className}`}>
      {triggerNode}
      {menuPortal}
    </div>
  );
}
