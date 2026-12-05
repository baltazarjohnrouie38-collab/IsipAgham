import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Atom,
  Calculator as CalculatorIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Delete,
  FunctionSquare,
  History,
  X,
} from 'lucide-react';
import { useCalculator } from '../../contexts/CalculatorContext';
import { CourseDropdown } from './CourseDropdown';
import {
  autoCloseParentheses,
  evaluateMathExpression,
  formatCalculatorNumber,
  formatDmsString,
  formatPrettyExpression,
  polarToRect,
  rectToPolar,
  solveLinear2x2,
  solveQuadratic,
  toExactScientificForm,
  type AngleMode,
  type NotationMode,
} from '../../lib/mathEval';

interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  numericValue: number;
  angleMode: AngleMode;
}

type CalcPanelView = 'keypad' | 'solver' | 'constants' | 'history';
type SolverSubMode = 'quadratic' | 'linear2' | 'vector';
type VarSlot = 'A' | 'B' | 'C' | 'X' | 'Y';
const VAR_SLOTS: VarSlot[] = ['A', 'B', 'C', 'X', 'Y'];

const PHYSICS_QUICK_CONSTANTS: Array<{
  label: string;
  token: string;
  valueText: string;
  name: string;
  unit: string;
}> = [
  { label: 'g', token: '9.8', valueText: '9.8', name: 'Gravity (Earth)', unit: 'm/s²' },
  { label: 'π', token: 'π', valueText: '3.14159265', name: 'Pi ratio', unit: '—' },
  { label: 'c', token: '2.99792458E8', valueText: '2.998 × 10⁸', name: 'Speed of light', unit: 'm/s' },
  { label: 'G', token: '6.6743E-11', valueText: '6.674 × 10⁻¹¹', name: 'Gravitational constant', unit: 'N·m²/kg²' },
  { label: 'kₑ', token: '8.98755E9', valueText: '8.988 × 10⁹', name: 'Coulomb constant', unit: 'N·m²/C²' },
  { label: 'e⁻', token: '1.60218E-19', valueText: '1.602 × 10⁻¹⁹', name: 'Elementary charge', unit: 'C' },
  { label: 'ε₀', token: '8.85419E-12', valueText: '8.854 × 10⁻¹²', name: 'Vacuum permittivity', unit: 'F/m' },
  { label: 'μ₀', token: '1.25664E-6', valueText: '1.257 × 10⁻⁶', name: 'Vacuum permeability', unit: 'T·m/A' },
  { label: 'h', token: '6.62607E-34', valueText: '6.626 × 10⁻³⁴', name: 'Planck constant', unit: 'J·s' },
  { label: 'ħ', token: '1.05457E-34', valueText: '1.055 × 10⁻³⁴', name: 'Reduced Planck', unit: 'J·s' },
  { label: 'kB', token: '1.38065E-23', valueText: '1.381 × 10⁻²³', name: 'Boltzmann constant', unit: 'J/K' },
  { label: 'R', token: '8.31446', valueText: '8.314', name: 'Ideal gas constant', unit: 'J/(mol·K)' },
  { label: 'NA', token: '6.02214E23', valueText: '6.022 × 10²³', name: 'Avogadro constant', unit: 'mol⁻¹' },
  { label: 'mₑ', token: '9.10938E-31', valueText: '9.109 × 10⁻³¹', name: 'Electron mass', unit: 'kg' },
  { label: 'mₚ', token: '1.67262E-27', valueText: '1.673 × 10⁻²⁷', name: 'Proton mass', unit: 'kg' },
  { label: 'Patm', token: '101325', valueText: '1.013 × 10⁵', name: '1 atm pressure', unit: 'Pa' },
  { label: 'σ', token: '5.67037E-8', valueText: '5.670 × 10⁻⁸', name: 'Stefan-Boltzmann', unit: 'W/(m²·K⁴)' },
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
  const cursorRangeRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });

  const [expression, setExpression] = useState('');
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [notationMode, setNotationMode] = useState<NotationMode>('NORM');
  const [fixDecimals, setFixDecimals] = useState<number | null>(null);
  const [shift2nd, setShift2nd] = useState(false);
  const [hypMode, setHypMode] = useState(false);
  const [storePending, setStorePending] = useState(false);
  const [displayMode, setDisplayMode] = useState<'dec' | 'exact' | 'dms'>('dec');
  const [lastAns, setLastAns] = useState<number>(0);
  const [memory, setMemory] = useState<number>(0);
  const [variables, setVariables] = useState<Record<VarSlot, number>>({
    A: 0,
    B: 0,
    C: 0,
    X: 0,
    Y: 0,
  });
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [evaluatedError, setEvaluatedError] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activePanel, setActivePanel] = useState<CalcPanelView>('keypad');
  const [copied, setCopied] = useState(false);

  // Solver states
  const [solverSubMode, setSolverSubMode] = useState<SolverSubMode>('quadratic');
  const [quadA, setQuadA] = useState('1');
  const [quadB, setQuadB] = useState('-5');
  const [quadC, setQuadC] = useState('6');
  const [linA1, setLinA1] = useState('2');
  const [linB1, setLinB1] = useState('1');
  const [linC1, setLinC1] = useState('5');
  const [linA2, setLinA2] = useState('1');
  const [linB2, setLinB2] = useState('-1');
  const [linC2, setLinC2] = useState('1');
  const [vecDirection, setVecDirection] = useState<'pol' | 'rec'>('pol');
  const [vecFirst, setVecFirst] = useState('3');
  const [vecSecond, setVecSecond] = useState('4');

  // Unit converter state
  const [convId, setConvId] = useState<string>('kmh_ms');
  const [convInput, setConvInput] = useState<string>('72');

  useEffect(() => {
    if (isOpen && initialExpression) {
      setExpression(initialExpression);
      cursorRangeRef.current = {
        start: initialExpression.length,
        end: initialExpression.length,
      };
      setEvaluatedError(null);
      setJustEvaluated(false);
      setDisplayMode('dec');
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

  const showTransientStatus = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 1800);
  };

  const syncCursorFromInput = () => {
    const el = inputRef.current;
    if (!el) return;
    cursorRangeRef.current = {
      start: el.selectionStart ?? expression.length,
      end: el.selectionEnd ?? expression.length,
    };
  };

  const moveCursor = (delta: -1 | 1) => {
    const currentPos = cursorRangeRef.current.start;
    const nextPos = Math.max(0, Math.min(expression.length, currentPos + delta));
    cursorRangeRef.current = { start: nextPos, end: nextPos };
    setJustEvaluated(false);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const liveEval = useMemo(() => {
    const trimmed = expression.trim();
    if (!trimmed) return null;
    return evaluateMathExpression(autoCloseParentheses(trimmed), {
      angleMode,
      notationMode,
      fixDecimals,
      ans: lastAns,
      memory,
      variables,
    });
  }, [expression, angleMode, notationMode, fixDecimals, lastAns, memory, variables]);

  const exactFormDisplay = useMemo(() => {
    if (displayMode !== 'exact' || !liveEval?.ok) return null;
    return toExactScientificForm(liveEval.value);
  }, [displayMode, liveEval]);

  const dmsDisplay = useMemo(() => {
    if (displayMode !== 'dms' || !liveEval?.ok) return null;
    return formatDmsString(liveEval.value);
  }, [displayMode, liveEval]);

  const prettyExpression = useMemo(() => formatPrettyExpression(expression), [expression]);

  const insertAtCursor = (token: string, opts?: { replaceOnFreshEval?: boolean }) => {
    setEvaluatedError(null);
    setDisplayMode('dec');
    setStorePending(false);

    if (justEvaluated && opts?.replaceOnFreshEval) {
      setJustEvaluated(false);
      setExpression(token);
      cursorRangeRef.current = { start: token.length, end: token.length };
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(token.length, token.length);
        }
      });
      return;
    }

    setJustEvaluated(false);

    const safeStart = Math.max(0, Math.min(expression.length, cursorRangeRef.current.start));
    const safeEnd = Math.max(safeStart, Math.min(expression.length, cursorRangeRef.current.end));
    const next = `${expression.slice(0, safeStart)}${token}${expression.slice(safeEnd)}`;
    const nextPos = safeStart + token.length;

    setExpression(next);
    cursorRangeRef.current = { start: nextPos, end: nextPos };

    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleClear = () => {
    setExpression('');
    cursorRangeRef.current = { start: 0, end: 0 };
    setEvaluatedError(null);
    setJustEvaluated(false);
    setDisplayMode('dec');
    setStorePending(false);
  };

  const handleBackspace = () => {
    setEvaluatedError(null);
    setJustEvaluated(false);
    setDisplayMode('dec');
    setStorePending(false);

    if (!expression) return;

    const start = Math.max(0, Math.min(expression.length, cursorRangeRef.current.start));
    const end = Math.max(start, Math.min(expression.length, cursorRangeRef.current.end));

    let next = expression;
    let nextPos = start;

    if (start !== end) {
      next = `${expression.slice(0, start)}${expression.slice(end)}`;
      nextPos = start;
    } else if (start > 0) {
      const before = expression.slice(0, start);
      const after = expression.slice(start);
      const tokenMatch = before.match(
        /(randint\(|asinh\(|acosh\(|atanh\(|atan2\(|pow10\(|sinh\(|cosh\(|tanh\(|asin\(|acos\(|atan\(|acsc\(|asec\(|acot\(|hypot\(|log2\(|logb\(|root\(|cbrt\(|sqrt\(|mean\(|rand\(|sin\(|cos\(|tan\(|csc\(|sec\(|cot\(|log\(|ln\(|abs\(|exp\(|ncr\(|npr\(|mod\(|dms\(|gcd\(|lcm\(|ans|\*10\^|\^\(-1\))$/i
      );
      const cutLen = tokenMatch ? tokenMatch[0].length : 1;
      next = `${before.slice(0, before.length - cutLen)}${after}`;
      nextPos = before.length - cutLen;
    }

    setExpression(next);
    cursorRangeRef.current = { start: nextPos, end: nextPos };
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleEvaluate = () => {
    if (!expression.trim()) return;
    const balanced = autoCloseParentheses(expression.trim());
    const res = evaluateMathExpression(balanced, {
      angleMode,
      notationMode,
      fixDecimals,
      ans: lastAns,
      memory,
      variables,
    });
    if (!res.ok) {
      setEvaluatedError(res.error);
      return;
    }
    setEvaluatedError(null);
    setDisplayMode('dec');
    setStorePending(false);
    setLastAns(res.value);
    setHistory((prev) => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        expression: balanced,
        result: res.formatted,
        numericValue: res.value,
        angleMode,
      },
      ...prev.slice(0, 29),
    ]);
    setExpression(res.formatted);
    cursorRangeRef.current = { start: res.formatted.length, end: res.formatted.length };
    setJustEvaluated(true);
  };

  const getCurrentNumericValue = (): number | null => {
    if (liveEval?.ok) return liveEval.value;
    if (!expression.trim()) return lastAns;
    return null;
  };

  const handleMemoryOp = (op: 'MC' | 'MR' | 'M+' | 'M-') => {
    setEvaluatedError(null);
    setStorePending(false);
    if (op === 'MC') {
      setMemory(0);
      showTransientStatus('Memory cleared (M = 0)');
      return;
    }
    if (op === 'MR') {
      insertAtCursor(formatCalculatorNumber(memory, notationMode, fixDecimals), {
        replaceOnFreshEval: true,
      });
      return;
    }
    const val = getCurrentNumericValue();
    if (val === null) return;
    const nextMem = op === 'M+' ? memory + val : memory - val;
    setMemory(nextMem);
    showTransientStatus(`M = ${formatCalculatorNumber(nextMem, notationMode, fixDecimals)}`);
  };

  const handleVariableTap = (slot: VarSlot) => {
    if (storePending) {
      const val = getCurrentNumericValue();
      setStorePending(false);
      if (val === null) {
        setEvaluatedError('Evaluate a valid value first before storing');
        return;
      }
      setVariables((prev) => ({ ...prev, [slot]: val }));
      showTransientStatus(
        `Stored ${formatCalculatorNumber(val, notationMode, fixDecimals)} → ${slot}`
      );
      return;
    }
    insertAtCursor(slot, { replaceOnFreshEval: true });
  };

  const cycleAngleMode = () => {
    setAngleMode((m) => (m === 'DEG' ? 'RAD' : m === 'RAD' ? 'GRAD' : 'DEG'));
  };

  const cycleNotationMode = () => {
    setNotationMode((n) => (n === 'NORM' ? 'SCI' : n === 'SCI' ? 'ENG' : 'NORM'));
  };

  const cycleFixMode = () => {
    setFixDecimals((prev) => {
      if (prev === null) return 2;
      if (prev === 2) return 3;
      if (prev === 3) return 4;
      return null;
    });
  };

  const activeResultText = useMemo(() => {
    if (dmsDisplay) return dmsDisplay;
    if (exactFormDisplay) return exactFormDisplay;
    if (liveEval?.ok) return liveEval.formatted;
    if (expression.trim()) return expression.trim();
    return formatCalculatorNumber(lastAns, notationMode, fixDecimals);
  }, [dmsDisplay, exactFormDisplay, liveEval, expression, lastAns, notationMode, fixDecimals]);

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
      ? evaluateMathExpression(autoCloseParentheses(expression.trim()), {
          angleMode,
          notationMode,
          fixDecimals,
          ans: lastAns,
          memory,
          variables,
        })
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
      let next = '';
      if (!trimmed) {
        next = '-';
      } else if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
        next = trimmed.slice(2, -1);
      } else if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(trimmed)) {
        next = trimmed.startsWith('-') ? trimmed.slice(1) : `-${trimmed}`;
      } else {
        next = `-(${trimmed})`;
      }
      cursorRangeRef.current = { start: next.length, end: next.length };
      return next;
    });
  };

  // Computed solver outputs
  const quadraticResult = useMemo(
    () => solveQuadratic(Number(quadA), Number(quadB), Number(quadC), notationMode),
    [quadA, quadB, quadC, notationMode]
  );

  const linearResult = useMemo(
    () =>
      solveLinear2x2(
        Number(linA1),
        Number(linB1),
        Number(linC1),
        Number(linA2),
        Number(linB2),
        Number(linC2),
        notationMode
      ),
    [linA1, linB1, linC1, linA2, linB2, linC2, notationMode]
  );

  const vectorResult = useMemo(() => {
    const a = Number(vecFirst);
    const b = Number(vecSecond);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    if (vecDirection === 'pol') {
      const { r, theta } = rectToPolar(a, b, angleMode);
      return {
        label1: 'r (mag)',
        val1: formatCalculatorNumber(r, notationMode, fixDecimals),
        label2: `θ (${angleMode})`,
        val2: formatCalculatorNumber(theta, notationMode, fixDecimals),
      };
    }
    const { x, y } = polarToRect(a, b, angleMode);
    return {
      label1: 'x-comp',
      val1: formatCalculatorNumber(x, notationMode, fixDecimals),
      label2: 'y-comp',
      val2: formatCalculatorNumber(y, notationMode, fixDecimals),
    };
  }, [vecDirection, vecFirst, vecSecond, angleMode, notationMode, fixDecimals]);

  const activeConversion =
    UNIT_CONVERSIONS.find((c) => c.id === convId) || UNIT_CONVERSIONS[0];
  const convertedValue = useMemo(() => {
    const num = Number(convInput);
    if (!Number.isFinite(num)) return null;
    return formatCalculatorNumber(activeConversion.convert(num), notationMode, fixDecimals);
  }, [convInput, activeConversion, notationMode, fixDecimals]);

  if (!isOpen || typeof document === 'undefined') return null;

  const trigRow = (() => {
    if (hypMode && shift2nd) {
      return [
        { label: 'sinh⁻¹', insert: 'asinh(', fresh: true, hint: 'Inverse hyperbolic sine' },
        { label: 'cosh⁻¹', insert: 'acosh(', fresh: true, hint: 'Inverse hyperbolic cosine' },
        { label: 'tanh⁻¹', insert: 'atanh(', fresh: true, hint: 'Inverse hyperbolic tangent' },
      ];
    }
    if (hypMode) {
      return [
        { label: 'sinh', insert: 'sinh(', fresh: true, hint: 'Hyperbolic sine' },
        { label: 'cosh', insert: 'cosh(', fresh: true, hint: 'Hyperbolic cosine' },
        { label: 'tanh', insert: 'tanh(', fresh: true, hint: 'Hyperbolic tangent' },
      ];
    }
    if (shift2nd) {
      return [
        { label: 'sin⁻¹', insert: 'asin(', fresh: true, hint: 'Arcsine' },
        { label: 'cos⁻¹', insert: 'acos(', fresh: true, hint: 'Arccosine' },
        { label: 'tan⁻¹', insert: 'atan(', fresh: true, hint: 'Arctangent' },
      ];
    }
    return [
      { label: 'sin', insert: 'sin(', fresh: true, hint: 'Sine' },
      { label: 'cos', insert: 'cos(', fresh: true, hint: 'Cosine' },
      { label: 'tan', insert: 'tan(', fresh: true, hint: 'Tangent' },
    ];
  })();

  const scientificKeys: Array<{
    label: string;
    insert: string;
    fresh: boolean;
    hint?: string;
    accent?: 'shift' | 'hyp';
  }> = [
    // Row 1
    shift2nd
      ? { label: 'cot', insert: 'cot(', fresh: true, hint: 'Cotangent', accent: 'shift' }
      : { label: 'x⁻¹', insert: '^(-1)', fresh: false, hint: 'Reciprocal 1/x' },
    shift2nd
      ? { label: '³√x', insert: 'cbrt(', fresh: true, hint: 'Cube root', accent: 'shift' }
      : { label: '√x', insert: 'sqrt(', fresh: true, hint: 'Square root' },
    shift2nd
      ? { label: 'x³', insert: '^3', fresh: false, hint: 'Cube power', accent: 'shift' }
      : { label: 'x²', insert: '^2', fresh: false, hint: 'Square power' },
    shift2nd
      ? { label: 'ʸ√x', insert: 'root(', fresh: true, hint: 'root(n, x): nth root of x', accent: 'shift' }
      : { label: 'xʸ', insert: '^', fresh: false, hint: 'Power exponent' },
    shift2nd
      ? { label: '10ˣ', insert: 'pow10(', fresh: true, hint: '10 to the power x', accent: 'shift' }
      : { label: 'log', insert: 'log(', fresh: true, hint: 'Base-10 logarithm' },

    // Row 2
    shift2nd
      ? { label: 'eˣ', insert: 'exp(', fresh: true, hint: 'Exponential e^x', accent: 'shift' }
      : { label: 'ln', insert: 'ln(', fresh: true, hint: 'Natural logarithm (base e)' },
    shift2nd
      ? { label: 'log₂', insert: 'log2(', fresh: true, hint: 'Base-2 logarithm', accent: 'shift' }
      : { label: 'logₐ', insert: 'logb(', fresh: true, hint: 'logb(base, x): custom base log' },
    { ...trigRow[0], accent: shift2nd ? 'shift' : hypMode ? 'hyp' : undefined },
    { ...trigRow[1], accent: shift2nd ? 'shift' : hypMode ? 'hyp' : undefined },
    { ...trigRow[2], accent: shift2nd ? 'shift' : hypMode ? 'hyp' : undefined },

    // Row 3
    { label: '(', insert: '(', fresh: true, hint: 'Open parenthesis' },
    { label: ')', insert: ')', fresh: false, hint: 'Close parenthesis' },
    shift2nd
      ? { label: 'nPr', insert: 'nPr(', fresh: true, hint: 'nPr(n, r) permutations', accent: 'shift' }
      : { label: 'x!', insert: '!', fresh: false, hint: 'Factorial' },
    shift2nd
      ? { label: 'nCr', insert: 'nCr(', fresh: true, hint: 'nCr(n, r) combinations', accent: 'shift' }
      : { label: '|x|', insert: 'abs(', fresh: true, hint: 'Absolute value' },
    shift2nd
      ? { label: '°′″', insert: 'dms(', fresh: true, hint: 'dms(deg, min, sec) → decimal', accent: 'shift' }
      : { label: ',', insert: ', ', fresh: false, hint: 'Argument comma separator' },

    // Row 4
    shift2nd
      ? { label: 'τ', insert: 'tau', fresh: true, hint: '2π (tau)', accent: 'shift' }
      : { label: 'π', insert: 'π', fresh: true, hint: 'Pi (3.14159...)' },
    shift2nd
      ? { label: 'g', insert: '9.8', fresh: true, hint: 'Earth gravity 9.8 m/s²', accent: 'shift' }
      : { label: 'e', insert: 'e', fresh: true, hint: "Euler's number (2.71828...)" },
    { label: '×10ⁿ', insert: '*10^', fresh: false, hint: 'Scientific notation (×10^)' },
    shift2nd
      ? { label: 'mod', insert: 'mod(', fresh: true, hint: 'mod(a, b) remainder', accent: 'shift' }
      : { label: '%', insert: '%', fresh: false, hint: 'Percent (/100)' },
    shift2nd
      ? { label: 'θ(y,x)', insert: 'atan2(', fresh: true, hint: 'atan2(y, x) vector angle', accent: 'shift' }
      : { label: 'Pol(x,y)', insert: 'hypot(', fresh: true, hint: 'hypot(x, y) resultant magnitude' },
  ];

  const exactAvailable = Boolean(liveEval?.ok && toExactScientificForm(liveEval.value));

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
      <div className="liquid-glass-strong w-full sm:max-w-[540px] rounded-t-[28px] sm:rounded-[28px] max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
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
                SHIFT · HYP · Variables · Solver · Constants · SI Units
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleAngleMode}
              title="Tap to switch angle unit (DEG / RAD / GRAD)"
              aria-label={`Angle mode ${angleMode}, tap to switch`}
              className="min-h-[32px] px-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/85 dark:bg-white/10 text-[11px] font-bold text-[#007AFF] dark:text-sky-300 cursor-pointer"
            >
              {angleMode}
            </button>
            <button
              type="button"
              onClick={cycleNotationMode}
              title="Tap to switch display notation (NORM / SCI / ENG)"
              aria-label={`Notation mode ${notationMode}, tap to switch`}
              className="min-h-[32px] px-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/85 dark:bg-white/10 text-[11px] font-bold text-amber-700 dark:text-amber-300 cursor-pointer"
            >
              {notationMode}
            </button>
            <button
              type="button"
              onClick={closeCalculator}
              aria-label="Close calculator"
              className="h-8 w-8 rounded-lg bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/15 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4-Mode Calculator Switcher */}
        <div className="px-3.5 pt-2 shrink-0">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/6 dark:bg-white/8">
            <button
              type="button"
              onClick={() => setActivePanel('keypad')}
              className={`min-h-[34px] px-1 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activePanel === 'keypad'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalculatorIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Calc</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('solver')}
              className={`min-h-[34px] px-1 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activePanel === 'solver'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <FunctionSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Solver</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('constants')}
              className={`min-h-[34px] px-1 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activePanel === 'constants'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Atom className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Const &amp; SI</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('history')}
              className={`min-h-[34px] px-1 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activePanel === 'history'
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tape ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Calculator Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          {/* Dual-Line Natural LCD Screen */}
          <div className="rounded-2xl border border-slate-900/12 dark:border-white/15 bg-[#f7faf6] dark:bg-slate-950/95 p-3 space-y-1 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                <span className="text-[#007AFF] dark:text-sky-400">{angleMode}</span>
                <span>·</span>
                <span>{notationMode}</span>
                {fixDecimals !== null && (
                  <>
                    <span>·</span>
                    <span className="text-violet-700 dark:text-violet-300">FIX {fixDecimals}</span>
                  </>
                )}
                {shift2nd && (
                  <>
                    <span>·</span>
                    <span className="text-amber-600 dark:text-amber-300">2nd</span>
                  </>
                )}
                {hypMode && (
                  <>
                    <span>·</span>
                    <span className="text-cyan-700 dark:text-cyan-300">HYP</span>
                  </>
                )}
                {storePending && (
                  <>
                    <span>·</span>
                    <span className="text-rose-600 dark:text-rose-400">STO→tap A..Y</span>
                  </>
                )}
                {memory !== 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      M={formatCalculatorNumber(memory, notationMode, fixDecimals)}
                    </span>
                  </>
                )}
              </div>
              <span className="tabular-nums truncate">
                ANS={formatCalculatorNumber(lastAns, notationMode, fixDecimals)}
              </span>
            </div>

            {statusBanner && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 text-right">
                {statusBanner}
              </p>
            )}

            {prettyExpression && prettyExpression !== expression.trim() && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 text-right truncate">
                {prettyExpression}
              </p>
            )}

            <input
              ref={inputRef}
              type="text"
              value={expression}
              onChange={(e) => {
                setEvaluatedError(null);
                setJustEvaluated(false);
                setDisplayMode('dec');
                setExpression(e.target.value);
                cursorRangeRef.current = {
                  start: e.target.selectionStart ?? e.target.value.length,
                  end: e.target.selectionEnd ?? e.target.value.length,
                };
              }}
              onSelect={syncCursorFromInput}
              onClick={syncCursorFromInput}
              onKeyUp={syncCursorFromInput}
              onBlur={syncCursorFromInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleEvaluate();
                }
              }}
              placeholder="0  (e.g. 20*sin(37), root(3,27), nCr(8,3))"
              aria-label="Scientific calculator expression"
              className="w-full bg-transparent text-right font-mono text-base sm:text-lg font-semibold text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyResult()}
                  className="min-h-[30px] px-2 rounded-lg border border-slate-900/10 dark:border-white/15 bg-white dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={!exactAvailable}
                  onClick={() => setDisplayMode((m) => (m === 'exact' ? 'dec' : 'exact'))}
                  title="Convert between exact fraction/radical/π form and decimal"
                  className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    displayMode === 'exact'
                      ? 'bg-[#007AFF] text-white border-[#007AFF]'
                      : 'border-slate-900/10 dark:border-white/15 bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  S⇔D
                </button>
                <button
                  type="button"
                  disabled={!liveEval?.ok}
                  onClick={() => setDisplayMode((m) => (m === 'dms' ? 'dec' : 'dms'))}
                  title="Convert result between Decimal Degrees and ° ′ ″ (DMS)"
                  className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    displayMode === 'dms'
                      ? 'bg-[#007AFF] text-white border-[#007AFF]'
                      : 'border-slate-900/10 dark:border-white/15 bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  °′″
                </button>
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
                className={`font-mono text-lg sm:text-xl font-bold tabular-nums break-all text-right ml-auto ${
                  evaluatedError
                    ? 'text-red-600 dark:text-red-400 text-xs sm:text-sm'
                    : 'text-[#007AFF] dark:text-sky-300'
                }`}
              >
                {evaluatedError
                  ? evaluatedError
                  : dmsDisplay
                  ? `= ${dmsDisplay}`
                  : exactFormDisplay
                  ? `= ${exactFormDisplay}`
                  : liveEval?.ok
                  ? `= ${liveEval.formatted}`
                  : '= 0'}
              </span>
            </div>
          </div>

          {/* 1. REAL SCIENTIFIC KEYPAD */}
          {activePanel === 'keypad' && (
            <div className="space-y-1.5">
              {/* Hardware Modifiers & Cursor Control Row */}
              <div className="grid grid-cols-6 gap-1.5">
                <button
                  type="button"
                  onClick={() => setShift2nd((s) => !s)}
                  aria-pressed={shift2nd}
                  title="Toggle 2nd / SHIFT alternate functions"
                  className={`min-h-[34px] rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                    shift2nd
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-amber-500/12 dark:bg-amber-400/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  SHIFT
                </button>
                <button
                  type="button"
                  onClick={() => setHypMode((h) => !h)}
                  aria-pressed={hypMode}
                  title="Toggle Hyperbolic trig (sinh, cosh, tanh & inverses)"
                  className={`min-h-[34px] rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                    hypMode
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                      : 'bg-cyan-500/12 dark:bg-cyan-400/15 border-cyan-500/30 text-cyan-800 dark:text-cyan-300'
                  }`}
                >
                  HYP
                </button>
                <button
                  type="button"
                  onClick={() => moveCursor(-1)}
                  aria-label="Move cursor left"
                  title="Move cursor left"
                  className="min-h-[34px] rounded-lg bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCursor(1)}
                  aria-label="Move cursor right"
                  title="Move cursor right"
                  className="min-h-[34px] rounded-lg bg-white/80 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setStorePending((s) => !s)}
                  aria-pressed={storePending}
                  title="Store current value into A, B, C, X, or Y"
                  className={`min-h-[34px] rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                    storePending
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-white/80 dark:bg-white/10 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  STO
                </button>
                <button
                  type="button"
                  onClick={cycleFixMode}
                  title="Cycle fixed decimal places (FLT / FIX 2 / 3 / 4)"
                  className={`min-h-[34px] rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    fixDecimals !== null
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white/80 dark:bg-white/10 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {fixDecimals !== null ? `FIX ${fixDecimals}` : 'FLT'}
                </button>
              </div>

              {/* Memory & Variable Registers Row */}
              <div className="grid grid-cols-9 gap-1">
                {(['MC', 'MR', 'M+', 'M-'] as const).map((memOp) => (
                  <button
                    key={memOp}
                    type="button"
                    onClick={() => handleMemoryOp(memOp)}
                    className="min-h-[32px] rounded-lg bg-white/75 dark:bg-white/8 border border-slate-900/10 dark:border-white/12 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer"
                  >
                    {memOp}
                  </button>
                ))}
                {VAR_SLOTS.map((slot) => {
                  const hasVal = variables[slot] !== 0;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => handleVariableTap(slot)}
                      title={
                        storePending
                          ? `Store result in ${slot}`
                          : `${slot} = ${formatCalculatorNumber(variables[slot], notationMode, fixDecimals)} (tap to insert)`
                      }
                      className={`min-h-[32px] rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                        storePending
                          ? 'border-rose-500/50 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200'
                          : hasVal
                          ? 'border-[#007AFF]/40 bg-blue-50/80 dark:bg-blue-950/45 text-[#007AFF] dark:text-sky-300'
                          : 'border-slate-900/10 dark:border-white/12 bg-white/75 dark:bg-white/8 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>

              {/* 5x4 Real Scientific Functions Matrix */}
              <div className="grid grid-cols-5 gap-1.5">
                {scientificKeys.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    title={btn.hint}
                    onClick={() =>
                      insertAtCursor(btn.insert, {
                        replaceOnFreshEval: btn.fresh,
                      })
                    }
                    className={`min-h-[38px] px-1 rounded-xl border text-[11px] sm:text-xs font-semibold active:scale-[0.96] transition-transform cursor-pointer truncate ${
                      btn.accent === 'shift'
                        ? 'border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 hover:bg-amber-100/80'
                        : btn.accent === 'hyp'
                        ? 'border-cyan-500/30 bg-cyan-50/80 dark:bg-cyan-950/30 text-cyan-950 dark:text-cyan-200 hover:bg-cyan-100/80'
                        : 'border-slate-900/10 dark:border-white/12 bg-white/75 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Primary Numeric & Operator Keypad */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[44px] rounded-xl bg-red-500/14 dark:bg-red-500/22 text-red-700 dark:text-red-300 font-bold text-sm active:scale-[0.96] cursor-pointer"
                >
                  AC
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace"
                  className="min-h-[44px] rounded-xl bg-white/85 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-[0.96] cursor-pointer"
                >
                  <Delete className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleSign}
                  className="min-h-[44px] rounded-xl bg-white/85 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-800 dark:text-slate-100 font-semibold text-sm active:scale-[0.96] cursor-pointer"
                >
                  ±
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('÷')}
                  className="min-h-[44px] rounded-xl bg-blue-500/15 dark:bg-sky-500/22 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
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
                  className="min-h-[44px] rounded-xl bg-blue-500/15 dark:bg-sky-500/22 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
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
                  className="min-h-[44px] rounded-xl bg-blue-500/15 dark:bg-sky-500/22 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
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
                  className="min-h-[44px] rounded-xl bg-blue-500/15 dark:bg-sky-500/22 text-[#007AFF] dark:text-sky-300 font-bold text-base active:scale-[0.96] cursor-pointer"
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
                  className="min-h-[44px] rounded-xl bg-white/85 dark:bg-white/10 border border-slate-900/10 dark:border-white/12 text-slate-800 dark:text-slate-100 font-bold text-xs active:scale-[0.96] cursor-pointer"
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
            </div>
          )}

          {/* 2. SCIENTIFIC EQUATION & VECTOR SOLVER */}
          {activePanel === 'solver' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900/6 dark:bg-white/8">
                {(
                  [
                    { key: 'quadratic', label: 'ax² + bx + c' },
                    { key: 'linear2', label: '2×2 System' },
                    { key: 'vector', label: 'Pol ↔ Rec' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSolverSubMode(item.key)}
                    className={`min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      solverSubMode === item.key
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {solverSubMode === 'quadratic' && (
                <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/85 dark:bg-slate-900/70 p-3.5 space-y-3">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Quadratic Solver: ax² + bx + c = 0
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'a', val: quadA, set: setQuadA },
                      { label: 'b', val: quadB, set: setQuadB },
                      { label: 'c', val: quadC, set: setQuadC },
                    ].map((f) => (
                      <label key={f.label} className="space-y-1">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {f.label}
                        </span>
                        <input
                          type="number"
                          step="any"
                          value={f.val}
                          onChange={(e) => f.set(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-950 dark:text-white"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] p-3 space-y-1.5 font-mono text-xs">
                    {quadraticResult.error ? (
                      <p className="text-red-600 dark:text-red-400 font-semibold">
                        {quadraticResult.error}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#007AFF] dark:text-sky-300">
                            x₁ = {quadraticResult.x1Text}
                          </span>
                          {!quadraticResult.x1Text.includes('i') && (
                            <button
                              type="button"
                              onClick={() => {
                                insertAtCursor(quadraticResult.x1Text, { replaceOnFreshEval: true });
                                setActivePanel('keypad');
                              }}
                              className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                            >
                              Use x₁
                            </button>
                          )}
                        </div>
                        {quadraticResult.x2Text && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#007AFF] dark:text-sky-300">
                              x₂ = {quadraticResult.x2Text}
                            </span>
                            {!quadraticResult.x2Text.includes('i') && (
                              <button
                                type="button"
                                onClick={() => {
                                  insertAtCursor(quadraticResult.x2Text!, { replaceOnFreshEval: true });
                                  setActivePanel('keypad');
                                }}
                                className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                              >
                                Use x₂
                              </button>
                            )}
                          </div>
                        )}
                        <p className="text-slate-600 dark:text-slate-300 pt-1">
                          Δ = {formatCalculatorNumber(quadraticResult.discriminant, notationMode)}
                          {quadraticResult.vertexText ? ` · Vertex ${quadraticResult.vertexText}` : ''}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {solverSubMode === 'linear2' && (
                <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/85 dark:bg-slate-900/70 p-3.5 space-y-3">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    2×2 Linear System: aₙx + bₙy = cₙ
                  </p>
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'a₁', val: linA1, set: setLinA1 },
                        { label: 'b₁', val: linB1, set: setLinB1 },
                        { label: 'c₁', val: linC1, set: setLinC1 },
                      ].map((f) => (
                        <label key={f.label} className="space-y-0.5">
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {f.label}
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={f.val}
                            onChange={(e) => f.set(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-950 dark:text-white"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'a₂', val: linA2, set: setLinA2 },
                        { label: 'b₂', val: linB2, set: setLinB2 },
                        { label: 'c₂', val: linC2, set: setLinC2 },
                      ].map((f) => (
                        <label key={f.label} className="space-y-0.5">
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {f.label}
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={f.val}
                            onChange={(e) => f.set(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-950 dark:text-white"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] p-3 space-y-1.5 font-mono text-xs">
                    {!linearResult.ok ? (
                      <p className="text-red-600 dark:text-red-400 font-semibold">
                        {linearResult.error}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#007AFF] dark:text-sky-300">
                            x = {linearResult.xText}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              insertAtCursor(linearResult.xText, { replaceOnFreshEval: true });
                              setActivePanel('keypad');
                            }}
                            className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                          >
                            Use x
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#007AFF] dark:text-sky-300">
                            y = {linearResult.yText}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              insertAtCursor(linearResult.yText, { replaceOnFreshEval: true });
                              setActivePanel('keypad');
                            }}
                            className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                          >
                            Use y
                          </button>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">
                          det(A) = {formatCalculatorNumber(linearResult.det, notationMode)}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {solverSubMode === 'vector' && (
                <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/85 dark:bg-slate-900/70 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Vector Converter ({angleMode})
                    </p>
                    <div className="inline-flex p-0.5 rounded-lg bg-slate-900/6 dark:bg-white/10 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setVecDirection('pol')}
                        className={`px-2 py-1 rounded-md cursor-pointer ${
                          vecDirection === 'pol'
                            ? 'bg-white dark:bg-slate-900 text-[#007AFF] dark:text-sky-300'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Rec → Pol
                      </button>
                      <button
                        type="button"
                        onClick={() => setVecDirection('rec')}
                        className={`px-2 py-1 rounded-md cursor-pointer ${
                          vecDirection === 'rec'
                            ? 'bg-white dark:bg-slate-900 text-[#007AFF] dark:text-sky-300'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Pol → Rec
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {vecDirection === 'pol' ? 'x-component' : 'Magnitude r'}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={vecFirst}
                        onChange={(e) => setVecFirst(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-950 dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {vecDirection === 'pol' ? 'y-component' : `Angle θ (${angleMode})`}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={vecSecond}
                        onChange={(e) => setVecSecond(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs font-semibold text-slate-950 dark:text-white"
                      />
                    </label>
                  </div>
                  {vectorResult && (
                    <div className="rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05] p-3 space-y-1.5 font-mono text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#007AFF] dark:text-sky-300">
                          {vectorResult.label1} = {vectorResult.val1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            insertAtCursor(vectorResult.val1, { replaceOnFreshEval: true });
                            setActivePanel('keypad');
                          }}
                          className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                        >
                          Use
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#007AFF] dark:text-sky-300">
                          {vectorResult.label2} = {vectorResult.val2}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            insertAtCursor(vectorResult.val2, { replaceOnFreshEval: true });
                            setActivePanel('keypad');
                          }}
                          className="text-[11px] font-sans font-bold text-[#007AFF] dark:text-sky-300 hover:underline cursor-pointer"
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. CONSTANTS & SI UNIT CONVERTER */}
          {activePanel === 'constants' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-900/65 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400" />
                    Quick SI &amp; Physics Unit Converter
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <CourseDropdown
                    variant="field"
                    size="sm"
                    icon={
                      <ArrowLeftRight
                        className="h-3.5 w-3.5 text-[#007AFF] dark:text-sky-400"
                        aria-hidden="true"
                      />
                    }
                    ariaLabel="Choose unit conversion"
                    value={convId}
                    onChange={(val) => setConvId(val)}
                    options={UNIT_CONVERSIONS.map((u) => ({
                      value: u.id,
                      label: u.label,
                      subtitle: `Convert ${u.fromUnit} into ${u.toUnit}`,
                    }))}
                  />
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

              <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/80 dark:bg-slate-900/65 p-3 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  DepEd Physics 1–3 Constants (tap to insert)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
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

          {/* 4. CALCULATION TAPE */}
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
                          cursorRangeRef.current = {
                            start: item.expression.length,
                            end: item.expression.length,
                          };
                          setJustEvaluated(false);
                          setActivePanel('keypad');
                        }}
                        className="font-mono text-slate-700 dark:text-slate-300 hover:text-[#007AFF] truncate text-left cursor-pointer"
                      >
                        <span className="text-[10px] font-sans text-slate-400 mr-1.5">
                          [{item.angleMode}]
                        </span>
                        {item.expression}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExpression(item.result);
                          cursorRangeRef.current = {
                            start: item.result.length,
                            end: item.result.length,
                          };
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
        </div>
      </div>
    </div>,
    document.body
  );
};
