import React, { useEffect, useRef } from 'react';
import katex from 'katex';

interface KatexNodeProps {
  expr: string;
  displayMode?: boolean;
}

/** Restores any accidental JS string control-escape characters inside math expressions */
function repairMathEscapes(raw: string): string {
  return raw
    .replace(/\t(?=(?:ext|heta|frac|au|imes|o\b|riangle|an\b))/g, '\\t')
    .replace(/\f(?=(?:rac|orall|lat))/g, '\\f')
    .replace(/\v(?=(?:ec|dots|artheta|arepsilon|arphi))/g, '\\v')
    .replace(/\r(?=(?:ho|ight|angle))/g, '\\r')
    .replace(/\x08(?=(?:ar|eta|inom|ig|ullet))/g, '\\b');
}

export const KatexNode: React.FC<KatexNodeProps> = ({ expr, displayMode = false }) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const cleaned = repairMathEscapes(expr.trim());
    try {
      katex.render(cleaned, el, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      el.textContent = cleaned;
    }
  }, [expr, displayMode]);

  return (
    <span
      ref={containerRef}
      className={
        displayMode
          ? 'block my-2.5 max-w-full overflow-x-auto overflow-y-hidden no-scrollbar py-1 text-center'
          : 'inline align-baseline mx-0.5'
      }
    />
  );
};

export interface TextSegment {
  kind: 'text' | 'inline-math' | 'block-math';
  value: string;
}

const GREEK_UNICODE_TO_TEX: Array<[RegExp, string]> = [
  [/Δ/g, '\\Delta '],
  [/θ/g, '\\theta '],
  [/α/g, '\\alpha '],
  [/ω/g, '\\omega '],
  [/τ/g, '\\tau '],
  [/μ/g, '\\mu '],
  [/ρ/g, '\\rho '],
  [/Φ/g, '\\Phi '],
  [/ε/g, '\\varepsilon '],
  [/π/g, '\\pi '],
  [/λ/g, '\\lambda '],
  [/Ω/g, '\\Omega '],
  [/≤/g, '\\le '],
  [/≥/g, '\\ge '],
  [/≈/g, '\\approx '],
  [/≠/g, '\\ne '],
  [/×/g, '\\times '],
  [/·/g, '\\cdot '],
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/⁻¹/g, '^{-1}'],
];

function typedExprToLatex(raw: string): string {
  let out = raw.trim();
  for (const [re, rep] of GREEK_UNICODE_TO_TEX) {
    out = out.replace(re, rep);
  }
  out = out
    .replace(/\*/g, ' \\cdot ')
    .replace(/\bsqrt\(([^()]+)\)/g, '\\sqrt{$1}')
    .replace(/\b(sin|cos|tan)\(/g, '\\$1(')
    .replace(/([A-Za-z\\]+)_([A-Za-z0-9,+-]{2,})\b/g, '$1_{$2}')
    .replace(/([A-Za-z0-9)\]}])\^(-?\d+(?:\.\d+)?)/g, '$1^{$2}')
    .replace(/\b([A-Za-z0-9_{}()\\]+)\s*\/\s*([A-Za-z0-9_{}()\\]+)\b/g, (full, num: string, den: string) => {
      if (num.length > 18 || den.length > 18) return full;
      if (/^[a-z]{3,}$/i.test(num) && /^[a-z]{3,}$/i.test(den)) return full;
      return `\\frac{${num}}{${den}}`;
    });
  return out;
}

