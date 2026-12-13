import React from 'react';
import { BookOpen } from 'lucide-react';
import {
  KatexNode,
  MathInline,
  expandFlattenedMarkdownTables,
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
  embedded?: boolean;
}

interface ParsedFormulaTile {
  label: string;
  formulaExpr: string;
  unitNote?: string;
}

interface ReviewerSection {
  id: string;
  title: string | null;
  level: 1 | 2 | 0;
  isAllFormulas: boolean;
  lines: string[];
}

const WORKED_START_RE =
  /^(?:[-*•]\s+)?(?:\*\*)?(Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given)(?:\*\*)?:(?:\*\*)?(?:\s+(.*))?$/i;

const STEP_LABEL_RE =
  /^(?:[-*•]\s+)?(?:\*\*)?(Formula|Equation|Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given|Step-by-step\s+Solution|Solution|Final\s+Answer|Step\s+\d+)(?:\*\*)?:(?:\*\*)?(?:\s+(.*))?$/i;

const CALLOUT_RE =
  /^(?:[-*•]\s+)?(?:\*\*)?(NOTE|TIP|EXAM\s+TRAP|IMPORTANT)(?:\*\*)?:(?:\*\*)?(?:\s+(.*))?$/i;

function mapNonTableLines(input: string, fn: (line: string) => string): string {
  return input
    .split('\n')
    .map((line) => (isMarkdownTableRow(line) || isMarkdownTableDivider(line) ? line : fn(line)))
    .join('\n');
}

