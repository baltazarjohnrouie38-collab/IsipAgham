export type AngleMode = 'DEG' | 'RAD' | 'GRAD';
export type NotationMode = 'NORM' | 'SCI' | 'ENG';

export interface MathEvalOptions {
  angleMode?: AngleMode;
  notationMode?: NotationMode;
  fixDecimals?: number | null;
  ans?: number;
  memory?: number;
  variables?: Record<string, number>;
}

export type MathEvalResult =
  | { ok: true; value: number; formatted: string }
  | { ok: false; error: string };

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' | '%' | '!' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  g: 9.8,
  c: 299792458,
  G: 6.6743e-11,
  ke: 8.9875517923e9,
  eps0: 8.8541878128e-12,
  mu0: 4 * Math.PI * 1e-7,
  h: 6.62607015e-34,
  hbar: 1.054571817e-34,
  kb: 1.380649e-23,
  R: 8.314462618,
  qe: 1.602176634e-19,
  na: 6.02214076e23,
  me: 9.1093837015e-31,
  mp: 1.67262192369e-27,
  patm: 101325,
  u: 1.6605390666e-27,
  sigma: 5.670374419e-8,
};

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'csc',
  'sec',
  'cot',
  'asin',
  'acos',
  'atan',
  'acsc',
  'asec',
  'acot',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'sqrt',
  'cbrt',
  'root',
  'abs',
  'log',
  'ln',
  'log2',
  'logb',
  'exp',
  'pow10',
  'floor',
  'ceil',
  'round',
  'hypot',
  'ncr',
  'npr',
  'mod',
  'dms',
  'deg',
  'rad',
  'gcd',
  'lcm',
  'min',
  'max',
  'mean',
  'rand',
  'ran',
  'randint',
]);

function normalizeExpressionInput(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .replace(/·/g, '*')
    .replace(/π/g, 'pi')
    .replace(/τ/g, 'tau')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([0-9.]+)/g, 'sqrt($1)')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁻¹/g, '^(-1)')
    .replace(/\s+/g, '');
}

export function autoCloseParentheses(raw: string): string {
  let depth = 0;
  for (const ch of raw) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
  }
  return depth > 0 ? `${raw}${')'.repeat(depth)}` : raw;
}

