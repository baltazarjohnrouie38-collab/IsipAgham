import React, { useState } from 'react';
import { Calculator, Delete, Eye, EyeOff, Keyboard, Space } from 'lucide-react';
import { useCalculator } from '../../contexts/CalculatorContext';
import { MathText } from './MathText';

interface EquationKeyboardProps {
  targetRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  open: boolean;
  onToggleOpen: () => void;
  fieldLabel?: string;
  showCalculatorButton?: boolean;
  showLivePreviewToggle?: boolean;
  compact?: boolean;
}

type KeyCategory = 'popular' | 'templates' | 'greek' | 'units';

interface EqKey {
  label: string;
  title: string;
  insert: string;
  latexMacro?: boolean;
  cursorBack?: number;
}

const KEY_CATEGORIES: Array<{ id: KeyCategory; label: string }> = [
  { id: 'popular', label: 'Popular' },
  { id: 'templates', label: 'Equations' },
  { id: 'greek', label: 'Symbols' },
  { id: 'units', label: 'Units' },
];

const KEYS_BY_CATEGORY: Record<KeyCategory, EqKey[]> = {
  popular: [
    { label: 'a/b', title: 'Fraction', insert: '\\frac{}{}', latexMacro: true, cursorBack: 3 },
    { label: '√□', title: 'Square root', insert: '\\sqrt{}', latexMacro: true, cursorBack: 1 },
    { label: 'x²', title: 'Squared', insert: '^{2}', latexMacro: true, cursorBack: 0 },
    { label: 'xⁿ', title: 'Exponent', insert: '^{}', latexMacro: true, cursorBack: 1 },
    { label: 'x₀', title: 'Subscript', insert: '_{}', latexMacro: true, cursorBack: 1 },
    { label: '×10ⁿ', title: 'Scientific notation', insert: '\\times 10^{}', latexMacro: true, cursorBack: 1 },
    { label: 'vec', title: 'Vector arrow', insert: '\\vec{}', latexMacro: true, cursorBack: 1 },
    { label: 'Δ', title: 'Delta (change)', insert: 'Δ' },
    { label: 'θ', title: 'Theta (angle)', insert: 'θ' },
    { label: '°', title: 'Degrees', insert: '°' },
    { label: 'π', title: 'Pi', insert: 'π' },
    { label: 'm/s²', title: 'Acceleration unit', insert: 'm/s²' },
    { label: '=', title: 'Equals', insert: ' = ' },
    { label: '→', title: 'Arrow', insert: ' → ' },
    { label: '$…$', title: 'Wrap LaTeX math delimiters', insert: '$$', cursorBack: 1 },
  ],
  templates: [
    { label: 'Fraction', title: 'Insert fraction', insert: '\\frac{}{}', latexMacro: true, cursorBack: 3 },
    { label: 'Sqrt √', title: 'Square root', insert: '\\sqrt{}', latexMacro: true, cursorBack: 1 },
    { label: 'Vector', title: 'Vector notation', insert: '\\vec{}', latexMacro: true, cursorBack: 1 },
    { label: 'Power', title: 'Exponent', insert: '^{}', latexMacro: true, cursorBack: 1 },
    { label: 'Subscript', title: 'Subscript', insert: '_{}', latexMacro: true, cursorBack: 1 },
    { label: '×10ⁿ', title: 'Power of 10', insert: '\\times 10^{}', latexMacro: true, cursorBack: 1 },
    { label: 'sin θ', title: 'Sine of theta', insert: '\\sin\\theta', latexMacro: true },
    { label: 'cos θ', title: 'Cosine of theta', insert: '\\cos\\theta', latexMacro: true },
    { label: 'tan θ', title: 'Tangent of theta', insert: '\\tan\\theta', latexMacro: true },
    { label: 'Block $$', title: 'Display equation block', insert: '\n$$  $$\n', cursorBack: 4 },
    { label: '±', title: 'Plus or minus', insert: '\\pm ', latexMacro: true },
    { label: '≈', title: 'Approximately equal', insert: '\\approx ', latexMacro: true },
  ],
  greek: [
    { label: 'α', title: 'Alpha', insert: 'α' },
    { label: 'β', title: 'Beta', insert: 'β' },
    { label: 'γ', title: 'Gamma', insert: 'γ' },
    { label: 'Δ', title: 'Delta', insert: 'Δ' },
    { label: 'θ', title: 'Theta', insert: 'θ' },
    { label: 'λ', title: 'Lambda (wavelength)', insert: 'λ' },
    { label: 'μ', title: 'Mu (friction / micro)', insert: 'μ' },
    { label: 'π', title: 'Pi', insert: 'π' },
    { label: 'ρ', title: 'Rho (density / resistivity)', insert: 'ρ' },
    { label: 'σ', title: 'Sigma', insert: 'σ' },
    { label: 'τ', title: 'Tau (torque)', insert: 'τ' },
    { label: 'Φ', title: 'Phi (flux)', insert: 'Φ' },
    { label: 'ω', title: 'Omega (angular velocity)', insert: 'ω' },
    { label: 'Ω', title: 'Ohms (resistance)', insert: 'Ω' },
    { label: 'ε', title: 'Epsilon (permittivity)', insert: 'ε' },
    { label: '≤', title: 'Less than or equal', insert: '≤' },
    { label: '≥', title: 'Greater than or equal', insert: '≥' },
    { label: '≠', title: 'Not equal', insert: '≠' },
  ],
  units: [
    { label: 'm/s', title: 'Velocity', insert: ' m/s' },
    { label: 'm/s²', title: 'Acceleration', insert: ' m/s²' },
    { label: 'N', title: 'Newtons (Force)', insert: ' N' },
    { label: 'J', title: 'Joules (Energy)', insert: ' J' },
    { label: 'W', title: 'Watts (Power)', insert: ' W' },
    { label: 'kg', title: 'Kilograms', insert: ' kg' },
    { label: 'Pa', title: 'Pascals (Pressure)', insert: ' Pa' },
    { label: 'Hz', title: 'Hertz (Frequency)', insert: ' Hz' },
    { label: 'C', title: 'Coulombs (Charge)', insert: ' C' },
    { label: 'V', title: 'Volts (Potential)', insert: ' V' },
    { label: 'A', title: 'Amperes (Current)', insert: ' A' },
    { label: 'Ω', title: 'Ohms (Resistance)', insert: ' Ω' },
    { label: 'T', title: 'Tesla (Magnetic field)', insert: ' T' },
    { label: 'g = 9.8', title: 'Gravity on Earth', insert: 'g = 9.8 m/s²' },
    { label: 'c = 3×10⁸', title: 'Speed of light', insert: 'c = 3×10⁸ m/s' },
  ],
};

