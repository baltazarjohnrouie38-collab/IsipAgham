import React from 'react';
import {
  KatexNode,
  MathInline,
  isMarkdownTableDivider,
  isMarkdownTableRow,
  parseMarkdownTableCells,
  preprocessMarkdownMath,
  renderSegmentsInline,
  splitMathSegments,
} from '../ui/MathText';

interface ReviewerSheetProps {
  title: string;
  course?: string;
  content: string;
  compactHeader?: boolean;
}

interface ParsedFormulaTile {
  label: string;
  formulaExpr: string;
}

interface ReviewerSection {
  id: string;
  title: string | null;
  level: 1 | 2 | 0;
  isAllFormulas: boolean;
  lines: string[];
}

function normalizeReviewerContent(raw: string): string {
  let text = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(
      /(?<!\\)\\n(?=\s*(?:[#*\-•→\dA-Z$]|Formula|Where|Given|NOTE|TIP|IMPORTANT|Final Answer))/g,
      '\n'
    );

  // Split jammed inline Worked Example labels onto clean separate lines
  text = text.replace(
    /[ \t]+(?=(?:\*\*)?(?:Given|Formula|Step-by-step Solution|Solution|Final Answer|Where|NOTE|TIP|EXAM TRAP|IMPORTANT):\*?\*?)/gi,
    '\n'
  );

  // Split jammed inline bullet symbols (• or →) onto separate lines
  text = text.replace(/([^\n])[ \t]+([•→])[ \t]+/g, '$1\n$2 ');
  text = text.replace(/(:)[ \t]+([-•])[ \t]+/g, '$1\n$2 ');

  // Isolate inline "Formula: $$...$$" onto two clean lines
  text = text.replace(
    /^((?:[-*•]\s+)?(?:\*\*)?(?:Formula|Equation)\*?\*?:)[ \t]+(\$\$[\s\S]+?\$\$)\s*$/gim,
    '$1\n$2'
  );

  // Promote standalone bold Lesson / Part titles when headers are missing
  text = text
    .split('\n')
    .map((line) => {
      const t = line.trim();
      if (
        /^\*\*(?:L\d+|Lesson\s+\d+|Part\s+[IVX\d]+|Module\s+\d+|Topic\s+\d+)[:.\-–\s][^*]{2,90}\*\*$/i.test(
          t
        )
      ) {
        return `## ${t.slice(2, -2).trim()}`;
      }
      return line;
    })
    .join('\n');

  return preprocessMarkdownMath(text).replace(/\n{3,}/g, '\n\n').trim();
}

function tryExtractFormulaTile(
  lines: string[],
  startIndex: number
): { tile: ParsedFormulaTile; nextIndex: number } | null {
  const line = lines[startIndex]?.trim() || '';
  if (!line) return null;

  // Pattern A: Single-line entry like "- **Ohm's Law:** $V = IR$" or "Speed: $$v = d/t$$"
  const inlineMatch = line.match(
    /^(?:[-*•○]\s+|\d+[.)]\s+)?(?:\*\*)?(.+?)(?:\*\*)?\s*(?::|—|–|-)\s*(\$\$?[^$\n]+?\$\$?)\s*$/
  );
  if (inlineMatch) {
    const segs = splitMathSegments(inlineMatch[2].trim());
    if (segs.length === 1 && (segs[0].kind === 'block-math' || segs[0].kind === 'inline-math')) {
      return {
        tile: {
          label: inlineMatch[1].replace(/\*\*/g, '').trim(),
          formulaExpr: segs[0].value,
        },
        nextIndex: startIndex + 1,
      };
    }
  }

  // Pattern B: Two-line entry (Label on one line, standalone $$...$$ on next non-empty line)
  const match = line.match(/^(?:[-*•○]\s+|\d+[.)]\s+)?(?:\*\*)?([^:*$]+?)(?:\*\*)?:?\s*$/);
  if (!match) return null;

  let probe = startIndex + 1;
  while (probe < lines.length && !lines[probe].trim()) {
    probe += 1;
  }
  const nextTrim = lines[probe]?.trim() || '';
  const segs = splitMathSegments(nextTrim);
  if (segs.length === 1 && (segs[0].kind === 'block-math' || segs[0].kind === 'inline-math')) {
    return {
      tile: {
        label: match[1].replace(/\*\*/g, '').trim(),
        formulaExpr: segs[0].value,
      },
      nextIndex: probe + 1,
    };
  }
  return null;
}

function splitIntoSections(lines: string[]): ReviewerSection[] {
  const sections: ReviewerSection[] = [];
  let current: ReviewerSection = {
    id: 'sec-intro',
    title: null,
    level: 0,
    isAllFormulas: false,
    lines: [],
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const h2 = trimmed.match(/^##\s+(.+)$/);
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h2 || h1) {
      if (current.title !== null || current.lines.some((l) => l.trim().length > 0)) {
        sections.push(current);
      }
      const headingText = (h2 ? h2[1] : h1![1]).trim();
      const idx = sections.length;
      current = {
        id: `sec-${idx}`,
        title: headingText,
        level: h2 ? 2 : 1,
        isAllFormulas: /\ball\s+formulas?\b|\bformula\s+sheet\b/i.test(headingText),
        lines: [],
      };
    } else {
      current.lines.push(line);
    }
  }

  if (current.title !== null || current.lines.some((l) => l.trim().length > 0)) {
    sections.push(current);
  }

  return sections;
}

function renderSectionLines(
  lines: string[],
  isAllFormulasSection: boolean,
  sectionKey: string
): React.ReactNode[] {
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Markdown Table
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

      blocks.push(
        <div
          key={`${sectionKey}-tbl-${i}`}
          className="my-2.5 w-full max-w-full overflow-x-auto rounded-xl border border-[#6596e3]/75 dark:border-sky-800/70 bg-white dark:bg-neutral-950/75 shadow-xs"
        >
          <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#7ea9ea]/35 dark:bg-sky-950/80 border-b border-[#6596e3]/70 dark:border-sky-800/70">
                {headers.map((head, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-display font-bold text-slate-950 dark:text-white border-r last:border-r-0 border-[#6596e3]/45 dark:border-sky-900/50"
                  >
                    <MathInline text={head} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-200/70 dark:divide-neutral-800">
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="odd:bg-white even:bg-blue-50/25 dark:odd:bg-transparent dark:even:bg-white/[0.02]"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 text-slate-800 dark:text-neutral-200 align-top border-r last:border-r-0 border-blue-200/60 dark:border-neutral-800/80 ${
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
      blocks.push(
        <hr
          key={`${sectionKey}-hr-${i}`}
          className="border-stone-200 dark:border-neutral-800 my-2.5"
        />
      );
      i += 1;
      continue;
    }

    // Subtopic Header (### / ####)
    const h3Match = trimmed.match(/^#{3,4}\s+(.+)$/);
    if (h3Match) {
      blocks.push(
        <div
          key={`${sectionKey}-h3-${i}`}
          className="pt-2 first:pt-0"
        >
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#7ea8e8]/80 dark:border-sky-800/75 bg-blue-50/90 dark:bg-sky-950/55 px-3 py-1">
            <h4 className="font-display text-xs sm:text-sm font-bold text-[#0051C3] dark:text-sky-200">
              <MathInline text={h3Match[1]} />
            </h4>
          </div>
        </div>
      );
      i += 1;
      continue;
    }

    // "## ALL FORMULAS" Grid
    if (isAllFormulasSection) {
      const tiles: ParsedFormulaTile[] = [];
      let cursor = i;
      while (cursor < lines.length) {
        const curTrim = lines[cursor].trim();
        if (!curTrim) {
          cursor += 1;
          continue;
        }
        if (/^#{1,4}\s+/.test(curTrim) || isMarkdownTableRow(lines[cursor])) break;
        const extracted = tryExtractFormulaTile(lines, cursor);
        if (!extracted) break;
        tiles.push(extracted.tile);
        cursor = extracted.nextIndex;
      }

      if (tiles.length >= 1) {
        blocks.push(
          <div
            key={`${sectionKey}-fgrid-${i}`}
            className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1"
          >
            {tiles.map((t, tIdx) => (
              <div
                key={tIdx}
                className="rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-stone-50/90 dark:bg-neutral-900/80 px-3.5 py-3 flex flex-col justify-between gap-1.5"
              >
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 text-left">
                  <MathInline text={t.label} />
                </p>
                <div className="text-slate-950 dark:text-white overflow-x-auto no-scrollbar">
                  <KatexNode expr={t.formulaExpr} displayMode />
                </div>
              </div>
            ))}
          </div>
        );
        i = cursor;
        continue;
      }
    }

    // Standalone display formula block ($$...$$)
    const segments = splitMathSegments(rawLine);
    const isOnlyBlock = segments.length === 1 && segments[0].kind === 'block-math';
    if (isOnlyBlock) {
      blocks.push(
        <div
          key={`${sectionKey}-eq-${i}`}
          className="my-1.5 rounded-xl bg-blue-50/65 dark:bg-sky-950/35 border border-blue-200/80 dark:border-sky-800/60 px-3 sm:px-5 py-2.5 text-center overflow-x-auto"
        >
          <KatexNode expr={segments[0].value} displayMode />
        </div>
      );
      i += 1;
      continue;
    }

    // "Where:" + variable definitions grouped into clean Variables & Units panel
    const whereHeaderMatch = trimmed.match(/^(?:[-*•]\s+)?(?:\*\*)?Where:?\*?\*?\s*(.*)$/i);
    if (whereHeaderMatch) {
      const varLines: string[] = [];
      if (whereHeaderMatch[1]?.trim()) {
        varLines.push(whereHeaderMatch[1].trim());
      }
      let probe = i + 1;
      while (probe < lines.length) {
        const nextT = lines[probe].trim();
        if (!nextT) {
          probe += 1;
          continue;
        }
        if (/^(?:[•○→]|[-*]\s+(?:\$|\\|[A-Za-z][A-Za-z0-9_]*\s*=))/.test(nextT)) {
          varLines.push(nextT.replace(/^(?:[•○→*-]\s*)/, '').trim());
          probe += 1;
        } else {
          break;
        }
      }

      if (varLines.length > 0) {
        blocks.push(
          <div
            key={`${sectionKey}-where-${i}`}
            className="my-1.5 rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-stone-50/80 dark:bg-neutral-900/65 px-3.5 py-2.5 space-y-1.5"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-left">
              Variables &amp; Units
            </p>
            <div className="space-y-1">
              {varLines.map((vl, vIdx) => {
                const eqIdx = vl.indexOf('=');
                const sym = eqIdx > 0 ? vl.slice(0, eqIdx).trim() : '';
                if (
                  eqIdx > 0 &&
                  sym.length > 0 &&
                  sym.length <= 32 &&
                  (!sym.includes(' ') || /^\$[^$]+\$$/.test(sym))
                ) {
                  const desc = vl.slice(eqIdx + 1).trim();
                  return (
                    <div
                      key={vIdx}
                      className="flex items-baseline gap-2 text-xs sm:text-sm text-left leading-relaxed"
                    >
                      <span className="font-semibold text-slate-950 dark:text-white shrink-0">
                        <MathInline text={sym} />
                      </span>
                      <span className="text-slate-400 shrink-0">=</span>
                      <span className="text-slate-700 dark:text-neutral-300 min-w-0 break-words">
                        <MathInline text={desc} />
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={vIdx}
                    className="flex items-start gap-2 text-xs sm:text-sm text-left text-slate-700 dark:text-neutral-300 leading-relaxed"
                  >
                    <span className="text-[#0066D6] dark:text-sky-400 font-bold shrink-0">•</span>
                    <span className="min-w-0 break-words">
                      <MathInline text={vl} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
        i = probe;
        continue;
      }
    }

    // NOTE / Exam Trap callout
    if (/^(?:[-*•]\s+)?(?:\*\*)?(?:NOTE|TIP|EXAM TRAP|IMPORTANT):/i.test(trimmed)) {
      const cleanedNote = trimmed.replace(/^(?:[-*•]\s+)/, '');
      blocks.push(
        <div
          key={`${sectionKey}-note-${i}`}
          className="my-1.5 rounded-lg border-l-4 border-[#007AFF] dark:border-sky-400 bg-blue-50/70 dark:bg-sky-950/35 px-3.5 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 text-left leading-relaxed"
        >
          {renderSegmentsInline(splitMathSegments(cleanedNote))}
        </div>
      );
      i += 1;
      continue;
    }

    // Worked Example & Structured Step Labels (handles BOTH empty label lines AND inline "Given: m = 2 kg")
    const stepLabelMatch = trimmed.match(
      /^(?:[-*•]\s+)?(?:\*\*)?(Formula|Example|Real-Life Examples?|Given|Step-by-step Solution|Solution|Final Answer)(?:\*\*)?:(?:\*\*)?(?:\s+(.*))?$/i
    );
    if (stepLabelMatch) {
      const rawLabel = stepLabelMatch[1].trim();
      const restText = (stepLabelMatch[2] || '').trim();
      const isFinalAnswer = /final answer/i.test(rawLabel);

      blocks.push(
        <div
          key={`${sectionKey}-lbl-${i}`}
          className={`text-left text-xs sm:text-sm leading-relaxed ${
            isFinalAnswer
              ? 'mt-1 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/35 px-3 py-2 text-emerald-950 dark:text-emerald-100'
              : 'pt-1'
          }`}
        >
          <span
            className={`font-bold ${
              isFinalAnswer
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-[#0056D2] dark:text-sky-300'
            }`}
          >
            {rawLabel}:
          </span>
          {restText ? (
            <span className="ml-1.5 text-slate-800 dark:text-neutral-200">
              {renderSegmentsInline(splitMathSegments(restText))}
            </span>
          ) : null}
        </div>
      );
      i += 1;
      continue;
    }

    // Standalone "Formula" without colon
    if (/^(?:[-*•]\s+)?(?:\*\*)?(?:Formula|Where|Worked Examples?)\*?\*?$/i.test(trimmed)) {
      const labelText = trimmed.replace(/^(?:[-*•]\s+)/, '').replace(/\*\*/g, '');
      blocks.push(
        <p
          key={`${sectionKey}-lbl2-${i}`}
          className="text-xs sm:text-sm font-bold text-[#0056D2] dark:text-sky-300 pt-1 text-left"
        >
          {labelText}:
        </p>
      );
      i += 1;
      continue;
    }

    // Hanging-indent bullet or numbered list item
    const listMatch = trimmed.match(/^(?:([-*•○→])|(\d+[.)]|[a-z][.)]))\s+(.+)$/i);
    if (listMatch) {
      const isAlphaOrNum = Boolean(listMatch[2]);
      const marker = isAlphaOrNum
        ? listMatch[2]
        : listMatch[1] === '→'
        ? '→'
        : listMatch[1] === '•'
        ? '•'
        : '–';
      const contentText = listMatch[3];
      blocks.push(
        <div
          key={`${sectionKey}-li-${i}`}
          className={`flex items-start gap-2.5 text-left min-w-0 ${
            listMatch[1] === '•' || listMatch[1] === '○' ? 'pl-2.5 sm:pl-4' : 'pl-0.5'
          }`}
        >
          <span
            className="text-[#0066D6] dark:text-sky-400 font-bold shrink-0 select-none mt-[1px] tabular-nums"
            aria-hidden="true"
          >
            {marker}
          </span>
          <div className="min-w-0 flex-1 break-words leading-relaxed">
            {renderSegmentsInline(splitMathSegments(contentText))}
          </div>
        </div>
      );
      i += 1;
      continue;
    }

    // Safeguard: gently break overly long unbulleted prose walls into readable paragraphs
    if (trimmed.length > 360) {
      const splitChunks = trimmed
        .split(/(?<=[.!?])\s+(?=[A-Z][a-z]{2,})/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (splitChunks.length > 1) {
        splitChunks.forEach((chunk, cIdx) => {
          blocks.push(
            <p
              key={`${sectionKey}-p-${i}-${cIdx}`}
              className="text-left break-words leading-relaxed min-w-0"
            >
              {renderSegmentsInline(splitMathSegments(chunk))}
            </p>
          );
        });
        i += 1;
        continue;
      }
    }

    blocks.push(
      <p
        key={`${sectionKey}-p-${i}`}
        className="text-left break-words leading-relaxed min-w-0"
      >
        {renderSegmentsInline(segments)}
      </p>
    );
    i += 1;
  }

  return blocks;
}

export const ReviewerSheet: React.FC<ReviewerSheetProps> = ({
  title,
  course,
  content,
  compactHeader = false,
}) => {
  const safeContent = typeof content === 'string' ? content : '';
  const prepared = normalizeReviewerContent(safeContent);
  const lines = prepared.split('\n');
  const sections = splitIntoSections(lines);
  const titledSections = sections.filter((s) => s.title !== null);

  return (
    <article className="rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/80 p-4 sm:p-6 md:p-7 space-y-4 text-sm sm:text-[15.5px] text-slate-800 dark:text-neutral-200 shadow-xs min-w-0 max-w-full">
      {/* PDF-style Masthead */}
      {!compactHeader && (
        <header className="pb-3.5 border-b-2 border-[#0066D6]/25 dark:border-sky-500/30 space-y-1 text-left">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-display text-lg sm:text-2xl font-bold text-[#0056D2] dark:text-sky-400 tracking-tight">
              {course || 'DepEd General Physics'}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Summative Reviewer Sheet
            </span>
          </div>
          <p className="text-sm sm:text-base font-medium text-slate-700 dark:text-slate-300">
            {title}
          </p>
        </header>
      )}

      {/* Quick Section Jump Index when multi-section */}
      {titledSections.length >= 2 && (
        <nav
          aria-label="Reviewer sections"
          className="rounded-xl border border-stone-200/85 dark:border-neutral-800 bg-stone-50/80 dark:bg-neutral-900/60 p-3 space-y-2 text-left"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sections in this Reviewer ({titledSections.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {titledSections.map((sec, idx) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  document.getElementById(sec.id)?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200/90 dark:border-neutral-700/80 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#007AFF]/50 hover:text-[#0056D2] dark:hover:text-sky-300 transition-colors cursor-pointer"
              >
                <span className="font-mono text-[10px] font-bold text-[#0066D6] dark:text-sky-400">
                  {sec.isAllFormulas ? '∑' : String(idx + 1).padStart(2, '0')}
                </span>
                <span className="truncate max-w-[210px]">{sec.title}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Organized Section Cards */}
      <div className="space-y-4 min-w-0">
        {sections.map((section, idx) => {
          const renderedBlocks = renderSectionLines(
            section.lines,
            section.isAllFormulas,
            section.id
          );

          if (!section.title) {
            return (
              <div key={section.id} className="space-y-2 min-w-0">
                {renderedBlocks}
              </div>
            );
          }

          const displayNumber = section.isAllFormulas
            ? '∑'
            : String(
                sections.slice(0, idx + 1).filter((s) => s.title !== null && !s.isAllFormulas)
                  .length
              ).padStart(2, '0');

          return (
            <section
              key={section.id}
              id={section.id}
              className="rounded-2xl border border-[#7ea9ea]/55 dark:border-sky-800/60 bg-white dark:bg-neutral-950/65 overflow-hidden shadow-2xs scroll-mt-4"
            >
              <div className="flex items-center gap-2.5 bg-[#7da9eb]/25 dark:bg-sky-950/70 border-b border-[#6596e3]/45 dark:border-sky-800/60 px-4 py-2.5 text-left">
                <span className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-md bg-[#0066D6] dark:bg-sky-500 text-white dark:text-slate-950 font-mono text-[11px] font-bold shrink-0">
                  {displayNumber}
                </span>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white min-w-0 break-words">
                  <MathInline text={section.title} />
                </h3>
              </div>

              <div className="p-3.5 sm:p-5 space-y-2 min-w-0">
                {renderedBlocks}
              </div>
            </section>
          );
        })}
      </div>

      <footer className="pt-4 mt-2 border-t border-stone-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0056D2] dark:text-sky-400 font-semibold">
        <span>IsipAgham · DepEd Grade 12 STEM Reviewer</span>
        <span className="text-slate-500 dark:text-slate-400 font-normal">
          SI Units &amp; Concept Reference
        </span>
      </footer>
    </article>
  );
};