export function formatPrettyExpression(raw: string): string {
  if (!raw.trim()) return '';
  return raw
    .replace(/\*/g, ' · ')
    .replace(/\//g, ' ÷ ')
    .replace(/\bpi\b/gi, 'π')
    .replace(/\btau\b/gi, 'τ')
    .replace(/sqrt\(/gi, '√(')
    .replace(/cbrt\(/gi, '³√(')
    .replace(/pow10\(/gi, '10^(')
    .replace(/\^\(-1\)/g, '⁻¹')
    .replace(/\^2(?![0-9])/g, '²')
    .replace(/\^3(?![0-9])/g, '³')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-9) {
    throw new Error('Factorial requires a non-negative integer');
  }
  const int = Math.round(n);
  if (int > 170) throw new Error('Factorial overflow (max 170!)');
  let res = 1;
  for (let i = 2; i <= int; i += 1) res *= i;
  return res;
}

function combination(n: number, r: number): number {
  const nn = Math.round(n);
  const rr = Math.round(r);
  if (Math.abs(n - nn) > 1e-9 || Math.abs(r - rr) > 1e-9 || nn < 0 || rr < 0 || rr > nn) {
    throw new Error('nCr requires integers 0 ≤ r ≤ n');
  }
  const k = Math.min(rr, nn - rr);
  let num = 1;
  for (let i = 1; i <= k; i += 1) {
    num = (num * (nn - k + i)) / i;
  }
  return Math.round(num);
}

function permutation(n: number, r: number): number {
  const nn = Math.round(n);
  const rr = Math.round(r);
  if (Math.abs(n - nn) > 1e-9 || Math.abs(r - rr) > 1e-9 || nn < 0 || rr < 0 || rr > nn) {
    throw new Error('nPr requires integers 0 ≤ r ≤ n');
  }
  let res = 1;
  for (let i = 0; i < rr; i += 1) {
    res *= nn - i;
  }
  return res;
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  if (Math.abs(a - Math.round(a)) > 1e-9 || Math.abs(b - Math.round(b)) > 1e-9) {
    throw new Error('gcd/lcm require integers');
  }
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function nthRoot(degree: number, value: number): number {
  if (degree === 0) throw new Error('Root degree cannot be 0');
  if (value < 0) {
    const roundedDeg = Math.round(degree);
    if (Math.abs(degree - roundedDeg) < 1e-9 && Math.abs(roundedDeg % 2) === 1) {
      return -Math.pow(-value, 1 / degree);
    }
    throw new Error('Even root of negative number');
  }
  return Math.pow(value, 1 / degree);
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = i;
      let seenDot = ch === '.';
      i += 1;
      while (i < expr.length) {
        const c = expr[i];
        if (c >= '0' && c <= '9') {
          i += 1;
        } else if (c === '.' && !seenDot) {
          seenDot = true;
          i += 1;
        } else if (c === 'e' || c === 'E') {
          const next = expr[i + 1];
          if (
            next !== undefined &&
            ((next >= '0' && next <= '9') ||
              ((next === '+' || next === '-') &&
                i + 2 < expr.length &&
                expr[i + 2] >= '0' &&
                expr[i + 2] <= '9'))
          ) {
            i += next === '+' || next === '-' ? 2 : 1;
            while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
              i += 1;
            }
            break;
          }
          if (c === 'E') {
            throw new Error('Enter exponent digits after E (e.g. 5E-3)');
          }
          break;
        } else {
          break;
        }
      }
      const numStr = expr.slice(start, i);
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid number "${numStr}"`);
      }
      tokens.push({ type: 'number', value: val });
      continue;
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const start = i;
      i += 1;
      while (
        i < expr.length &&
        ((expr[i] >= 'a' && expr[i] <= 'z') ||
          (expr[i] >= 'A' && expr[i] <= 'Z') ||
          (expr[i] >= '0' && expr[i] <= '9') ||
          expr[i] === '_')
      ) {
        i += 1;
      }
      tokens.push({ type: 'ident', value: expr.slice(start, i) });
      continue;
    }

    if (
      ch === '+' ||
      ch === '-' ||
      ch === '*' ||
      ch === '/' ||
      ch === '^' ||
      ch === '%' ||
      ch === '!'
    ) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i += 1;
      continue;
    }

    throw new Error(`Unsupported symbol "${ch}"`);
  }

  // Insert implicit multiplication (e.g. 2pi, 3(4+5), (2)(3), pi(2), 2sin(30), 4!2)
  const withImplicit: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const prev = withImplicit[withImplicit.length - 1];
    const curr = tokens[idx];
    if (prev) {
      const prevEndsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'op' && (prev.value === '!' || prev.value === '%')) ||
        (prev.type === 'ident' && !FUNCTIONS.has(prev.value.toLowerCase()));
      const currStartsValue =
        curr.type === 'lparen' || curr.type === 'ident' || curr.type === 'number';
      if (prevEndsValue && currStartsValue) {
        withImplicit.push({ type: 'op', value: '*' });
      }
    }
    withImplicit.push(curr);
  }

  return withImplicit;
}

export function formatCalculatorNumber(
  value: number,
  notation: NotationMode = 'NORM',
  fixDecimals: number | null = null
): string {
  if (!Number.isFinite(value)) return 'Error';
  if (Object.is(value, -0) || Math.abs(value) < 1e-14) {
    return typeof fixDecimals === 'number' && fixDecimals > 0
      ? (0).toFixed(fixDecimals)
      : '0';
  }

  const abs = Math.abs(value);

  if (notation === 'SCI') {
    const digits = typeof fixDecimals === 'number' ? fixDecimals : 6;
    return value
      .toExponential(digits)
      .replace(/(\.\d*?[1-9])0+e/, '$1e')
      .replace(/\.0+e/, 'e');
  }

  if (notation === 'ENG') {
    const sign = value < 0 ? '-' : '';
    const exp = Math.floor(Math.log10(abs));
    const engExp = Math.floor(exp / 3) * 3;
    const scaled = abs / Math.pow(10, engExp);
    const mantissa =
      typeof fixDecimals === 'number'
        ? scaled.toFixed(fixDecimals)
        : String(Number(scaled.toPrecision(7)));
    return engExp === 0
      ? `${sign}${mantissa}`
      : `${sign}${mantissa}e${engExp >= 0 ? `+${engExp}` : engExp}`;
  }

  if (typeof fixDecimals === 'number') {
    if (abs >= 1e10 || (abs > 0 && abs < Math.pow(10, -fixDecimals - 2))) {
      return value.toExponential(Math.max(1, fixDecimals));
    }
    return value.toFixed(fixDecimals);
  }

  if (abs >= 1e10 || (abs > 0 && abs < 1e-5)) {
    return value.toExponential(6).replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e');
  }

  const rounded = Number(value.toPrecision(12));
  return String(rounded);
}

/**
 * Finds an exact rational (p/q) approximation for S<=>D toggling.
 */
export function toFractionString(value: number): string | null {
  if (!Number.isFinite(value) || Math.abs(value) > 1e6) return null;
  if (Math.abs(value - Math.round(value)) < 1e-11) return null;

  const sign = value < 0 ? '-' : '';
  const target = Math.abs(value);
  let bestNum = 1;
  let bestDen = 1;
  let bestErr = Math.abs(target - 1);

  for (let den = 2; den <= 500; den += 1) {
    const num = Math.round(target * den);
    const err = Math.abs(target - num / den);
    if (err < bestErr) {
      bestErr = err;
      bestNum = num;
      bestDen = den;
      if (err < 1e-11) break;
    }
  }

  if (bestErr > 1e-9 || bestDen === 1) return null;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(bestNum, bestDen);
  return `${sign}${bestNum / divisor}/${bestDen / divisor}`;
}

const RADICAL_BASES: Array<{ label: string; val: number }> = [
  { label: '√2', val: Math.SQRT2 },
  { label: '√3', val: Math.sqrt(3) },
  { label: '√5', val: Math.sqrt(5) },
  { label: '√6', val: Math.sqrt(6) },
  { label: 'π', val: Math.PI },
];

/**
 * Enhanced S<=>D exact display: checks clean fractions, common radicals (√2/2, √3/2), and π multiples.
 */
export function toExactScientificForm(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  const frac = toFractionString(value);
  if (frac) return frac;

  if (Math.abs(value - Math.round(value)) < 1e-11) return null;
  const sign = value < 0 ? '-' : '';
  const target = Math.abs(value);

  for (const base of RADICAL_BASES) {
    for (let den = 1; den <= 24; den += 1) {
      const ratio = (target * den) / base.val;
      const num = Math.round(ratio);
      if (num > 0 && num <= 48 && Math.abs(target - (num * base.val) / den) < 1e-10) {
        const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
        const d = gcd(num, den);
        const rn = num / d;
        const rd = den / d;
        const numText = rn === 1 ? base.label : `${rn}${base.label}`;
        return rd === 1 ? `${sign}${numText}` : `${sign}${numText}/${rd}`;
      }
    }
  }

  return null;
}

/**
 * Converts a decimal degree value to Degrees-Minutes-Seconds (e.g. 37° 25′ 30″).
 */
export function formatDmsString(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  const remMin = (abs - deg) * 60;
  let min = Math.floor(remMin + 1e-9);
  let sec = Number(((remMin - min) * 60).toFixed(2));
  if (sec >= 60) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  return `${sign}${deg}° ${min}′ ${sec}″`;
}

export function evaluateMathExpression(
  rawExpression: string,
  options: MathEvalOptions = {}
): MathEvalResult {
  const angleMode = options.angleMode || 'DEG';
  const notationMode = options.notationMode || 'NORM';
  const fixDecimals = options.fixDecimals ?? null;
  const ans = typeof options.ans === 'number' && Number.isFinite(options.ans) ? options.ans : 0;
  const memory =
    typeof options.memory === 'number' && Number.isFinite(options.memory) ? options.memory : 0;
  const variables = options.variables || {};

  const normalized = normalizeExpressionInput(rawExpression);
  if (!normalized) {
    return { ok: false, error: 'Enter an expression' };
  }

  try {
    const tokens = tokenize(normalized);
    let pos = 0;

    const peek = (): Token | undefined => tokens[pos];
    const consume = (): Token | undefined => {
      const tok = tokens[pos];
      pos += 1;
      return tok;
    };

    const toRadians = (v: number) => {
      if (angleMode === 'DEG') return (v * Math.PI) / 180;
      if (angleMode === 'GRAD') return (v * Math.PI) / 200;
      return v;
    };

    const fromRadians = (v: number) => {
      if (angleMode === 'DEG') return (v * 180) / Math.PI;
      if (angleMode === 'GRAD') return (v * 200) / Math.PI;
      return v;
    };

    const parseExpression = (): number => parseAddSub();

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (true) {
        const tok = peek();
        if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
          consume();
          const right = parseMulDiv();
          left = tok.value === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseMulDiv = (): number => {
      let left = parsePower();
      while (true) {
        const tok = peek();
        if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
          consume();
          const right = parsePower();
          if (tok.value === '/') {
            if (right === 0) throw new Error('Division by zero');
            left /= right;
          } else {
            left *= right;
          }
        } else {
          break;
        }
      }
      return left;
    };

    const parsePower = (): number => {
      const base = parseUnary();
      const tok = peek();
      if (tok?.type === 'op' && tok.value === '^') {
        consume();
        const exponent = parsePower(); // right-associative
        return Math.pow(base, exponent);
      }
      return base;
    };

    const parseUnary = (): number => {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const val = parseUnary();
        return tok.value === '-' ? -val : val;
      }
      return parsePostfix();
    };

    const parsePostfix = (): number => {
      let val = parsePrimary();
      let next = peek();
      while (next?.type === 'op' && (next.value === '%' || next.value === '!')) {
        consume();
        val = next.value === '%' ? val / 100 : factorial(val);
        next = peek();
      }
      return val;
    };

    const parseFunctionArgs = (fnName: string): number[] => {
      if (peek()?.type === 'lparen') {
        consume();
        if (peek()?.type === 'rparen') {
          consume();
          return [];
        }
        const args: number[] = [parseExpression()];
        while (peek()?.type === 'comma') {
          consume();
          args.push(parseExpression());
        }
        const close = consume();
        if (!close || close.type !== 'rparen') {
          throw new Error(`Missing closing ")" after ${fnName}(`);
        }
        return args;
      }
      return [parseUnary()];
    };

    const parsePrimary = (): number => {
      const tok = consume();
      if (!tok) {
        throw new Error('Incomplete expression');
      }

      if (tok.type === 'number') {
        return tok.value;
      }

      if (tok.type === 'lparen') {
        const inner = parseExpression();
        const close = consume();
        if (!close || close.type !== 'rparen') {
          throw new Error('Missing closing ")"');
        }
        return inner;
      }

      if (tok.type === 'ident') {
        const lower = tok.value.toLowerCase();
        const upper = tok.value.toUpperCase();

        if (lower === 'ans') return ans;
        if (lower === 'm' || lower === 'mr') return memory;
        if (upper in variables && Number.isFinite(variables[upper])) {
          return variables[upper];
        }
        if (tok.value in CONSTANTS) return CONSTANTS[tok.value];
        if (lower in CONSTANTS) return CONSTANTS[lower];

        if (FUNCTIONS.has(lower)) {
          const args = parseFunctionArgs(lower);
          const arg = args[0];

          switch (lower) {
            case 'sin':
              return Math.sin(toRadians(arg));
            case 'cos':
              return Math.cos(toRadians(arg));
            case 'tan': {
              const rad = toRadians(arg);
              if (Math.abs(Math.cos(rad)) < 1e-12) throw new Error('Undefined tan value');
              return Math.tan(rad);
            }
            case 'csc': {
              const s = Math.sin(toRadians(arg));
              if (Math.abs(s) < 1e-12) throw new Error('Undefined csc value');
              return 1 / s;
            }
            case 'sec': {
              const c = Math.cos(toRadians(arg));
              if (Math.abs(c) < 1e-12) throw new Error('Undefined sec value');
              return 1 / c;
            }
            case 'cot': {
              const s = Math.sin(toRadians(arg));
              if (Math.abs(s) < 1e-12) throw new Error('Undefined cot value');
              return Math.cos(toRadians(arg)) / s;
            }
            case 'asin':
              if (arg < -1 || arg > 1) throw new Error('Domain error for asin');
              return fromRadians(Math.asin(arg));
            case 'acos':
              if (arg < -1 || arg > 1) throw new Error('Domain error for acos');
              return fromRadians(Math.acos(arg));
            case 'atan':
              return fromRadians(Math.atan(arg));
            case 'acsc':
              if (Math.abs(arg) < 1) throw new Error('Domain error for acsc (|x| ≥ 1)');
              return fromRadians(Math.asin(1 / arg));
            case 'asec':
              if (Math.abs(arg) < 1) throw new Error('Domain error for asec (|x| ≥ 1)');
              return fromRadians(Math.acos(1 / arg));
            case 'acot':
              return fromRadians(Math.PI / 2 - Math.atan(arg));
            case 'atan2':
              if (args.length < 2) throw new Error('atan2(y, x) needs 2 values');
              return fromRadians(Math.atan2(args[0], args[1]));
            case 'sinh':
              return Math.sinh(arg);
            case 'cosh':
              return Math.cosh(arg);
            case 'tanh':
              return Math.tanh(arg);
            case 'asinh':
              return Math.asinh(arg);
            case 'acosh':
              if (arg < 1) throw new Error('Domain error for acosh (x ≥ 1)');
              return Math.acosh(arg);
            case 'atanh':
              if (arg <= -1 || arg >= 1) throw new Error('Domain error for atanh (-1 < x < 1)');
              return Math.atanh(arg);
            case 'sqrt':
              if (arg < 0) throw new Error('Square root of negative number');
              return Math.sqrt(arg);
            case 'cbrt':
              return Math.cbrt(arg);
            case 'root':
              if (args.length < 2) throw new Error('root(n, x) needs root degree and value');
              return nthRoot(args[0], args[1]);
            case 'abs':
              return Math.abs(arg);
            case 'log':
              if (arg <= 0) throw new Error('Logarithm requires positive input');
              return Math.log10(arg);
            case 'ln':
              if (arg <= 0) throw new Error('Natural log requires positive input');
              return Math.log(arg);
            case 'log2':
              if (arg <= 0) throw new Error('log2 requires positive input');
              return Math.log2(arg);
            case 'logb':
              if (args.length < 2) throw new Error('logb(base, x) needs 2 values');
              if (args[0] <= 0 || args[0] === 1 || args[1] <= 0) {
                throw new Error('logb(base, x) requires base > 0 (≠1) and x > 0');
              }
              return Math.log(args[1]) / Math.log(args[0]);
            case 'exp':
              return Math.exp(arg);
            case 'pow10':
              return Math.pow(10, arg);
            case 'floor':
              return Math.floor(arg);
            case 'ceil':
              return Math.ceil(arg);
            case 'round':
              return Math.round(arg);
            case 'hypot':
              return Math.hypot(...args);
            case 'ncr':
              if (args.length < 2) throw new Error('nCr(n, r) needs 2 integers');
              return combination(args[0], args[1]);
            case 'npr':
              if (args.length < 2) throw new Error('nPr(n, r) needs 2 integers');
              return permutation(args[0], args[1]);
            case 'mod':
              if (args.length < 2 || args[1] === 0) throw new Error('mod(a, b) needs non-zero b');
              return ((args[0] % args[1]) + args[1]) % args[1];
            case 'dms': {
              if (args.length === 0) throw new Error('dms(deg, min, sec) needs values');
              const d = args[0] || 0;
              const m = args[1] || 0;
              const s = args[2] || 0;
              const sign = d < 0 ? -1 : 1;
              return sign * (Math.abs(d) + Math.abs(m) / 60 + Math.abs(s) / 3600);
            }
            case 'deg':
              return (arg * 180) / Math.PI;
            case 'rad':
              return (arg * Math.PI) / 180;
            case 'gcd':
              if (args.length < 2) throw new Error('gcd(a, b) needs 2 integers');
              return gcdInt(args[0], args[1]);
            case 'lcm': {
              if (args.length < 2) throw new Error('lcm(a, b) needs 2 integers');
              const gVal = gcdInt(args[0], args[1]);
              if (gVal === 0) return 0;
              return Math.abs(Math.round(args[0]) * Math.round(args[1])) / gVal;
            }
            case 'min':
              return Math.min(...args);
            case 'max':
              return Math.max(...args);
            case 'mean':
              if (args.length === 0) throw new Error('mean(...) needs at least 1 value');
              return args.reduce((acc, v) => acc + v, 0) / args.length;
            case 'rand':
            case 'ran':
              return Math.random();
            case 'randint': {
              if (args.length < 2) throw new Error('randint(min, max) needs 2 integers');
              const lo = Math.ceil(Math.min(args[0], args[1]));
              const hi = Math.floor(Math.max(args[0], args[1]));
              return Math.floor(Math.random() * (hi - lo + 1)) + lo;
            }
          }
        }

        throw new Error(`Unknown symbol "${tok.value}"`);
      }

      throw new Error('Unexpected syntax');
    };

    const result = parseExpression();
    if (pos < tokens.length) {
      throw new Error('Unexpected trailing input');
    }
    if (!Number.isFinite(result)) {
      throw new Error('Result is out of range');
    }

    return {
      ok: true,
      value: result,
      formatted: formatCalculatorNumber(result, notationMode, fixDecimals),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

export interface QuadraticSolution {
  kind: 'two_real' | 'double_real' | 'complex' | 'linear';
  discriminant: number;
  x1Text: string;
  x2Text?: string;
  vertexText?: string;
  error?: string;
}

export function solveQuadratic(
  a: number,
  b: number,
  c: number,
  notation: NotationMode = 'NORM'
): QuadraticSolution {
  if (![a, b, c].every(Number.isFinite)) {
    return { kind: 'linear', discriminant: 0, x1Text: 'Invalid coefficients', error: 'Enter finite numbers' };
  }
  if (Math.abs(a) < 1e-14) {
    if (Math.abs(b) < 1e-14) {
      return {
        kind: 'linear',
        discriminant: 0,
        x1Text: Math.abs(c) < 1e-14 ? 'Infinite solutions' : 'No solution',
        error: Math.abs(c) < 1e-14 ? undefined : '0 = c has no root',
      };
    }
    return {
      kind: 'linear',
      discriminant: 0,
      x1Text: formatCalculatorNumber(-c / b, notation),
    };
  }

  const disc = b * b - 4 * a * c;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  const vertexText = `(${formatCalculatorNumber(vx, notation)}, ${formatCalculatorNumber(vy, notation)})`;

  if (Math.abs(disc) < 1e-12) {
    return {
      kind: 'double_real',
      discriminant: 0,
      x1Text: formatCalculatorNumber(vx, notation),
      vertexText,
    };
  }

  if (disc > 0) {
    const s = Math.sqrt(disc);
    const x1 = (-b + s) / (2 * a);
    const x2 = (-b - s) / (2 * a);
    return {
      kind: 'two_real',
      discriminant: disc,
      x1Text: formatCalculatorNumber(x1, notation),
      x2Text: formatCalculatorNumber(x2, notation),
      vertexText,
    };
  }

  const realPart = formatCalculatorNumber(vx, notation);
  const imagPart = formatCalculatorNumber(Math.sqrt(-disc) / Math.abs(2 * a), notation);
  return {
    kind: 'complex',
    discriminant: disc,
    x1Text: `${realPart} + ${imagPart}i`,
    x2Text: `${realPart} - ${imagPart}i`,
    vertexText,
  };
}

export function solveLinear2x2(
  a1: number,
  b1: number,
  c1: number,
  a2: number,
  b2: number,
  c2: number,
  notation: NotationMode = 'NORM'
): { ok: true; x: number; y: number; det: number; xText: string; yText: string } | { ok: false; error: string } {
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-14) {
    return { ok: false, error: 'Determinant = 0 (parallel or coincident lines)' };
  }
  const x = (c1 * b2 - c2 * b1) / det;
  const y = (a1 * c2 - a2 * c1) / det;
  return {
    ok: true,
    x,
    y,
    det,
    xText: formatCalculatorNumber(x, notation),
    yText: formatCalculatorNumber(y, notation),
  };
}

export function rectToPolar(
  x: number,
  y: number,
  angleMode: AngleMode
): { r: number; theta: number } {
  const r = Math.hypot(x, y);
  const rad = Math.atan2(y, x);
  const theta =
    angleMode === 'DEG' ? (rad * 180) / Math.PI : angleMode === 'GRAD' ? (rad * 200) / Math.PI : rad;
  return { r, theta };
}

export function polarToRect(
  r: number,
  theta: number,
  angleMode: AngleMode
): { x: number; y: number } {
  const rad =
    angleMode === 'DEG' ? (theta * Math.PI) / 180 : angleMode === 'GRAD' ? (theta * Math.PI) / 200 : theta;
  return { x: r * Math.cos(rad), y: r * Math.sin(rad) };
}