function isCursorInsideMath(text: string, cursorPos: number): boolean {
  const before = text.slice(0, cursorPos);
  // Strip escaped dollars
  const cleaned = before.replace(/\\\$/g, '');
  let singleDollars = 0;
  for (let i = 0; i < cleaned.length; i += 1) {
    if (cleaned[i] === '$') {
      if (cleaned[i + 1] === '$') {
        i += 1;
      } else {
        singleDollars += 1;
      }
    }
  }
  return singleDollars % 2 === 1;
}

export const EquationKeyboard: React.FC<EquationKeyboardProps> = ({
  targetRef,
  value,
  onChange,
  open,
  onToggleOpen,
  fieldLabel,
  showCalculatorButton = true,
  showLivePreviewToggle = true,
  compact = false,
}) => {
  const { openCalculator } = useCalculator();
  const [category, setCategory] = useState<KeyCategory>('popular');
  const [showPreview, setShowPreview] = useState(true);

  const insertAtCursor = (
    rawText: string,
    opts?: { latexMacro?: boolean; cursorBack?: number }
  ) => {
    const el = targetRef.current;
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : value.length;

    let textToInsert = rawText;
    let cursorOffsetFromEnd = opts?.cursorBack ?? 0;

    if (opts?.latexMacro && !isCursorInsideMath(value, start)) {
      textToInsert = `$${rawText}$`;
      cursorOffsetFromEnd = (opts?.cursorBack ?? 0) + 1;
    }

    const nextValue = `${value.slice(0, start)}${textToInsert}${value.slice(end)}`;
    onChange(nextValue);

    const nextCaret = Math.max(0, start + textToInsert.length - cursorOffsetFromEnd);
    window.requestAnimationFrame(() => {
      if (targetRef.current) {
        targetRef.current.focus();
        if (typeof targetRef.current.setSelectionRange === 'function') {
          targetRef.current.setSelectionRange(nextCaret, nextCaret);
        }
      }
    });
  };

  const handleBackspace = () => {
    const el = targetRef.current;
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : value.length;

    if (start === 0 && end === 0) return;

    let nextValue = value;
    let nextCaret = start;

    if (start !== end) {
      nextValue = `${value.slice(0, start)}${value.slice(end)}`;
      nextCaret = start;
    } else {
      nextValue = `${value.slice(0, start - 1)}${value.slice(end)}`;
      nextCaret = start - 1;
    }

    onChange(nextValue);
    window.requestAnimationFrame(() => {
      if (targetRef.current) {
        targetRef.current.focus();
        if (typeof targetRef.current.setSelectionRange === 'function') {
          targetRef.current.setSelectionRange(nextCaret, nextCaret);
        }
      }
    });
  };

  const handleOpenCalculatorForField = () => {
    openCalculator({
      insertLabel: 'Insert to field',
      onInsert: (result) => {
        insertAtCursor(result);
      },
    });
  };

  return (
    <div className="space-y-2">
      {/* Compact Trigger Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={open}
            className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              open
                ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-xs'
                : 'bg-white/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-900/12 dark:border-white/15 hover:border-[#007AFF]/50'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{open ? 'Hide Equation Pad' : 'Equation Keyboard'}</span>
          </button>

          {showCalculatorButton && (
            <button
              type="button"
              onClick={handleOpenCalculatorForField}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/80 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#007AFF]/50 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Calculator className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>Calculator</span>
            </button>
          )}
        </div>

        {open && fieldLabel && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Typing into: <strong className="text-slate-700 dark:text-slate-200">{fieldLabel}</strong>
          </span>
        )}
      </div>

      {open && (
        <div
          className={`rounded-2xl border border-slate-900/10 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md ${
            compact ? 'p-2.5' : 'p-3'
          } space-y-2.5 shadow-sm`}
        >
          {/* Category Tabs & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              {KEY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#007AFF] text-white'
                      : 'bg-stone-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {showLivePreviewToggle && (
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  aria-pressed={showPreview}
                  className="min-h-[32px] px-2 rounded-lg border border-slate-900/10 dark:border-white/12 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  {showPreview ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>Preview</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => insertAtCursor(' ')}
                title="Insert space"
                aria-label="Insert space"
                className="min-h-[32px] px-2 rounded-lg border border-slate-900/10 dark:border-white/12 text-slate-600 dark:text-slate-300 inline-flex items-center cursor-pointer"
              >
                <Space className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                title="Backspace"
                aria-label="Backspace"
                className="min-h-[32px] px-2 rounded-lg border border-slate-900/10 dark:border-white/12 text-slate-600 dark:text-slate-300 inline-flex items-center cursor-pointer"
              >
                <Delete className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Responsive Key Grid */}
          <div className="grid grid-cols-4 min-[420px]:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
            {KEYS_BY_CATEGORY[category].map((k) => (
              <button
                key={`${category}-${k.label}`}
                type="button"
                title={k.title}
                onMouseDown={(e) => {
                  // Prevent textarea/input blur on desktop so selection range stays intact
                  e.preventDefault();
                }}
                onClick={() =>
                  insertAtCursor(k.insert, {
                    latexMacro: k.latexMacro,
                    cursorBack: k.cursorBack,
                  })
                }
                className="min-h-[40px] px-1.5 rounded-xl border border-slate-900/10 dark:border-white/12 bg-white dark:bg-neutral-950 hover:border-[#007AFF]/60 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-900 dark:text-neutral-100 active:scale-[0.96] transition-all cursor-pointer truncate"
              >
                {k.label}
              </button>
            ))}
          </div>

          {/* Live KaTeX Preview */}
          {showLivePreviewToggle && showPreview && value.trim() && (
            <div className="rounded-xl border border-blue-200/70 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 px-3 py-2 space-y-0.5 overflow-x-auto max-w-full">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                Equation Preview
              </p>
              <MathText
                text={value}
                className="text-sm text-slate-900 dark:text-neutral-100 leading-relaxed"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
