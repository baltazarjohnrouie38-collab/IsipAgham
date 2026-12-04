import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Atom,
  Calculator as CalculatorIcon,
  Check,
  Copy,
  Delete,
  History,
  X,
} from 'lucide-react';
import { useCalculator } from '../../contexts/CalculatorContext';
import {
  evaluateMathExpression,
  formatCalculatorNumber,
  toFractionString,
  type AngleMode,
  type NotationMode,
} from '../../lib/mathEval';

interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  numericValue: number;
}

type CalcPanelView = 'keypad' | 'constants' | 'history';

const PHYSICS_QUICK_CONSTANTS: Array<{
  label: string;
  token: string;
  valueText: string;
  name: string;
  unit: string;
}> = [
  { label: 'g', token: '9.8', valueText: '9.8', name: 'Gravity (Earth)', unit: 'm/s²' },
  { label: 'π', token: 'π', valueText: '3.14159265', name: 'Pi ratio', unit: '—' },
  { label: 'c', token: '2.9979e8', valueText: '2.998 × 10⁸', name: 'Speed of light', unit: 'm/s' },
  { label: 'G', token: '6.674e-11', valueText: '6.674 × 10⁻¹¹', name: 'Gravitational constant', unit: 'N·m²/kg²' },
  { label: 'kₑ', token: '8.988e9', valueText: '8.988 × 10⁹', name: 'Coulomb constant', unit: 'N·m²/C²' },
  { label: 'e⁻', token: '1.602e-19', valueText: '1.602 × 10⁻¹⁹', name: 'Elementary charge', unit: 'C' },
  { label: 'ε₀', token: '8.854e-12', valueText: '8.854 × 10⁻¹²', name: 'Vacuum permittivity', unit: 'F/m' },
  { label: 'μ₀', token: '1.2566e-6', valueText: '1.257 × 10⁻⁶', name: 'Vacuum permeability', unit: 'T·m/A' },
  { label: 'h', token: '6.626e-34', valueText: '6.626 × 10⁻³⁴', name: 'Planck constant', unit: 'J·s' },
  { label: 'kB', token: '1.381e-23', valueText: '1.381 × 10⁻²³', name: 'Boltzmann constant', unit: 'J/K' },
  { label: 'R', token: '8.314', valueText: '8.314', name: 'Ideal gas constant', unit: 'J/(mol·K)' },
  { label: 'NA', token: '6.022e23', valueText: '6.022 × 10²³', name: 'Avogadro constant', unit: 'mol⁻¹' },
  { label: 'mₑ', token: '9.109e-31', valueText: '9.109 × 10⁻³¹', name: 'Electron mass', unit: 'kg' },
  { label: 'mₚ', token: '1.673e-27', valueText: '1.673 × 10⁻²⁷', name: 'Proton mass', unit: 'kg' },
  { label: 'Patm', token: '101325', valueText: '1.013 × 10⁵', name: '1 atm pressure', unit: 'Pa' },
];

interface UnitConversionOption {
  id: string;
  label: string;
  fromUnit: string;
  toUnit: string;
  convert: (v: number) => number;
}

const UNIT_CONVERSIONS: UnitConversionOption[] = [
  { id: 'kmh_ms', label: 'km/h → m/s', fromUnit: 'km/h', toUnit: 'm/s', convert: (v) => v / 3.6 },
  { id: 'ms_kmh', label: 'm/s → km/h', fromUnit: 'm/s', toUnit: 'km/h', convert: (v) => v * 3.6 },
  { id: 'c_k', label: '°C → K', fromUnit: '°C', toUnit: 'K', convert: (v) => v + 273.15 },
  { id: 'k_c', label: 'K → °C', fromUnit: 'K', toUnit: '°C', convert: (v) => v - 273.15 },
  { id: 'c_f', label: '°C → °F', fromUnit: '°C', toUnit: '°F', convert: (v) => (v * 9) / 5 + 32 },
  { id: 'rpm_rads', label: 'rpm → rad/s', fromUnit: 'rpm', toUnit: 'rad/s', convert: (v) => (v * 2 * Math.PI) / 60 },
  { id: 'deg_rad', label: 'deg → rad', fromUnit: '°', toUnit: 'rad', convert: (v) => (v * Math.PI) / 180 },
  { id: 'rad_deg', label: 'rad → deg', fromUnit: 'rad', toUnit: '°', convert: (v) => (v * 180) / Math.PI },
  { id: 'ev_j', label: 'eV → J', fromUnit: 'eV', toUnit: 'J', convert: (v) => v * 1.602176634e-19 },
  { id: 'j_ev', label: 'J → eV', fromUnit: 'J', toUnit: 'eV', convert: (v) => v / 1.602176634e-19 },
  { id: 'atm_kpa', label: 'atm → kPa', fromUnit: 'atm', toUnit: 'kPa', convert: (v) => v * 101.325 },
  { id: 'kwh_mj', label: 'kWh → MJ', fromUnit: 'kWh', toUnit: 'MJ', convert: (v) => v * 3.6 },
];