function normalizeReviewerContent(raw: string): string {
  let text = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(
      /(?<!\\)\\n(?=\s*(?:[#*\-•→\dA-Z$]|Formula|Where|Given|NOTE|TIP|IMPORTANT|Final Answer|Step\s+\d+))/g,
      '\n'
    );

  // Expand flattened or heading-jammed Markdown tables before running prose/bullet splitters
  text = expandFlattenedMarkdownTables(text);

  // Repair legacy standalone parallel resistance cell "$1/R_1 + 1/R_2$" without reciprocal/equals
  text = text
    .split('\n')
    .map((line) => {
      const t = line.trim();
      const looksLikeCircuitLine =
        isMarkdownTableRow(line) ||
        /(?:parallel|resistance|R_\{?(?:eq|tot|total|p)\}?)/i.test(t);
      if (!looksLikeCircuitLine) return line;
      return line
        .replace(
          /\$\s*1\s*\/\s*R_1\s*\+\s*1\s*\/\s*R_2(\s*\+\s*(?:\\dots|\.\.\.|1\s*\/\s*R_3))?\s*\$/g,
          (_m, tail = '') => `$(1/R_1 + 1/R_2${tail})^{-1}$`
        )
        .replace(
          /\$\s*\\frac\{1\}\{R_1\}\s*\+\s*\\frac\{1\}\{R_2\}(\s*\+\s*(?:\\dots|\.\.\.|\\frac\{1\}\{R_3\}))?\s*\$/g,
          (_m, tail = '') => `$\\left(\\frac{1}{R_1} + \\frac{1}{R_2}${tail}\\right)^{-1}$`
        );
    })
    .join('\n');

  // Normalize "**Label**:" into "**Label:**" and split jammed inline labels onto separate lines (skip table rows)
  text = text.replace(
    /\*\*((?:Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given|Formula|Equation|Step-by-step\s+Solution|Solution|Final\s+Answer|Where|NOTE|TIP|EXAM\s+TRAP|IMPORTANT))\*\*:/gi,
    '**$1:**'
  );
  text = mapNonTableLines(text, (line) =>
    line
      .replace(
        /[ \t]+(?=(?:\*\*)?(?:Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given|Formula|Equation|Step-by-step\s+Solution|Solution|Final\s+Answer|Where|NOTE|TIP|EXAM\s+TRAP|IMPORTANT|Step\s+\d+)(?:\*\*)?:)/gi,
        '\n'
      )
      // Split inline markdown headings jammed onto the end of another line (e.g. "Law ### Key Concepts")
      .replace(/([^\n#])[ \t]+(#{2,4}[ \t]+(?=[A-Za-z0-9*$\\]))/g, '$1\n\n$2')
      // Split jammed inline bullet symbols (• or →) onto separate lines
      .replace(/([^\n])[ \t]+([•→])[ \t]+/g, '$1\n$2 ')
      .replace(/(:)[ \t]+([-•])[ \t]+/g, '$1\n$2 ')
      .replace(/([^\n])[ \t]+(-[ \t]+\*\*[^*\n]{2,60}?\*\*:?)/g, '$1\n$2')
      // Split jammed numbered list steps after punctuation without breaking decimals like 9.8
      .replace(/([^\n0-9][.!?;:])[ \t]+(?=\d{1,2}[.)][ \t]+(?:\*\*)?[A-Z$\\])/g, '$1\n')
  );

  // Isolate inline "Formula: $$...$$" onto two clean lines
  text = text.replace(
    /^((?:[-*•]\s+)?(?:\*\*)?(?:Formula|Equation)\*?\*?:)[ \t]+(\$\$[\s\S]+?\$\$)\s*$/gim,
    '$1\n$2'
  );

  // Promote standalone bold topic headers when headings are missing
  text = text
    .split('\n')
    .map((line) => {
      const t = line.trim();
      if (
        /^\*\*(?:L\d+|Lesson\s+\d+|Part\s+[IVX\d]+|Module\s+\d+|Topic\s+\d+|\d+\.\s+[A-Z])[^*\n]{2,90}\*\*$/i.test(
          t
        )
      ) {
        return `## ${t.slice(2, -2).trim()}`;
      }
      return line;
    })
    .join('\n');

  const preprocessed = preprocessMarkdownMath(text).replace(/\n{3,}/g, '\n\n').trim();

  // If the entire reviewer lacks # or ## headings, promote ### headings or standalone bold titles into ##
  const splitLines = preprocessed.split('\n');
  const hasTopLevelHeading = splitLines.some((line) => /^#{1,2}\s+\S/.test(line.trim()));
  if (!hasTopLevelHeading) {
    const hasH3 = splitLines.some((line) => /^###\s+\S/.test(line.trim()));
    if (hasH3) {
      return splitLines
        .map((line) => {
          const trimmed = line.trim();
          if (/^###\s+(.+)$/.test(trimmed)) {
            return trimmed.replace(/^###\s+/, '## ');
          }
          return line;
        })
        .join('\n');
    }

    return splitLines
      .map((line) => {
        const trimmed = line.trim();
        if (
          /^\*\*[^*\n]{4,80}\*\*$/.test(trimmed) &&
          !/^(?:\*\*)?(?:Given|Formula|Equation|Step-by-step Solution|Solution|Final Answer|Where|NOTE|TIP|EXAM TRAP|IMPORTANT):?/i.test(
            trimmed
          )
        ) {
          return `## ${trimmed.slice(2, -2).trim()}`;
        }
        return line;
      })
      .join('\n');
  }

  return preprocessed;
}

function tryExtractFormulaTile(
  lines: string[],
  startIndex: number
): { tile: ParsedFormulaTile; nextIndex: number } | null {
  const line = lines[startIndex]?.trim() || '';
  if (!line) return null;

  // Pattern A: Single-line entry like "- **Ohm's Law:** $V = IR$" or "Work: $W = Fd\cos\theta$ ($\text{J}$)"
  const inlineMatch = line.match(
    /^(?:[-*•○]\s+|\d+[.)]\s+)?(?:\*\*)?(.+?)(?:\*\*)?\s*(?::|—|–|-)\s*(\$\$?[^$\n]+?\$\$?)(?:\s*\(([^()\n]{1,30})\))?\s*$/
  );
  if (inlineMatch) {
    const segs = splitMathSegments(inlineMatch[2].trim());
    if (segs.length === 1 && (segs[0].kind === 'block-math' || segs[0].kind === 'inline-math')) {
      return {
        tile: {
          label: inlineMatch[1].replace(/\*\*/g, '').trim(),
          formulaExpr: segs[0].value,
          unitNote: inlineMatch[3]?.trim(),
        },
        nextIndex: startIndex + 1,
      };
    }
  }

  // Pattern B: Two-line entry (Label on one line, standalone $$...$$ on next non-empty line)
  const match = line.match(/^(?:[-*•○]\s+|\d+[.)]\s+)?(?:\*\*)?([^:*$]{2,90}?)(?:\*\*)?:?\s*$/);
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
      const rawHeading = (h2 ? h2[1] : h1![1]).trim();
      const inlineSplit = rawHeading.match(/^(.*?)\s+(#{2,4}\s+.+)$/);
      const headingText = inlineSplit ? inlineSplit[1].trim() : rawHeading;
      const idx = sections.length;
      current = {
        id: `sec-${idx}`,
        title: headingText,
        level: h2 ? 2 : 1,
        isAllFormulas: /\ball\s+formulas?\b|\bformula\s+(?:sheet|summary|reference)\b/i.test(headingText),
        lines: inlineSplit ? [inlineSplit[2].trim()] : [],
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

function renderMarkdownTable(
  lines: string[],
  startIndex: number,
  keyPrefix: string
): { node: React.ReactNode; nextIndex: number } {
  const headers = parseMarkdownTableCells(lines[startIndex]);
  const rows: string[][] = [];
  let j = startIndex + 2;
  while (j < lines.length && isMarkdownTableRow(lines[j])) {
    rows.push(parseMarkdownTableCells(lines[j]));
    j += 1;
  }

  return {
    node: (
      <div
        key={`${keyPrefix}-tbl-${startIndex}`}
        className="my-2.5 w-full max-w-full overflow-x-auto rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950/75"
      >
        <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="bg-blue-50/85 dark:bg-sky-950/70 border-b border-stone-200 dark:border-neutral-800">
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
    ),
    nextIndex: j,
  };
}

function renderSingleStepLabel(
  labelMatch: RegExpMatchArray,
  key: string,
  insideExample = false
): React.ReactNode {
  const rawLabel = labelMatch[1].trim();
  const restText = (labelMatch[2] || '').trim();
  const isFinalAnswer = /final\s+answer/i.test(rawLabel);

  if (isFinalAnswer) {
    return (
      <div
        key={key}
        className="mt-1.5 rounded-xl border border-emerald-200/90 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/35 px-3.5 py-2.5 text-left text-xs sm:text-sm leading-[1.65] text-emerald-950 dark:text-emerald-100 max-w-[74ch]"
      >
        <span className="font-bold text-emerald-700 dark:text-emerald-300">
          {rawLabel}:
        </span>
        {restText ? (
          <span className="ml-1.5">{renderSegmentsInline(splitMathSegments(restText))}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      key={key}
      className={`text-left text-xs sm:text-[14.5px] leading-[1.7] max-w-[74ch] ${
        insideExample ? 'pt-0.5' : 'pt-1.5'
      }`}
    >
      <span className="font-bold text-[#0056D2] dark:text-sky-300">{rawLabel}:</span>
      {restText ? (
        <span className="ml-1.5 text-slate-800 dark:text-neutral-200">
          {renderSegmentsInline(splitMathSegments(restText))}
        </span>
      ) : null}
    </div>
  );
}

function tryCollectWherePanel(
  lines: string[],
  startIndex: number,
  keyPrefix: string
): { node: React.ReactNode; nextIndex: number } | null {
  const trimmed = lines[startIndex]?.trim() || '';
  const whereHeaderMatch = trimmed.match(/^(?:[-*•]\s+)?(?:\*\*)?Where:?\*?\*?\s*(.*)$/i);
  if (!whereHeaderMatch) return null;

  const varLines: string[] = [];
  if (whereHeaderMatch[1]?.trim()) {
    varLines.push(whereHeaderMatch[1].trim());
  }
  let probe = startIndex + 1;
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

  if (varLines.length === 0) return null;

  return {
    node: (
      <div
        key={`${keyPrefix}-where-${startIndex}`}
        className="my-2 rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-stone-50/75 dark:bg-neutral-900/65 px-4 py-3 space-y-2 max-w-[74ch]"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-left">
          Variables &amp; Units
        </p>
        <div className="space-y-1.5">
          {varLines.map((vl, vIdx) => {
            const eqIdx = vl.indexOf('=');
            const sym = eqIdx > 0 ? vl.slice(0, eqIdx).trim() : '';
            if (
              eqIdx > 0 &&
              sym.length > 0 &&
              sym.length <= 36 &&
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
    ),
    nextIndex: probe,
  };
}

function renderListItem(listMatch: RegExpMatchArray, key: string): React.ReactNode {
  const isAlphaOrNum = Boolean(listMatch[2]);
  const marker = isAlphaOrNum
    ? listMatch[2]
    : listMatch[1] === '→'
    ? '→'
    : listMatch[1] === '•'
    ? '•'
    : '–';
  const contentText = listMatch[3];

  return (
    <div
      key={key}
      className={`flex items-start gap-2.5 text-left min-w-0 max-w-[74ch] ${
        listMatch[1] === '•' || listMatch[1] === '○' ? 'pl-2.5 sm:pl-4' : 'pl-0.5'
      }`}
    >
      <span
        className="text-[#0066D6] dark:text-sky-400 font-bold shrink-0 select-none mt-[2px] tabular-nums"
        aria-hidden="true"
      >
        {marker}
      </span>
      <div className="min-w-0 flex-1 break-words leading-[1.7] text-slate-800 dark:text-neutral-200">
        {renderSegmentsInline(splitMathSegments(contentText))}
      </div>
    </div>
  );
}

function renderSectionLines(
  lines: string[],
  isAllFormulasSection: boolean,
  sectionKey: string,
  insideExample = false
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
      const tableRes = renderMarkdownTable(lines, i, sectionKey);
      blocks.push(tableRes.node);
      i = tableRes.nextIndex;
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`${sectionKey}-hr-${i}`}
          className="border-stone-200/80 dark:border-neutral-800 my-3"
        />
      );
      i += 1;
      continue;
    }

    // Subtopic Header (### / ####) — crisp editorial underline style, no pill box
    const h3Match = trimmed.match(/^#{3,4}\s+(.+)$/);
    if (h3Match) {
      blocks.push(
        <h4
          key={`${sectionKey}-h3-${i}`}
          className="font-display text-sm sm:text-[15.5px] font-bold text-[#0051C3] dark:text-sky-300 border-b border-stone-200/80 dark:border-neutral-800 pb-1.5 pt-3 first:pt-0 text-left"
        >
          <MathInline text={h3Match[1]} />
        </h4>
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
            className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1"
          >
            {tiles.map((t, tIdx) => (
              <div
                key={tIdx}
                className="rounded-xl border border-stone-200/90 dark:border-neutral-800 bg-stone-50/80 dark:bg-neutral-900/70 px-4 py-3 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 text-left">
                    <MathInline text={t.label} />
                  </p>
                  {t.unitNote && (
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                      <MathInline text={t.unitNote} />
                    </span>
                  )}
                </div>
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

    // Worked Example Block Grouper (Example / Real-Life Example / Given -> ... -> Final Answer)
    if (!insideExample && WORKED_START_RE.test(trimmed)) {
      const collectedLines: string[] = [rawLine];
      let probe = i + 1;
      let sawFinalAnswer = /final\s+answer/i.test(trimmed);

      while (probe < lines.length) {
        const probeRaw = lines[probe];
        const probeTrim = probeRaw.trim();

        if (/^#{1,4}\s+/.test(probeTrim) || /^-{3,}$/.test(probeTrim) || isMarkdownTableRow(probeRaw)) {
          break;
        }
        if (CALLOUT_RE.test(probeTrim)) {
          break;
        }
        // Stop before a brand new Worked Example header if we already reached a Final Answer or have gathered steps
        if (
          probe > i + 1 &&
          /^(?:[-*•]\s+)?(?:\*\*)?(?:Worked\s+Examples?|Real-Life\s+Examples?|Examples?)(?:\*\*)?:/i.test(
            probeTrim
          )
        ) {
          break;
        }
        if (sawFinalAnswer && !probeTrim) {
          // Consume trailing blank line then stop so subsequent text stays outside the example card
          probe += 1;
          break;
        }
        if (sawFinalAnswer && probeTrim && !STEP_LABEL_RE.test(probeTrim) && !/^\$\$/.test(probeTrim)) {
          break;
        }

        if (/final\s+answer/i.test(probeTrim)) {
          sawFinalAnswer = true;
        }

        collectedLines.push(probeRaw);
        probe += 1;
      }

      // Only wrap into a dedicated Worked Example box if it actually spans multiple parts or is explicitly an Example block
      const hasStepsOrFormula = collectedLines.some(
        (l, idx) =>
          idx > 0 &&
          (STEP_LABEL_RE.test(l.trim()) ||
            /^\$\$/.test(l.trim()) ||
            /^\d+[.)]\s+/.test(l.trim()))
      );

      if (hasStepsOrFormula || /^(?:[-*•]\s+)?(?:\*\*)?(?:Worked|Real-Life|Example)/i.test(trimmed)) {
        const headerMatch = collectedLines[0].trim().match(WORKED_START_RE);
        const headerKind = headerMatch?.[1]?.trim() || 'Worked Example';
        const firstRest = (headerMatch?.[2] || '').trim();
        const isGivenStart = /^given$/i.test(headerKind);

        const bodyLines = isGivenStart ? collectedLines : collectedLines.slice(1);
        const innerNodes = renderSectionLines(bodyLines, false, `${sectionKey}-ex-${i}`, true);

        blocks.push(
          <div
            key={`${sectionKey}-worked-${i}`}
            className="my-2.5 rounded-xl border border-stone-200/95 dark:border-neutral-800 bg-stone-50/80 dark:bg-neutral-900/55 p-3.5 sm:p-4 space-y-2 max-w-[74ch]"
          >
            <div className="flex flex-wrap items-baseline gap-2 border-b border-stone-200/75 dark:border-neutral-800 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0056D2] dark:text-sky-300">
                {isGivenStart ? 'Worked Example' : headerKind}
              </span>
              {!isGivenStart && firstRest && (
                <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-neutral-100 leading-relaxed">
                  {renderSegmentsInline(splitMathSegments(firstRest))}
                </span>
              )}
            </div>
            <div className="space-y-2">{innerNodes}</div>
          </div>
        );
        i = probe;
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
          className="my-2 rounded-xl bg-blue-50/60 dark:bg-sky-950/35 border border-blue-200/80 dark:border-sky-800/60 px-3 sm:px-5 py-2.5 text-center overflow-x-auto max-w-[74ch]"
        >
          <KatexNode expr={segments[0].value} displayMode />
        </div>
      );
      i += 1;
      continue;
    }

    // "Where:" + variable definitions grouped into Variables & Units panel
    const whereRes = tryCollectWherePanel(lines, i, sectionKey);
    if (whereRes) {
      blocks.push(whereRes.node);
      i = whereRes.nextIndex;
      continue;
    }

    // NOTE / TIP / EXAM TRAP / IMPORTANT Callout — clean all-around hairline border, zero border-l-4
    const calloutMatch = trimmed.match(CALLOUT_RE);
    if (calloutMatch) {
      const label = calloutMatch[1].toUpperCase();
      const body = (calloutMatch[2] || '').trim();
      const isTrap = label.includes('TRAP') || label === 'IMPORTANT';
      blocks.push(
        <div
          key={`${sectionKey}-note-${i}`}
          className={`my-2 rounded-xl border px-4 py-3 text-xs sm:text-sm text-left leading-[1.65] max-w-[74ch] space-y-1 ${
            isTrap
              ? 'border-amber-200/90 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100'
              : 'border-blue-200/85 dark:border-sky-800/65 bg-blue-50/70 dark:bg-sky-950/35 text-slate-800 dark:text-slate-200'
          }`}
        >
          <p
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isTrap
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-[#0056D2] dark:text-sky-300'
            }`}
          >
            {label}
          </p>
          {body && <div>{renderSegmentsInline(splitMathSegments(body))}</div>}
        </div>
      );
      i += 1;
      continue;
    }

    // Structured Step Label (Given, Formula, Step-by-step Solution, Solution, Final Answer, Step N)
    const stepLabelMatch = trimmed.match(STEP_LABEL_RE);
    if (stepLabelMatch) {
      blocks.push(renderSingleStepLabel(stepLabelMatch, `${sectionKey}-lbl-${i}`, insideExample));
      i += 1;
      continue;
    }

    // Standalone label without colon ("Formula", "Where", "Worked Example")
    if (/^(?:[-*•]\s+)?(?:\*\*)?(?:Formula|Where|Worked\s+Examples?)\*?\*?$/i.test(trimmed)) {
      const labelText = trimmed.replace(/^(?:[-*•]\s+)/, '').replace(/\*\*/g, '');
      blocks.push(
        <p
          key={`${sectionKey}-lbl2-${i}`}
          className="text-xs sm:text-sm font-bold text-[#0056D2] dark:text-sky-300 pt-1.5 text-left max-w-[74ch]"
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
      blocks.push(renderListItem(listMatch, `${sectionKey}-li-${i}`));
      i += 1;
      continue;
    }

    // Gently split overly long unbulleted prose blocks into scannable paragraphs
    if (trimmed.length > 340) {
      const splitChunks = trimmed
        .split(/(?<=[.!?])\s+(?=[A-Z][a-z]{2,})/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (splitChunks.length > 1) {
        splitChunks.forEach((chunk, cIdx) => {
          blocks.push(
            <p
              key={`${sectionKey}-p-${i}-${cIdx}`}
              className="text-left break-words leading-[1.7] max-w-[74ch] min-w-0 text-slate-800 dark:text-neutral-200"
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
        className="text-left break-words leading-[1.7] max-w-[74ch] min-w-0 text-slate-800 dark:text-neutral-200"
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
  embedded = false,
}) => {
  const safeContent = typeof content === 'string' ? content.trim() : '';
  const isEmptyOrUnavailable =
    !safeContent || /^summary unavailable\.?$/i.test(safeContent);

  if (isEmptyOrUnavailable) {
    return (
      <div
        className={
          embedded
            ? 'rounded-xl border border-stone-200/85 dark:border-neutral-800 bg-stone-50/75 dark:bg-neutral-900/55 p-6 text-center space-y-2'
            : 'rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/80 p-6 text-center space-y-2'
        }
      >
        <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-sky-950/50 text-[#0066D6] dark:text-sky-400">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          No formatted reviewer notes yet
        </p>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
          Click <span className="font-semibold text-slate-800 dark:text-neutral-200">Rebuild Reviewer</span> above to generate structured topics, equations, variable guides, and worked examples from this study set.
        </p>
      </div>
    );
  }

  const prepared = normalizeReviewerContent(safeContent);
  const lines = prepared.split('\n');
  const sections = splitIntoSections(lines);
  const titledSections = sections.filter((s) => s.title !== null);

  const containerClass = embedded
    ? 'space-y-5 text-sm sm:text-[15.5px] text-slate-800 dark:text-neutral-200 min-w-0 max-w-full'
    : 'rounded-2xl border border-stone-200/90 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/80 p-4 sm:p-6 md:p-7 space-y-5 text-sm sm:text-[15.5px] text-slate-800 dark:text-neutral-200 shadow-xs min-w-0 max-w-full';

  return (
    <article className={containerClass}>
      {/* Editorial Masthead */}
      {!compactHeader && (
        <header className="pb-3.5 border-b border-stone-200/85 dark:border-neutral-800 space-y-1 text-left">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-display text-lg sm:text-2xl font-bold text-[#0056D2] dark:text-sky-400 tracking-tight">
              {course || 'DepEd General Physics'}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Summative Reviewer Sheet
            </span>
          </div>
          <p className="text-sm sm:text-base font-medium text-slate-700 dark:text-slate-300">
            <MathInline text={title} />
          </p>
        </header>
      )}

      {/* Quick Section Jump Index when multi-section */}
      {titledSections.length >= 2 && (
        <nav
          aria-label="Reviewer sections"
          className="rounded-xl border border-stone-200/85 dark:border-neutral-800 bg-stone-50/75 dark:bg-neutral-900/55 p-3.5 space-y-2.5 text-left"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sections in this Reviewer ({titledSections.length})
          </p>
          <div className="flex flex-wrap gap-2">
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
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl border border-stone-200/90 dark:border-neutral-700/80 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#007AFF]/50 hover:text-[#0056D2] dark:hover:text-sky-300 transition-colors cursor-pointer"
              >
                <span className="font-mono text-[10px] font-bold text-[#0066D6] dark:text-sky-400 tabular-nums">
                  {sec.isAllFormulas ? '∑' : String(idx + 1).padStart(2, '0')}
                </span>
                <span className="truncate max-w-[220px]">
                  <MathInline text={sec.title || ''} />
                </span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Organized Section Blocks */}
      <div className="space-y-4 min-w-0">
        {sections.map((section, idx) => {
          const renderedBlocks = renderSectionLines(
            section.lines,
            section.isAllFormulas,
            section.id
          );

          if (!section.title) {
            return (
              <div key={section.id} className="space-y-2.5 min-w-0">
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
              <div className="flex items-center gap-2.5 bg-[#7da9eb]/25 dark:bg-sky-950/70 border-b border-[#6596e3]/45 dark:border-sky-800/60 px-4 sm:px-5 py-2.5 text-left">
                <span className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-md bg-[#0066D6] dark:bg-sky-500 text-white dark:text-slate-950 font-mono text-[11px] font-bold shrink-0 tabular-nums">
                  {displayNumber}
                </span>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white min-w-0 break-words">
                  <MathInline text={section.title} />
                </h3>
              </div>

              <div className="p-4 sm:p-5 md:p-6 space-y-2.5 min-w-0">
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
