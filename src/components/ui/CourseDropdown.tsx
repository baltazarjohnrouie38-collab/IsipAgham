import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, GraduationCap } from 'lucide-react';

export interface CourseDropdownOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  count?: number;
  badge?: string;
  visited?: boolean;
}

interface CourseDropdownProps<T extends string = string> {
  value: T;
  options: CourseDropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  prefixLabel?: string;
  className?: string;
}

export function CourseDropdown<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel = 'Select physics course',
  prefixLabel,
  className = '',
}: CourseDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
        setFocusedIndex((prev) => (prev + 1) % options.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev <= 0 ? options.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && focusedIndex < options.length) {
        e.preventDefault();
        onChange(options[focusedIndex].value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, focusedIndex, options, onChange]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex((o) => o.value === value);
        setFocusedIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  return (
    <div ref={containerRef} className={`relative w-full sm:w-auto sm:min-w-[240px] ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        data-sound="tab"
        data-cursor="Select"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={handleToggle}
        className="w-full h-11 px-4 rounded-full liquid-glass flex items-center justify-between gap-2.5 text-left text-sm font-semibold text-slate-900 dark:text-white hover:border-[#007AFF]/45 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20 transition-all duration-100 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <GraduationCap className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
          {prefixLabel && (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              {prefixLabel}:
            </span>
          )}
          <span className="truncate">{selectedOption?.label}</span>
          {typeof selectedOption?.count === 'number' && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              ({selectedOption.count})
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

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="animate-pop origin-top absolute left-0 right-0 mt-1.5 rounded-[22px] liquid-glass-strong p-1.5 z-40 shadow-xl"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isFocused = idx === focusedIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-sound="tab"
                onMouseEnter={() => setFocusedIndex(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[16px] text-left transition-colors duration-75 cursor-pointer ${
                  isSelected
                    ? 'bg-[#007AFF]/12 dark:bg-sky-400/18 text-[#0066E6] dark:text-sky-300'
                    : isFocused
                    ? 'bg-white/70 dark:bg-white/10 text-slate-950 dark:text-white'
                    : 'text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold truncate">{opt.label}</span>
                    {typeof opt.count === 'number' && (
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        ({opt.count})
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
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {opt.subtitle}
                    </p>
                  )}
                </div>
                {isSelected && (
                  <Check className="h-4 w-4 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