export const PhysicsCalculatorModal: React.FC = () => {
  const { isOpen, initialExpression, insertLabel, onInsert, closeCalculator } = useCalculator();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [expression, setExpression] = useState('');
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [notationMode, setNotationMode] = useState<NotationMode>('NORM');
  const [shift2nd, setShift2nd] = useState(false);
  const [showFraction, setShowFraction] = useState(false);
  const [lastAns, setLastAns] = useState<number>(0);
  const [memory, setMemory] = useState<number>(0);
  const [evaluatedError, setEvaluatedError] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activePanel, setActivePanel] = useState<CalcPanelView>('keypad');
  const [copied, setCopied] = useState(false);

  // Unit converter micro-tool inside Constants & Units panel
  const [convId, setConvId] = useState<string>('kmh_ms');
  const [convInput, setConvInput] = useState<string>('72');

  useEffect(() => {
    if (isOpen && initialExpression) {
      setExpression(initialExpression);
      setEvaluatedError(null);
      setJustEvaluated(false);
      setShowFraction(false);
    }
  }, [isOpen, initialExpression]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCalculator();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, closeCalculator]);

  const liveEval = useMemo(() => {
    if (!expression.trim()) return null;
    return evaluateMathExpression(expression, {
      angleMode,
      notationMode,
      ans: lastAns,
      memory,
    });
  }, [expression, angleMode, notationMode, lastAns, memory]);

  const fractionDisplay = useMemo(() => {
    if (!showFraction || !liveEval?.ok) return null;
    return toFractionString(liveEval.value);
  }, [showFraction, liveEval]);

  const insertAtCursor = (token: string, opts?: { replaceOnFreshEval?: boolean }) => {
    setEvaluatedError(null);
    setShowFraction(false);
    const inputEl = inputRef.current;

    if (justEvaluated && opts?.replaceOnFreshEval) {
      setJustEvaluated(false);
      setExpression(token);
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(token.length, token.length);
        }
      });
      return;
    }

    setJustEvaluated(false);

    if (inputEl && document.activeElement === inputEl) {
      const start = inputEl.selectionStart ?? expression.length;
      const end = inputEl.selectionEnd ?? expression.length;
      const next = `${expression.slice(0, start)}${token}${expression.slice(end)}`;
      setExpression(next);
      requestAnimationFrame(() => {
        if (inputRef.current) {
          const pos = start + token.length;
          inputRef.current.focus();
          inputRef.current.setSelectionRange(pos, pos);
        }
      });
      return;
    }

    setExpression((prev) => `${prev}${token}`);
  };

  const handleClear = () => {
    setExpression('');
    setEvaluatedError(null);
    setJustEvaluated(false);
    setShowFraction(false);
  };

  const handleBackspace = () => {
    setEvaluatedError(null);
    setJustEvaluated(false);
    setShowFraction(false);
    setExpression((prev) => {
      if (!prev) return '';
      const fnMatch = prev.match(
        /(asinh\(|acosh\(|atanh\(|atan2\(|sinh\(|cosh\(|tanh\(|asin\(|acos\(|atan\(|hypot\(|pow10\(|log2\(|sin\(|cos\(|tan\(|sqrt\(|cbrt\(|log\(|ln\(|abs\(|exp\(|nCr\(|nPr\(|mod\(|ans)$/
      );
      if (fnMatch) {
        return prev.slice(0, prev.length - fnMatch[0].length);
      }
      return prev.slice(0, -1);
    });
  };

  const handleEvaluate = () => {
    if (!expression.trim()) return;
    const res = evaluateMathExpression(expression, {
      angleMode,
      notationMode,
      ans: lastAns,
      memory,
    });
    if (!res.ok) {
      setEvaluatedError(res.error);
      return;
    }
    setEvaluatedError(null);
    setShowFraction(false);
    setLastAns(res.value);
    setHistory((prev) => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        expression,
        result: res.formatted,
        numericValue: res.value,
      },
      ...prev.slice(0, 19),
    ]);
    setExpression(res.formatted);
    setJustEvaluated(true);
  };

  const getCurrentNumericValue = (): number | null => {
    if (liveEval?.ok) return liveEval.value;
    if (!expression.trim()) return lastAns;
    return null;
  };

  const handleMemoryOp = (op: 'MC' | 'MR' | 'M+' | 'M-') => {
    setEvaluatedError(null);
    if (op === 'MC') {
      setMemory(0);
      return;
    }
    if (op === 'MR') {
      insertAtCursor(formatCalculatorNumber(memory, notationMode), { replaceOnFreshEval: true });
      return;
    }
    const val = getCurrentNumericValue();
    if (val === null) return;
    setMemory((prev) => (op === 'M+' ? prev + val : prev - val));
  };

  const cycleAngleMode = () => {
    setAngleMode((m) => (m === 'DEG' ? 'RAD' : m === 'RAD' ? 'GRAD' : 'DEG'));
  };

  const cycleNotationMode = () => {
    setNotationMode((n) => (n === 'NORM' ? 'SCI' : n === 'SCI' ? 'ENG' : 'NORM'));
  };

  const activeResultText = useMemo(() => {
    if (fractionDisplay) return fractionDisplay;
    if (liveEval?.ok) return liveEval.formatted;
    if (expression.trim()) return expression.trim();
    return formatCalculatorNumber(lastAns, notationMode);
  }, [fractionDisplay, liveEval, expression, lastAns, notationMode]);

  const handleCopyResult = async () => {
    if (!activeResultText || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(activeResultText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleInsertResult = () => {
    if (!onInsert) return;
    const res = expression.trim()
      ? evaluateMathExpression(expression, { angleMode, notationMode, ans: lastAns, memory })
      : null;
    const valueToInsert = res?.ok ? res.formatted : activeResultText;
    if (!valueToInsert) return;
    onInsert(valueToInsert);
    closeCalculator();
  };

  const toggleSign = () => {
    setEvaluatedError(null);
    setExpression((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return '-';
      if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
        return trimmed.slice(2, -1);
      }
      if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(trimmed)) {
        return trimmed.startsWith('-') ? trimmed.slice(1) : `-${trimmed}`;
      }
      return `-(${trimmed})`;
    });
  };

  const activeConversion =
    UNIT_CONVERSIONS.find((c) => c.id === convId) || UNIT_CONVERSIONS[0];
  const convertedValue = useMemo(() => {
    const num = Number(convInput);
    if (!Number.isFinite(num)) return null;
    return formatCalculatorNumber(activeConversion.convert(num), notationMode);
  }, [convInput, activeConversion, notationMode]);

  if (!isOpen || typeof document === 'undefined') return null;

  const scientificKeys = shift2nd
    ? [
        { label: 'sin⁻¹', insert: 'asin(', fresh: true },
        { label: 'cos⁻¹', insert: 'acos(', fresh: true },
        { label: 'tan⁻¹', insert: 'atan(', fresh: true },
        { label: '10ˣ', insert: 'pow10(', fresh: true },
        { label: 'eˣ', insert: 'exp(', fresh: true },
        { label: 'x³', insert: '^3', fresh: false },
        { label: '³√x', insert: 'cbrt(', fresh: true },
        { label: 'n!', insert: '!', fresh: false },
        { label: 'sinh', insert: 'sinh(', fresh: true },
        { label: 'cosh', insert: 'cosh(', fresh: true },
        { label: 'tanh', insert: 'tanh(', fresh: true },
        { label: 'hypot', insert: 'hypot(', fresh: true },
        { label: 'atan2', insert: 'atan2(', fresh: true },
        { label: 'nCr', insert: 'nCr(', fresh: true },
        { label: 'nPr', insert: 'nPr(', fresh: true },
      ]
    : [
        { label: 'sin', insert: 'sin(', fresh: true },
        { label: 'cos', insert: 'cos(', fresh: true },
        { label: 'tan', insert: 'tan(', fresh: true },
        { label: 'log', insert: 'log(', fresh: true },
        { label: 'ln', insert: 'ln(', fresh: true },
        { label: 'x²', insert: '^2', fresh: false },
        { label: '√x', insert: 'sqrt(', fresh: true },
        { label: 'xʸ', insert: '^', fresh: false },
        { label: '1/x', insert: '^(-1)', fresh: false },
        { label: '|x|', insert: 'abs(', fresh: true },
        { label: 'π', insert: 'π', fresh: true },
        { label: 'e', insert: 'e', fresh: true },
        { label: '×10ⁿ', insert: 'E', fresh: false },
        { label: '(', insert: '(', fresh: true },
        { label: ')', insert: ')', fresh: false },
      ];

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/55 backdrop-blur-sm animate-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="physics-calculator-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeCalculator();
        }
      }}
    >
      <div className="liquid-glass-strong w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-sky-400/15 dark:text-sky-300 flex items-center justify-center shrink-0">
              <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="physics-calculator-title"
                className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate"
              >
                Scientific Physics Calculator
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Trig, Hyperbolic, Combinatorics, Vectors, Constants &amp; SI Units
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleAngleMode}
              title="Tap to switch angle unit (DEG / RAD / GRAD)"
              aria-label={`Angle mode ${angleMode}, tap to switch`}
              className="min-h-[34px] px-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/85 dark:bg-white/10 text-[11px] font-bold text-[#007AFF] dark:text-sky-300 cursor-pointer"
            >
              {angleMode}
            </button>
            <button
              type="button"
              onClick={cycleNotationMode}
              title="Tap to switch display notation (NORM / SCI / ENG)"
              aria-label={`Notation mode ${notationMode}, tap to switch`}
              className="min-h-[34px] px-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/85 dark:bg-white/10 text-[11px] font-bold text-amber-700 dark:text-amber-300 cursor-pointer"
            >
              {notationMode}
            </button>
            <button
              type="button"
              onClick={closeCalculator}
              aria-label="Close calculator"
              className="h-8.5 w-8.5 rounded-lg bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs: Keypad / Constants & Units / History */}
        <div className="px-3.5 pt-2.5 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900/6 dark:bg-white/8">
            <button
              type="button"
              onClick={() => setActivePanel('keypad')}
              className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activePanel === 'keypad'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalculatorIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keypad</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('constants')}
              className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activePanel === 'constants'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Atom className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Constants &amp; Units</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('history')}
              className={`min-h-[34px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activePanel === 'history'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>History ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2.5">
          {/* Dual-Line Scientific Display Screen (always visible) */}
          <div className="rounded-2xl border border-slate-900/12 dark:border-white/15 bg-white/95 dark:bg-slate-950/90 p-3 space-y-1.5 shadow-inner">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2 tabular-nums">
                <span>{angleMode}</span>
                <span>·</span>
                <span>{notationMode}</span>
                {memory !== 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      M={formatCalculatorNumber(memory, notationMode)}
                    </span>
                  </>
                )}
              </div>
              <span className="tabular-nums truncate">
                ANS={formatCalculatorNumber(lastAns, notationMode)}
              </span>
            </div>

            <input
              ref={inputRef}
              type="text"
              value={expression}
              onChange={(e) => {
                setEvaluatedError(null);
                setJustEvaluated(false);
                setShowFraction(false);
                setExpression(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleEvaluate();
                }
              }}
              placeholder="Type or tap (e.g. hypot(3,4), 20*sin(37), nCr(8,3))"
              aria-label="Scientific calculator expression"
              className="w-full bg-transparent text-right font-mono text-base sm:text-lg font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/75 dark:border-white/10">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyResult()}
                  className="min-h-[30px] px-2 rounded-lg border border-slate-900/10 dark:border-white/15 bg-slate-50 dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                {liveEval?.ok && toFractionString(liveEval.value) && (
                  <button
                    type="button"
                    onClick={() => setShowFraction((f) => !f)}
                    title="Toggle Fraction / Decimal display"
                    className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      showFraction
                        ? 'bg-[#007AFF] text-white border-[#007AFF]'
                        : 'border-slate-900/10 dark:border-white/15 bg-slate-50 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    S⇔D
                  </button>
                )}
                {onInsert && (
                  <button
                    type="button"
                    onClick={handleInsertResult}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#007AFF] text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <ArrowDownToLine className="h-3 w-3" />
                    <span>{insertLabel || 'Insert'}</span>
                  </button>
                )}
              </div>

              <span
                className={`font-mono text-lg sm:text-xl font-bold tabular-nums truncate ${
                  evaluatedError
                    ? 'text-red-600 dark:text-red-400 text-xs sm:text-sm'
                    : 'text-[#007AFF] dark:text-sky-300'
                }`}
              >
                {evaluatedError
                  ? evaluatedError
                  : fractionDisplay
                  ? `= ${fractionDisplay}`
                  : liveEval?.ok
                  ? `= ${liveEval.formatted}`
                  : '= 0'}
              </span>
            </div>
          </div>

          {activePanel === 'constants' && (
            <div className="space-y-3">
              {/* Quick SI & Physics Unit Converter */}
              <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-900/65 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400" />
                    Quick SI &amp; Physics Unit Converter
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Choose unit conversion"
                    value={convId}
                    onChange={(e) => setConvId(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {UNIT_CONVERSIONS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="any"
                      value={convInput}
                      onChange={(e) => setConvInput(e.target.value)}
                      aria-label="Value to convert"
                      className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-900 dark:text-white"
                    />
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {activeConversion.fromUnit}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="font-mono text-sm font-bold text-[#007AFF] dark:text-sky-300 tabular-nums truncate">
                    = {convertedValue ?? '—'} {activeConversion.toUnit}
                  </p>
                  {convertedValue && (
                    <button
                      type="button"
                      onClick={() => {
                        insertAtCursor(convertedValue, { replaceOnFreshEval: true });
                        setActivePanel('keypad');
                      }}
                      className="min-h-[32px] px-2.5 rounded-lg bg-[#007AFF] text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Use in Calc
                    </button>
                  )}
                </div>
              </div>

              {/* 15 DepEd Physics Constants Directory */}
              <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-900/65 p-3 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  DepEd Physics 1–3 Constants (tap to insert)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {PHYSICS_QUICK_CONSTANTS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => {
                        insertAtCursor(c.token, { replaceOnFreshEval: true });
                        setActivePanel('keypad');
                      }}
                      className="text-left px-2.5 py-2 rounded-xl border border-slate-900/8 dark:border-white/10 bg-white/90 dark:bg-slate-950/80 hover:border-[#007AFF]/60 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {c.label} · {c.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                          {c.valueText} {c.unit !== '—' ? c.unit : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activePanel === 'history' && (
            <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-900/65 p-3 space-y-2 min-h-[220px]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Calculation Tape (tap expression or result to reuse)
                </p>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Press = on any equation to record your calculation steps here.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-white/10 max-h-64 overflow-y-auto">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setExpression(item.expression);
                          setJustEvaluated(false);
                          setActivePanel('keypad');
                        }}
                        className="font-mono text-slate-700 dark:text-slate-300 hover:text-[#007AFF] truncate text-left cursor-pointer"
                      >
                        {item.expression}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExpression(item.result);
                          setJustEvaluated(true);
                          setActivePanel('keypad');
                        }}
                        className="font-mono font-bold text-[#007AFF] dark:text-sky-300 shrink-0 hover:underline cursor-pointer"
                      >
                        = {item.result}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activePanel === 'keypad' && (
            <>
              {/* Quick Constants Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {PHYSICS_QUICK_CONSTANTS.slice(0, 8).map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={`${c.name}: ${c.valueText} ${c.unit}`}
                    onClick={() => insertAtCursor(c.token, { replaceOnFreshEval: true })}
                    className="min-h-[32px] px-2.5 rounded-lg bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#007AFF]/60 shrink-0 cursor-pointer"
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* 2nd Shift + Memory Strip + Comma */}
              <div className="grid grid-cols-6 gap-1.5">
                <button
                  type="button"
                  onClick={() => setShift2nd((s) => !s)}
                  aria-pressed={shift2nd}
                  className={`min-h-[36px] rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                    shift2nd
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-amber-500/12 dark:bg-amber-400/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  2nd
                </button>
                {(['MC', 'MR', 'M+', 'M-'] as const).map((memOp) => (
                  <button
                    key={memOp}
                    type="button"
                    onClick={() => handleMemoryOp(memOp)}
                    className="min-h-[36px] rounded-lg bg-white/75 dark:bg-white/8 border border-slate-900/10 dark:border-white/12 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                  >
                    {memOp}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => insertAtCursor(', ')}
                  title="Comma separator for hypot(x,y), atan2(y,x), nCr(n,r)"
                  className="min-h-[36px] rounded-lg bg-white/75 dark:bg-white/8 border border-slate-900/10 dark:border-white/12 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  ,
                </button>
              </div>

              {/* High-Function Scientific Grid (5 columns x 3 rows, switches with 2nd key) */}
              <div className="grid grid-cols-5 gap-1.5">
                {scientificKeys.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() =>
                      insertAtCursor(btn.insert, {
                        replaceOnFreshEval: btn.fresh,
                      })
                    }
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold active:scale-[0.96] transition-transform cursor-pointer ${
                      shift2nd
                        ? 'border-amber-500/25 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-950/40'
                        : 'border-slate-900/10 dark:border-white/12 bg-white/70 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Primary Numeric & Operator Keypad */}
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[44px] rounded-xl bg-red-500/12 dark:bg-red-500/20 text-red-700 dark:text-red-300 font-bold text-sm active:scale-[0.96] cursor-pointer"
                >
                  AC
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace"
                  className="min-h-[44px] rounded-xl bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-[0.96] cursor-pointer"
                >
                  <Delete className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleSign}
                  className="min-h-[44px] rounded-xl bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-800 dark:text-slate-100 font-semibold text-sm active:scale-[0.96] cursor-pointer"
                >
                  ±
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('÷')}
                  className="min-h-[44px] rounded-xl bg-blue-500/14 dark:bg-sky-500/20 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
                >
                  ÷
                </button>

                {['7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => insertAtCursor(d, { replaceOnFreshEval: true })}
                    className="min-h-[44px] rounded-xl bg-white/95 dark:bg-white/12 border border-slate-900/10 dark:border-white/12 text-slate-950 dark:text-white font-bold text-base tabular-nums active:scale-[0.96] cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => insertAtCursor('×')}
                  className="min-h-[44px] rounded-xl bg-blue-500/14 dark:bg-sky-500/20 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
                >
                  ×
                </button>

                {['4', '5', '6'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => insertAtCursor(d, { replaceOnFreshEval: true })}
                    className="min-h-[44px] rounded-xl bg-white/95 dark:bg-white/12 border border-slate-900/10 dark:border-white/12 text-slate-950 dark:text-white font-bold text-base tabular-nums active:scale-[0.96] cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => insertAtCursor('-')}
                  className="min-h-[44px] rounded-xl bg-blue-500/14 dark:bg-sky-500/20 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
                >
                  −
                </button>

                {['1', '2', '3'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => insertAtCursor(d, { replaceOnFreshEval: true })}
                    className="min-h-[44px] rounded-xl bg-white/95 dark:bg-white/12 border border-slate-900/10 dark:border-white/12 text-slate-950 dark:text-white font-bold text-base tabular-nums active:scale-[0.96] cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => insertAtCursor('+')}
                  className="min-h-[44px] rounded-xl bg-blue-500/14 dark:bg-sky-500/20 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
                >
                  +
                </button>

                <button
                  type="button"
                  onClick={() => insertAtCursor('0', { replaceOnFreshEval: true })}
                  className="min-h-[44px] rounded-xl bg-white/95 dark:bg-white/12 border border-slate-900/10 dark:border-white/12 text-slate-950 dark:text-white font-bold text-base tabular-nums active:scale-[0.96] cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('.')}
                  className="min-h-[44px] rounded-xl bg-white/95 dark:bg-white/12 border border-slate-900/10 dark:border-white/12 text-slate-950 dark:text-white font-bold text-base active:scale-[0.96] cursor-pointer"
                >
                  .
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('ans', { replaceOnFreshEval: true })}
                  className="min-h-[44px] rounded-xl bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-800 dark:text-slate-100 font-bold text-xs active:scale-[0.96] cursor-pointer"
                >
                  ANS
                </button>
                <button
                  type="button"
                  onClick={handleEvaluate}
                  className="min-h-[44px] rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white font-bold text-lg shadow-sm active:scale-[0.96] cursor-pointer"
                >
                  =
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