function autoWrapTypedMath(plain: string): string {
  if (!plain || plain.length < 2) return plain;

  let text = plain;

  text = text.replace(
    /(\\(?:frac|tfrac|dfrac|sqrt|vec|hat|bar|sum|oint)\{[^{}]*\}(?:\{[^{}]*\})?|\\(?:Delta|theta|alpha|omega|tau|mu|rho|Phi|varepsilon|pi|lambda|times|cdot|approx|le|ge|ne)(?:_[A-Za-z0-9{}]+|\^[A-Za-z0-9{}]+)?)/g,
    (m) => `$${m}$`
  );

  const eqRegex =
    /(^|[\s(])((?:Δ|Φ|ε|τ|α|ω|θ|μ|ρ|[A-Za-z]{1,4})(?:_[A-Za-z0-9]+|['²³])?\s*=\s*[A-Za-z0-9ΔΦεταωθμρπΩ²³'_.+\-*/^()·×\s]{1,42})(?=$|[.,;:!?\s)])/g;
  text = text.replace(eqRegex, (full, prefix: string, expr: string) => {
    if (expr.includes('$')) return full;
    const rhs = expr.slice(expr.indexOf('=') + 1).trim();
    const hasMathSignal =
      /[_^*+/·×²³ΔΦεταωθμρπ()]/.test(expr) ||
      /\b(?:cos|sin|tan|sqrt|mv|nRT|mc|ma|mgh|kx)\b/.test(rhs) ||
      /^[A-Za-z0-9]{1,4}\s*[A-Za-z0-9]{1,4}$/.test(rhs);
    if (!hasMathSignal) return full;
    const cleanExpr = expr.replace(/\s+(?:where|when|if|is|in|and|or|at|to|for|with)\s*$/i, '').trim();
    return `${prefix}$${typedExprToLatex(cleanExpr)}$`;
  });

  text = text.replace(
    /(^|[\s(])((?:10\^-?\d+|(?:m\/s|kg·m\/s|rad\/s|N·m|J\/\(mol·K\)|C|N|kg|m|s)(?:\^[23-]|²|³)|[A-Za-zΔΦεταωθμρ]_[A-Za-z0-9]+(?:\^[0-9-]+)?|[A-Za-z]\^[23]))(?=$|[\s.,;:!?)])/g,
    (full, prefix: string, token: string) => {
      if (token.includes('$')) return full;
      if (/^(?:m\/s|kg·m\/s|rad\/s|N·m)/.test(token)) {
        const unitTex = token.replace(/²|\^2/g, '^2').replace(/³|\^3/g, '^3').replace(/·/g, '\\cdot ');
        return `${prefix}$\\text{${unitTex.replace(/\^(\d)/g, '}$^$1\\text{')}}$`.replace(
          /\\text\{\}/g,
          ''
        );
      }
      return `${prefix}$${typedExprToLatex(token)}$`;
    }
  );

  return text;
}

export function splitMathSegments(input: string): TextSegment[] {
  const normalized = input
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => `$$${inner}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => `$${inner}$`);

  const segments: TextSegment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushAutoWrappedPlain = (plainChunk: string) => {
    if (!plainChunk) return;
    const wrapped = autoWrapTypedMath(plainChunk);
    if (wrapped === plainChunk) {
      segments.push({ kind: 'text', value: plainChunk });
      return;
    }
    let subLast = 0;
    let subMatch: RegExpExecArray | null;
    const subRe = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
    while ((subMatch = subRe.exec(wrapped)) !== null) {
      if (subMatch.index > subLast) {
        segments.push({ kind: 'text', value: wrapped.slice(subLast, subMatch.index) });
      }
      const tok = subMatch[0];
      if (tok.startsWith('$$') && tok.endsWith('$$')) {
        segments.push({ kind: 'block-math', value: tok.slice(2, -2) });
      } else {
        segments.push({ kind: 'inline-math', value: tok.slice(1, -1) });
      }
      subLast = subRe.lastIndex;
    }
    if (subLast < wrapped.length) {
      segments.push({ kind: 'text', value: wrapped.slice(subLast) });
    }
  };

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pushAutoWrappedPlain(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        kind: 'block-math',
        value: token.slice(2, -2),
      });
    } else {
      segments.push({
        kind: 'inline-math',
        value: token.slice(1, -1),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    pushAutoWrappedPlain(normalized.slice(lastIndex));
  }

  return segments;
}

export function renderBoldText(text: string): React.ReactNode[] {
  const tokenRegex =
    /(\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|`[^`\n]+?`|(?<![A-Za-z0-9*])\*(?!\s)[^*\n]+?(?<!\s)\*(?![A-Za-z0-9*]))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return <React.Fragment key={idx} />;

    if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
      return (
        <strong key={idx} className="font-semibold italic text-slate-950 dark:text-white">
          {part.slice(3, -3)}
        </strong>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-stone-100 dark:bg-neutral-800/90 border border-stone-200/80 dark:border-neutral-700/70 px-1.5 py-0.5 font-mono text-[0.86em] text-slate-900 dark:text-sky-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-900 dark:text-slate-100">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part.replace(/\*\*/g, '')}</React.Fragment>;
  });
}

