import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

const BASE_FIELD_CLASS =
  'w-full rounded-[14px] bg-white/75 dark:bg-slate-950/60 backdrop-blur-md border border-white/80 dark:border-white/15 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20 focus:border-[#007AFF] dark:focus:border-[#3898FF] transition-all';

interface FieldWrapperProps {
  label?: string;
  hint?: string;
  error?: string;
  id?: string;
  children: React.ReactNode;
}

const FieldWrapper: React.FC<FieldWrapperProps> = ({ label, hint, error, id, children }) => (
  <div className="space-y-1.5">
    {label && (
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-800 dark:text-slate-200"
      >
        {label}
      </label>
    )}
    {children}
    {error ? (
      <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
    ) : hint ? (
      <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    ) : null}
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    return (
      <FieldWrapper label={label} hint={hint} error={error} id={inputId}>
        <input
          ref={ref}
          id={inputId}
          className={`min-h-[44px] ${BASE_FIELD_CLASS} ${
            error ? 'border-red-500 focus:ring-red-500/20' : ''
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const areaId = id || generatedId;
    return (
      <FieldWrapper label={label} hint={hint} error={error} id={areaId}>
        <textarea
          ref={ref}
          id={areaId}
          className={`${BASE_FIELD_CLASS} min-h-[110px] resize-y ${
            error ? 'border-red-500 focus:ring-red-500/20' : ''
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  }
);
Textarea.displayName = 'Textarea';

interface ParsedSelectOption {
  value: string;
  label: string;
  subtitle?: string;
  disabled?: boolean;
  groupLabel?: string;
}

function extractNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function parseSelectChildren(
  children: React.ReactNode,
  groupLabel?: string
): ParsedSelectOption[] {
  const result: ParsedSelectOption[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...parseSelectChildren(fragProps.children, groupLabel));
      return;
    }

    if (child.type === 'optgroup') {
      const optGroupProps = child.props as {
        label?: string;
        children?: React.ReactNode;
      };
      result.push(...parseSelectChildren(optGroupProps.children, optGroupProps.label));
      return;
    }

    if (child.type === 'option') {
      const optProps = child.props as React.OptionHTMLAttributes<HTMLOptionElement> & {
        'data-subtitle'?: string;
      };
      const text = extractNodeText(optProps.children).trim();
      const val =
        optProps.value !== undefined && optProps.value !== null
          ? String(optProps.value)
          : text;
      result.push({
        value: val,
        label: text || val,
        subtitle: optProps['data-subtitle'],
        disabled: Boolean(optProps.disabled),
        groupLabel,
      });
    }
  });

  return result;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  variant?: 'field' | 'pill';
  compact?: boolean;
  icon?: React.ReactNode;
  prefixLabel?: string;
  wrapperClassName?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  hint,
  error,
  id,
  className = '',
  wrapperClassName = '',
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  name,
  variant = 'field',
  compact = false,
  icon,
  prefixLabel,
  'aria-label': ariaLabel,
}) => {
  const generatedId = useId();
  const selectId = id || generatedId;
  const listboxId = `${selectId}-listbox`;

  const options = useMemo(() => parseSelectChildren(children), [children]);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue !== undefined) return String(defaultValue);
    return options[0]?.value ?? '';
  });

  const currentValue = isControlled ? String(value) : internalValue;
  const selectedOption =
    options.find((opt) => opt.value === currentValue) ?? options[0];

  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const updateMenuPosition = () => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;

    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(140, Math.min(300, availableSpace - 6));

    const maxAllowedWidth = Math.max(180, window.innerWidth - margin * 2);
    const width = Math.min(Math.max(rect.width, compact ? 185 : 220), maxAllowedWidth);
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - width - margin);
    }

    if (openUpward) {
      setMenuStyle({
        bottom: window.innerHeight - rect.top + 6,
        left,
        width,
        maxHeight,
        openUpward: true,
      });
    } else {
      setMenuStyle({
        top: rect.bottom + 6,
        left,
        width,
        maxHeight,
        openUpward: false,
      });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;

    const selectedIdx = options.findIndex((o) => o.value === currentValue);
    if (selectedIdx >= 0) {
      const timer = window.setTimeout(() => {
        optionRefs.current[selectedIdx]?.scrollIntoView({ block: 'nearest' });
      }, 15);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open, currentValue, options]);

  const commitValue = (nextVal: string) => {
    if (!isControlled) {
      setInternalValue(nextVal);
    }
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextVal, name: name || '' },
        currentTarget: { value: nextVal, name: name || '' },
      } as unknown as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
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
          for (let step = 1; step <= options.length; step++) {
            const candidate = (prev + step) % options.length;
            if (!options[candidate]?.disabled) return candidate;
          }
          return prev;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (options.length === 0) return;
        setFocusedIndex((prev) => {
          const start = prev <= 0 ? options.length : prev;
          for (let step = 1; step <= options.length; step++) {
            const candidate = (start - step + options.length) % options.length;
            if (!options[candidate]?.disabled) return candidate;
          }
          return prev;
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
      } else if (
        (e.key === 'Enter' || e.key === ' ') &&
        focusedIndex >= 0 &&
        focusedIndex < options.length
      ) {
        const opt = options[focusedIndex];
        if (opt && !opt.disabled) {
          e.preventDefault();
          commitValue(opt.value);
        }
      } else if (e.key === 'Tab') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      updateMenuPosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, focusedIndex, options, currentValue, name]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex((o) => o.value === currentValue);
        setFocusedIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  const triggerShapeClass =
    variant === 'pill'
      ? compact
        ? 'h-10 px-3.5 rounded-full text-xs sm:text-sm'
        : 'h-11 px-4 rounded-full text-sm'
      : compact
      ? 'min-h-[38px] px-3 py-1.5 rounded-[12px] text-xs'
      : 'min-h-[44px] px-3.5 py-2 rounded-[14px] text-base sm:text-sm';

  return (
    <FieldWrapper label={label} hint={hint} error={error} id={selectId}>
      <div className={`relative ${wrapperClassName}`}>
        {name && <input type="hidden" name={name} value={currentValue} />}
        <button
          ref={triggerRef}
          id={selectId}
          type="button"
          disabled={disabled}
          data-sound="tab"
          data-cursor="Select"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={ariaLabel || label}
          onClick={handleToggle}
          className={`w-full liquid-glass flex items-center justify-between gap-2.5 text-left font-semibold text-slate-900 dark:text-white hover:border-[#007AFF]/45 focus:outline-none focus:ring-4 focus:ring-[#007AFF]/20 transition-all duration-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${triggerShapeClass} ${
            error ? 'border-red-500 focus:ring-red-500/20' : ''
          } ${className}`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {icon && <span className="shrink-0 flex items-center">{icon}</span>}
            {prefixLabel && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                {prefixLabel}:
              </span>
            )}
            <span className="truncate">{selectedOption?.label ?? 'Select...'}</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180 text-[#007AFF] dark:text-sky-400' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {open &&
          menuStyle &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel || label || 'Options'}
              style={{
                position: 'fixed',
                top: menuStyle.top,
                bottom: menuStyle.bottom,
                left: menuStyle.left,
                width: menuStyle.width,
                maxHeight: menuStyle.maxHeight,
                zIndex: 1200,
              }}
              className={`animate-pop ${
                menuStyle.openUpward ? 'origin-bottom' : 'origin-top'
              } rounded-[22px] bg-white/[0.98] dark:bg-neutral-900/[0.98] backdrop-blur-xl border border-stone-200/90 dark:border-neutral-700/80 p-1.5 shadow-2xl overflow-y-auto overscroll-contain`}
            >
              {options.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isFocused = idx === focusedIndex;
                const prevGroup = idx > 0 ? options[idx - 1]?.groupLabel : undefined;
                const showGroupHeader = Boolean(opt.groupLabel && opt.groupLabel !== prevGroup);

                return (
                  <React.Fragment key={`${opt.value}-${idx}`}>
                    {showGroupHeader && (
                      <div className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {opt.groupLabel}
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
                      onMouseEnter={() => setFocusedIndex(idx)}
                      onClick={() => {
                        if (!opt.disabled) commitValue(opt.value);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[16px] text-left transition-colors duration-75 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[#007AFF]/12 dark:bg-sky-400/18 text-[#0066E6] dark:text-sky-300'
                          : isFocused
                          ? 'bg-white/70 dark:bg-white/10 text-slate-950 dark:text-white'
                          : 'text-slate-800 dark:text-slate-100 hover:bg-white/60 dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug break-words">
                          {opt.label}
                        </span>
                        {opt.subtitle && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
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
          )}
      </div>
    </FieldWrapper>
  );
};