export function expandFlattenedMarkdownTables(raw: string): string {
  const mathTokens: string[] = [];
  const masked = raw.replace(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g, (match) => {
    const token = `\u0000MATH${mathTokens.length}\u0000`;
    mathTokens.push(match);
    return token;
  });

  const inputLines = masked.split('\n');
  const outputLines: string[] = [];

  const splitLeadFromPipe = (
    line: string
  ): { proseLead: string; hashesLead: string; rest: string } => {
    const firstPipe = line.indexOf('|');
    if (firstPipe <= 0) return { proseLead: '', hashesLead: '', rest: line.trim() };
    const rawLead = line.slice(0, firstPipe).trim();
    const rest = line.slice(firstPipe).trim();
    if (/^#{1,4}$/.test(rawLead)) {
      return { proseLead: '', hashesLead: `${rawLead} `, rest };
    }
    const trailingHashes = rawLead.match(/^(.*?)\s+(#{1,4})$/);
    if (trailingHashes) {
      return {
        proseLead: trailingHashes[1].trim(),
        hashesLead: `${trailingHashes[2]} `,
        rest,
      };
    }
    return { proseLead: rawLead, hashesLead: '', rest };
  };

  for (let i = 0; i < inputLines.length; i += 1) {
    const line = inputLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      outputLines.push(line);
      continue;
    }

    // Case 1: Single-line flattened table containing divider (e.g. "### |Comparison Table | Property | ... | | :--- | :--- | :--- |")
    const divMatch = !isMarkdownTableDivider(trimmed)
      ? trimmed.match(/\|(?:\s*:?-{1,}:?\s*\|){2,}/) ||
        trimmed.match(/\|[ \t]*:?-{1,}:?[ \t]*\|[ \t]*:?-{1,}:?[ \t]*\|/)
      : null;

    if (divMatch) {
      const colCount = Math.max(
        2,
        divMatch[0]
          .slice(1, -1)
          .split('|')
          .filter((c) => c.trim().length > 0).length
      );
      const { proseLead, hashesLead, rest } = splitLeadFromPipe(trimmed);
      const rawChunks = rest.split(/\|[ \t]*\|/);
      const firstCellList = rawChunks[0]
        ? parseMarkdownTableCells(
            `| ${rawChunks[0].replace(/^\|+/, '').replace(/\|+$/, '').trim()} |`
          )
        : [];

      if (proseLead) {
        outputLines.push(
          proseLead.length <= 60 && !/[.:!?]$/.test(proseLead) && !proseLead.startsWith('#')
            ? `${hashesLead || '### '}${proseLead}`
            : proseLead
        );
      }

      if (
        firstCellList.length === colCount + 1 &&
        !firstCellList.slice(1).every((c) => /^:?-{1,}:?$/.test(c))
      ) {
        outputLines.push(`${hashesLead || '### '}${firstCellList[0]}`);
        rawChunks[0] = `| ${firstCellList.slice(1).join(' | ')} |`;
      }

      const cellQueue: string[] = [];
      for (const chunk of rawChunks) {
        const cleanChunk = chunk.replace(/^\|+/, '').replace(/\|+$/, '').trim();
        if (!cleanChunk) continue;
        const cells = cleanChunk.split('|').map((c) => c.trim());
        cellQueue.push(...cells);
        while (cellQueue.length >= colCount) {
          outputLines.push(`| ${cellQueue.splice(0, colCount).join(' | ')} |`);
        }
      }
      if (cellQueue.length > 0) {
        outputLines.push(`| ${cellQueue.join(' | ')} |`);
      }
      continue;
    }

    // Case 2: Multi-line table whose header row had a heading/title jammed before '|' or as an extra leading cell
    if (
      i + 1 < inputLines.length &&
      isMarkdownTableDivider(inputLines[i + 1]) &&
      trimmed.includes('|')
    ) {
      const divColCount = parseMarkdownTableCells(inputLines[i + 1]).length;
      const { proseLead, hashesLead, rest } = splitLeadFromPipe(trimmed);
      const normalizedRest = rest.endsWith('|') ? rest : `${rest} |`;
      const headerCells = isMarkdownTableRow(normalizedRest)
        ? parseMarkdownTableCells(normalizedRest)
        : [];

      if (proseLead || hashesLead || headerCells.length === divColCount + 1) {
        if (proseLead) {
          outputLines.push(
            proseLead.length <= 60 && !/[.:!?]$/.test(proseLead) && !proseLead.startsWith('#')
              ? `${hashesLead || '### '}${proseLead}`
              : proseLead
          );
        }
        if (headerCells.length === divColCount + 1) {
          outputLines.push(`${hashesLead || '### '}${headerCells[0]}`);
          outputLines.push(`| ${headerCells.slice(1).join(' | ')} |`);
          continue;
        }
        if (rest.endsWith('|')) {
          outputLines.push(rest);
          continue;
        }
      }
    }

    outputLines.push(line);
  }

  return outputLines
    .join('\n')
    .replace(/\u0000MATH(\d+)\u0000/g, (_m, idxStr: string) => mathTokens[Number(idxStr)] ?? '');
}

export function preprocessMarkdownMath(raw: string): string {
  const expanded = expandFlattenedMarkdownTables(raw);
  return expanded
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => {
      const compact = inner.replace(/\s*\n\s*/g, ' ').trim();
      return `\n$$${compact}$$\n`;
    })
    .replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner: string) => {
      const compact = inner.replace(/\s*\n\s*/g, ' ').trim();
      return `\n$$${compact}$$\n`;
    })
    .replace(/\*\*(\$\$?[^$]+\$\$?)\*\*/g, '$1')
    .replace(/`(\$[^`]+\$)`/g, '$1');
}

export function isMarkdownTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.length >= 3;
}

export function isMarkdownTableDivider(line: string): boolean {
  const t = line.trim();
  if (!t.startsWith('|') || !t.endsWith('|')) return false;
  const cells = t
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{1,}:?$/.test(c));
}

export function parseMarkdownTableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
}

export const renderSegmentsInline = (segments: TextSegment[]): React.ReactNode =>
  segments.map((seg, segIdx) => {
    if (seg.kind === 'block-math') {
      return <KatexNode key={segIdx} expr={seg.value} displayMode />;
    }
    if (seg.kind === 'inline-math') {
      return <KatexNode key={segIdx} expr={seg.value} />;
    }
    return <React.Fragment key={segIdx}>{renderBoldText(seg.value)}</React.Fragment>;
  });

interface MathTextProps {
  text: string;
  className?: string;
  align?: 'left' | 'center';
}

export const MathText: React.FC<MathTextProps> = ({
  text,
  className = '',
  align = 'left',
}) => {
  const safeText = typeof text === 'string' ? text : '';
  const prepared = preprocessMarkdownMath(safeText);
  const lines = prepared.split('\n');
  const alignClass = align === 'center' ? 'text-center' : 'text-left';

  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      elements.push(<div key={`sp-${i}`} className="h-1" />);
      i += 1;
      continue;
    }

    // Markdown table block
    if (
      i + 1 < lines.length &&
      isMarkdownTableRow(rawLine) &&
      isMarkdownTableDivider(lines[i + 1])
    ) {
      const headers = parseMarkdownTableCells(rawLine);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && isMarkdownTableRow(lines[j])) {
        rows.push(parseMarkdownTableCells(lines[j]));
        j += 1;
      }

      elements.push(
        <div
          key={`tbl-${i}`}
          className="my-2.5 w-full max-w-full overflow-x-auto rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950/75"
        >
          <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-blue-50/90 dark:bg-sky-950/65 border-b border-stone-200 dark:border-neutral-800">
                {headers.map((head, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3.5 py-2.5 font-display font-bold text-slate-950 dark:text-white border-r last:border-r-0 border-stone-200/80 dark:border-neutral-800"
                  >
                    <MathInline text={head} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/75 dark:divide-neutral-800/90">
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="odd:bg-white even:bg-stone-50/55 dark:odd:bg-transparent dark:even:bg-white/[0.02]"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3.5 py-2.5 text-slate-800 dark:text-neutral-200 align-top border-r last:border-r-0 border-stone-200/65 dark:border-neutral-800/80 leading-relaxed ${
                        cIdx === 0 ? 'font-semibold text-slate-950 dark:text-white' : ''
                      }`}
                    >
                      <MathInline text={row[cIdx] || ''} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      i = j;
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      elements.push(
        <hr key={`hr-${i}`} className="border-stone-200 dark:border-neutral-800 my-2" />
      );
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      const headingSegments = splitMathSegments(headingMatch[1]);
      elements.push(
        <h3
          key={`h-${i}`}
          className={`font-display text-base sm:text-lg font-bold text-slate-950 dark:text-white pt-1.5 ${alignClass}`}
        >
          {renderSegmentsInline(headingSegments)}
        </h3>
      );
      i += 1;
      continue;
    }

    const segments = splitMathSegments(rawLine);
    const isOnlyBlock = segments.length === 1 && segments[0].kind === 'block-math';

    if (isOnlyBlock) {
      elements.push(
        <div
          key={`blk-${i}`}
          className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 px-3 sm:px-4 py-2 overflow-x-auto"
        >
          <KatexNode expr={segments[0].value} displayMode />
        </div>
      );
      i += 1;
      continue;
    }

    // Hanging-indent bullet & numbered lines
    const bulletMatch = trimmed.match(/^(?:[-*•→]|(\d+[.)]))\s+(.+)$/);
    if (bulletMatch) {
      const marker = bulletMatch[1] || '•';
      const content = bulletMatch[2];
      const bulletSegments = splitMathSegments(content);
      elements.push(
        <div
          key={`li-${i}`}
          className="flex items-start gap-2.5 pl-1 sm:pl-2 text-left min-w-0"
        >
          <span
            className="text-slate-500 dark:text-sky-400 font-bold shrink-0 select-none mt-[1px] tabular-nums"
            aria-hidden="true"
          >
            {marker}
          </span>
          <div className="min-w-0 flex-1 break-words">
            {renderSegmentsInline(bulletSegments)}
          </div>
        </div>
      );
      i += 1;
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className={`${alignClass} break-words min-w-0`}>
        {renderSegmentsInline(segments)}
      </p>
    );
    i += 1;
  }

  return <div className={`space-y-2 break-words min-w-0 max-w-full ${className}`}>{elements}</div>;
};

export const MathInline: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const safeText = typeof text === 'string' ? text : '';
  const segments = splitMathSegments(safeText);
  return (
    <span className={`min-w-0 max-w-full break-words ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'inline-math' || seg.kind === 'block-math') {
          return <KatexNode key={idx} expr={seg.value} displayMode={false} />;
        }
        return <React.Fragment key={idx}>{renderBoldText(seg.value)}</React.Fragment>;
      })}
    </span>
  );
};
