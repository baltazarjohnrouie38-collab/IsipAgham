import {
  GoogleGenAI,
  Type,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export class GeminiServiceError extends Error {
  statusCode: number;
  retryable: boolean;

  constructor(message: string, statusCode = 500, retryable = false) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

let cachedAiKey = '';
let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      'AI service is not configured right now. Please check GEMINI_API_KEY in Settings > Secrets.',
      503,
      false
    );
  }
  if (cachedAiClient && cachedAiKey === apiKey) {
    return cachedAiClient;
  }
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 120_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedAiKey = apiKey;
  return cachedAiClient;
}

interface ParsedApiError {
  code?: number;
  status?: string;
  message: string;
}

function extractApiErrorDetails(err: unknown): ParsedApiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const numericStatus =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;

  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const inner = parsed.error || parsed;
      return {
        code: typeof inner.code === 'number' ? inner.code : numericStatus,
        status: typeof inner.status === 'string' ? inner.status : undefined,
        message: typeof inner.message === 'string' ? inner.message : rawMessage,
      };
    } catch {
      // Fall through to plain-text matching
    }
  }

  return {
    code: numericStatus,
    message: rawMessage,
  };
}

function isRetryableError(details: ParsedApiError): boolean {
  if (details.code && [408, 429, 500, 502, 503, 504].includes(details.code)) {
    return true;
  }
  if (
    details.status &&
    ['UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'INTERNAL', 'DEADLINE_EXCEEDED'].includes(
      details.status.toUpperCase()
    )
  ) {
    return true;
  }
  return /high demand|temporarily unavailable|unavailable|rate limit|quota|timed? out|econnreset|etimedout|fetch failed|503|429/i.test(
    details.message
  );
}

function toFriendlyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const details = extractApiErrorDetails(err);
  const code = details.code;
  const status = (details.status || '').toUpperCase();

  if (code === 503 || status === 'UNAVAILABLE' || /high demand|unavailable/i.test(details.message)) {
    return new GeminiServiceError(
      'The AI Tutor is experiencing a brief traffic spike right now. Please wait a few seconds and try again.',
      503,
      true
    );
  }

  if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
    return new GeminiServiceError(
      'AI request limit reached for the moment. Please wait a short while and try again.',
      429,
      true
    );
  }

  if (code === 403 || code === 401 || status === 'PERMISSION_DENIED' || /api key/i.test(details.message)) {
    return new GeminiServiceError(
      'The AI service key needs attention. Please check GEMINI_API_KEY in Settings > Secrets.',
      403,
      false
    );
  }

  if (code === 400) {
    return new GeminiServiceError(
      'The AI Tutor could not process that request. Try shortening your question or uploaded excerpt.',
      400,
      false
    );
  }

  return new GeminiServiceError(
    'Could not reach the AI Tutor right now. Please try again in a moment.',
    502,
    true
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithResilience(
  ai: GoogleGenAI,
  buildParams: (model: string) => Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  const attempts: Array<{ model: string; delayBeforeMs: number }> = [
    { model: PRIMARY_MODEL, delayBeforeMs: 0 },
    { model: FALLBACK_MODEL, delayBeforeMs: 450 + Math.floor(Math.random() * 250) },
    { model: FALLBACK_MODEL, delayBeforeMs: 1400 + Math.floor(Math.random() * 400) },
    { model: PRIMARY_MODEL, delayBeforeMs: 2400 + Math.floor(Math.random() * 500) },
    { model: FALLBACK_MODEL, delayBeforeMs: 3600 + Math.floor(Math.random() * 600) },
  ];

  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayBeforeMs > 0) {
      await sleep(attempt.delayBeforeMs);
    }

    try {
      const params = buildParams(attempt.model);
      return await ai.models.generateContent({
        model: attempt.model,
        ...params,
      });
    } catch (err) {
      lastError = err;
      const details = extractApiErrorDetails(err);
      const isLast = i === attempts.length - 1;
      const canContinue =
        !isLast && (isRetryableError(details) || details.code === 404);

      if (!canContinue) {
        throw toFriendlyGeminiError(err);
      }
    }
  }

  throw toFriendlyGeminiError(lastError);
}

export function redactPotentialPii(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:\+?63|0)9\d{9}\b/g, '[redacted-phone]');
}

export async function ocrPhysicsImage(buffer: Buffer, mimeType: string): Promise<string> {
  const ai = getAiClient();
  const response = await generateWithResilience(ai, (model) => ({
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: buffer.toString('base64'),
          },
        },
        {
          text: 'Transcribe all Physics notes, text, equations, and units visible in this image cleanly and accurately. Format equations with LaTeX wrapped in $...$ where helpful. Do not include any personal names if visible; replace them with [student].',
        },
      ],
    },
    config:
      model === PRIMARY_MODEL
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : undefined,
  }));

  const extracted = (response.text || '').trim();
  if (!extracted) {
    throw new GeminiServiceError('No readable text was found in the image.', 400, false);
  }
  return redactPotentialPii(extracted).slice(0, 95000);
}

export interface GeneratedQuizQuestion {
  type: 'mcq' | 'true_false' | 'short_answer';
  question: string;
  choices: string[];
  correctIndex: number;
  acceptableAnswers?: string[];
  explanation: string;
}

export interface GeneratedStudySetPayload {
  reviewerSummary: string;
  flashcards: Array<{ front: string; back: string }>;
  quizQuestions: GeneratedQuizQuestion[];
}

export type StudySetGenerationFocus =
  | 'all'
  | 'flashcards'
  | 'full_flashcards'
  | 'reviewer'
  | 'full_reviewer'
  | 'quiz'
  | 'full_quiz';

function sampleWholeDocument(raw: string, maxChars = 75000): string {
  const clean = redactPotentialPii(raw).trim();
  if (clean.length <= maxChars) return clean;
  const startLen = Math.floor(maxChars * 0.38);
  const midLen = Math.floor(maxChars * 0.32);
  const endLen = maxChars - startLen - midLen;
  const midStart = Math.max(startLen, Math.floor((clean.length - midLen) / 2));
  const endStart = Math.max(midStart + midLen, clean.length - endLen);
  return [
    clean.slice(0, startLen),
    '\n\n[... Document Middle Section ...]\n\n',
    clean.slice(midStart, midStart + midLen),
    '\n\n[... Document Final Section ...]\n\n',
    clean.slice(endStart),
  ].join('');
}

export async function generateStudySetFromMaterial(params: {
  title: string;
  course: string;
  extractedText: string;
  focus?: StudySetGenerationFocus;
  questionCount?: number;
  cardCount?: number;
}): Promise<GeneratedStudySetPayload> {
  const ai = getAiClient();
  const safeContent = sampleWholeDocument(params.extractedText, 75000);
  const isFullQuiz = params.focus === 'full_quiz';
  const isFullFlashcards = params.focus === 'full_flashcards';
  const isFullReviewer = params.focus === 'full_reviewer';
  const isReviewerFocus = isFullReviewer || params.focus === 'reviewer';

  const requestedCount = isFullFlashcards
    ? 6
    : isFullReviewer
    ? 12
    : typeof params.questionCount === 'number' && Number.isFinite(params.questionCount)
    ? Math.min(45, Math.max(6, Math.round(params.questionCount)))
    : isFullQuiz
    ? 30
    : params.focus === 'quiz'
    ? 25
    : params.focus === 'reviewer'
    ? 12
    : 20;

  const requestedCardCount =
    typeof params.cardCount === 'number' && Number.isFinite(params.cardCount)
      ? Math.min(50, Math.max(6, Math.round(params.cardCount)))
      : isFullFlashcards
      ? 35
      : params.focus === 'flashcards'
      ? 25
      : isFullQuiz
      ? 6
      : isFullReviewer
      ? 15
      : 20;

  const focusHint = isFullQuiz
    ? `FULL QUIZ MODE: Create an exhaustive, non-repetitive ${requestedCount}-question comprehensive exam covering EVERY major section, concept, definition, formula, and application from the entire uploaded document (~60% "mcq", ~20% "true_false", ~20% "short_answer"). Keep flashcards compact (6 high-yield cards) and reviewerSummary concise (key takeaways by section) so all ${requestedCount} quizQuestions are thorough and complete.`
    : isFullFlashcards
    ? `FULL FLASHCARD DECK MODE: Create an exhaustive, non-repetitive ${requestedCardCount}-card active-recall flashcard deck covering EVERY major topic, definition, formula (with SI units), principle, and real-world application across the ENTIRE uploaded document (beginning, middle, and end). Keep reviewerSummary concise (section takeaways) and quizQuestions compact (6 quick check items) so all ${requestedCardCount} flashcards are crisp, distinct, and thorough.`
    : isReviewerFocus
    ? `FULL DETAILED REVIEWER MODE: Write an exhaustive, comprehensive, exam-ready Full Detailed Reviewer ("reviewerSummary") covering EVERY topic, subtopic, definition, derivation/physical law, formula (with variable meanings & SI units), worked example, common misconception, and key takeaway across the ENTIRE uploaded document from start to finish (aim for 1,500 to 3,200 words, well-structured with markdown headings). Include ${requestedCardCount} supporting flashcards and ${requestedCount} supporting quiz questions.`
    : params.focus === 'quiz'
    ? `Create a comprehensive ${requestedCount}-question mixed quiz covering all major sections of the document, plus a detailed section-by-section reviewer and ${requestedCardCount} flashcards.`
    : params.focus === 'flashcards'
    ? `Prioritize high-yield active-recall flashcards (${requestedCardCount} cards) and ${requestedCount} mixed quiz questions, plus a structured reviewer.`
    : `Produce a detailed multi-section reviewer summary (not a shallow blurb), ${requestedCardCount} high-yield flashcards, and ${requestedCount} mixed quiz questions covering the entire document.`;

  const systemInstruction = isFullQuiz
    ? `You are creating a comprehensive Full Quiz strictly grounded in the provided uploaded document (PDF, DOCX, PPTX, TXT, notes, or slides). Wrap mathematical or physics formulas in $...$ KaTeX syntax when formulas appear. Generate:
1. "quizQuestions": EXACTLY ${requestedCount} varied, non-repetitive questions spanning the ENTIRE document (beginning, middle, and end), combining:
   - "mcq" (~60%): 4 clear plausible choices and 0-based "correctIndex"
   - "true_false" (~20%): choices ["True", "False"], "correctIndex" 0 or 1
   - "short_answer" (~20%): choices [], "correctIndex" 0, "acceptableAnswers" with 1-3 concise accepted answers (term, formula value, or value with/without unit)
   Include a helpful 1-2 sentence "explanation" citing the concept or formula for every question.
2. "reviewerSummary": A well-organized section-by-section study guide covering the document's core topics.
3. "flashcards": 5 concise Q&A recap cards from the document.
Never invent personal data or facts absent from the uploaded document.`
    : isFullFlashcards
    ? `You are creating a complete Full Flashcard Set strictly grounded in the provided uploaded document (PDF, DOCX, PPTX, TXT, image notes, or pasted text). Wrap mathematical or physics formulas in $...$ KaTeX syntax when formulas appear. Generate:
1. "flashcards": EXACTLY ${requestedCardCount} distinct, high-yield Q&A active-recall flashcards spanning EVERY section of the ENTIRE document (beginning, middle, and end):
   - "front": Crisp, specific question, term, equation prompt, or scenario (under 240 chars)
   - "back": Clear, accurate answer including exact definition, formula in $...$, SI units, or key takeaway (concise, easy to recall)
   Cover every major concept without duplicate or trivial cards.
2. "reviewerSummary": A well-organized section-by-section outline of the document's key points and formulas.
3. "quizQuestions": 5 quick review questions (mcq / true_false) from the document.
Never invent personal data or facts absent from the uploaded document.`
    : isReviewerFocus
    ? `You are creating an EXHAUSTIVE, COMPLETE FULL DETAILED REVIEWER strictly grounded in the provided Study Material (aligned with DepEd Senior High School / Grade 12 standards and Physics 1–3 when applicable).
DO NOT write a short summary or shallow bullet list. Expand every major section in depth so a student can master the entire topic from this reviewer alone.
Requirements for "reviewerSummary" (target 1,500–3,200 words, strictly under 26,000 characters):
Organize with clear markdown headings:
- ## Core Overview & Big Picture — Explain what the topic covers, how concepts connect, and why it matters.
- ## Detailed Topic-by-Topic Breakdown — Create a separate ### subheading for EVERY major topic, law, and subtopic across the entire source material (beginning, middle, and end). Under each subheading, write clear conceptual explanations (how and why it works, conditions/assumptions, cause-and-effect relationships, key distinctions) plus structured bullet points.
- ## Complete Formula & Law Reference — List EVERY important formula, law, and constant. Show each main equation on its own single line using $$...$$ (or inline $...$), then explain every variable symbol, its SI unit, when the equation applies, and sign conventions.
- ## Worked Examples & Step-by-Step Applications — Provide 2 to 4 clear, complete worked examples grounded in the material showing **Given:**, **Formula:**, **Step-by-step Solution:**, and **Final Answer:** with SI units.
- ## Common Mistakes & Exam Traps — Highlight frequent misconceptions, unit/sign errors, and subtle differences students mix up.
- ## High-Yield Exam Checklist & Key Takeaways — Crisp rapid-recall summary of essential rules and must-know facts.

MATH & FORMATTING RULES (CRITICAL FOR CLEAN RENDERING):
- Wrap inline symbols, variables, and units in $...$ (e.g., $F = ma$, $v_0 = 20\\text{ m/s}$).
- Put standalone display equations on their own single line using $$...$$ (NEVER split $$ across multiple lines, NEVER use \\[...\\], NEVER use \\begin{aligned}, NEVER wrap **bold** around $...$).
- NEVER use markdown tables (|---|). Use headings, **bold labels**, and clean bullets instead.

Also generate:
- "flashcards": ${requestedCardCount} high-yield Q&A flashcards reinforcing the reviewer's core concepts.
- "quizQuestions": ${requestedCount} mixed quiz questions ("mcq", "true_false", "short_answer") with explanations.
Never invent personal data or unsupported facts.`
    : `You are creating comprehensive study materials strictly based on the provided Study Material (aligned with Senior High School / Grade 12 standards and Physics 1–3 when applicable). Wrap mathematical or physics formulas in $...$ KaTeX syntax when formulas appear (never use markdown tables or multi-line $$...$$). Generate: (1) a thorough, detailed multi-section reviewerSummary (at least 600–1,200 words) organized with ## headings covering core overview, detailed concept explanations, key formulas with SI units and variable meanings, a worked example, and key takeaways; (2) ${requestedCardCount} high-yield Q&A flashcards; (3) ${requestedCount} mixed quiz questions combining type "mcq" (4 choices, 0-based correctIndex), type "true_false" (choices ["True", "False"], correctIndex 0 or 1), and type "short_answer" (choices [], correctIndex 0, acceptableAnswers array with 1-3 concise accepted answers), plus a clear 1-2 sentence explanation for each. Never invent personal data.`;

  const response = await generateWithResilience(ai, (model) => ({
    contents: `Study Material Title: ${params.title}\nCourse: ${params.course}\nFocus: ${focusHint}\n\nUploaded Document Content:\n${safeContent}`,
    config: {
      ...(model === PRIMARY_MODEL
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : {}),
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reviewerSummary: {
            type: Type.STRING,
            description: isReviewerFocus
              ? 'Exhaustive, multi-section Full Detailed Reviewer (1500-3200 words) with ## and ### headings, conceptual breakdowns, $...$ and single-line $$...$$ formulas, SI units, worked examples, exam traps, and key takeaways (no markdown tables).'
              : 'Thorough, detailed study reviewer with ## headings, concept explanations, $...$ formulas, SI units, and key takeaways (no markdown tables).',
          },
          flashcards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                front: { type: Type.STRING, description: 'Question or concept prompt' },
                back: { type: Type.STRING, description: 'Clear answer with $...$ formula and units if relevant' },
              },
              required: ['front', 'back'],
            },
          },
          quizQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description: 'Must be one of: mcq, true_false, short_answer',
                },
                question: { type: Type.STRING },
                choices: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                acceptableAnswers: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                explanation: { type: Type.STRING },
              },
              required: ['type', 'question', 'choices', 'correctIndex', 'explanation'],
            },
          },
        },
        required: ['reviewerSummary', 'flashcards', 'quizQuestions'],
      },
    },
  }));

  const rawText = (response.text || '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: Partial<GeneratedStudySetPayload>;
  try {
    parsed = JSON.parse(rawText) as Partial<GeneratedStudySetPayload>;
  } catch {
    throw new GeminiServiceError(
      'Generated study set came back in an unexpected format. Please try again.',
      502,
      true
    );
  }

  const flashcards = (parsed.flashcards || [])
    .filter((c) => c?.front && c?.back)
    .slice(0, 50)
    .map((c) => ({
      front: String(c.front).trim().slice(0, 500),
      back: String(c.back).trim().slice(0, 1000),
    }));

  const quizQuestions: GeneratedQuizQuestion[] = (parsed.quizQuestions || [])
    .filter((q) => q?.question)
    .slice(0, 45)
    .map((q) => {
      const qType =
        q.type === 'true_false' || q.type === 'short_answer' || q.type === 'mcq'
          ? q.type
          : Array.isArray(q.choices) && q.choices.length === 2
          ? 'true_false'
          : Array.isArray(q.acceptableAnswers) && q.acceptableAnswers.length > 0 && (!q.choices || q.choices.length === 0)
          ? 'short_answer'
          : 'mcq';

      if (qType === 'short_answer') {
        const accepted = (Array.isArray(q.acceptableAnswers) ? q.acceptableAnswers : [])
          .map((a) => String(a).trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 5);
        return {
          type: 'short_answer',
          question: String(q.question).trim().slice(0, 500),
          choices: [],
          correctIndex: 0,
          acceptableAnswers: accepted.length > 0 ? accepted : ['See explanation'],
          explanation: String(q.explanation || 'Review the formula and units in your study notes.')
            .trim()
            .slice(0, 600),
        };
      }

      if (qType === 'true_false') {
        const idx = q.correctIndex === 1 ? 1 : 0;
        return {
          type: 'true_false',
          question: String(q.question).trim().slice(0, 500),
          choices: ['True', 'False'],
          correctIndex: idx,
          explanation: String(q.explanation || 'Review the concept in your study notes.')
            .trim()
            .slice(0, 600),
        };
      }

      const choices = (Array.isArray(q.choices) ? q.choices : [])
        .slice(0, 4)
        .map((ch) => String(ch).trim().slice(0, 300))
        .filter(Boolean);
      const safeChoices =
        choices.length >= 2 ? choices : ['Option A', 'Option B', 'Option C', 'Option D'];
      const idx =
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < safeChoices.length
          ? q.correctIndex
          : 0;

      return {
        type: 'mcq',
        question: String(q.question).trim().slice(0, 500),
        choices: safeChoices,
        correctIndex: idx,
        explanation: String(q.explanation || 'Review the formula and units in your study notes.')
          .trim()
          .slice(0, 600),
      };
    });

  return {
    reviewerSummary: String(parsed.reviewerSummary || 'Summary unavailable.').trim().slice(0, 28000),
    flashcards,
    quizQuestions,
  };
}

export async function askPhysicsTutor(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  simpleMode?: boolean;
  materialContext?: {
    title: string;
    course: string;
    extractedText: string;
  };
}): Promise<string> {
  const ai = getAiClient();
  const safeQuestion = redactPotentialPii(params.question).slice(0, 2000);
  const recentHistory = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${redactPotentialPii(m.content).slice(0, 1200)}`)
    .join('\n');

  const materialBlock = params.materialContext
    ? `\n\nSelected Lesson / Study Material (${params.materialContext.course} — "${params.materialContext.title}"):\n${redactPotentialPii(
        params.materialContext.extractedText
      ).slice(0, 20000)}`
    : '';

  const simpleInstruction = params.simpleMode
    ? '\n8. EXPLAIN LIKE I AM 12 MODE IS ON: Use everyday, warm, relatable analogies (like riding a jeepney, basketball, or boiling water), very short sentences, zero jargon without explaining it first, and still show the formula clearly in $...$.'
    : '';

  const systemInstruction = `You are IsipAgham's Physics Study Assistant for Grade 12 Academic Track students in the Philippines.
Rules you MUST follow strictly:
1. Answer topics within DepEd Senior High School General Physics 1, Physics 2, and Physics 3 (measurement, units, vectors, kinematics, Newton's laws, work/energy, momentum, rotational motion, gravitation, fluids, thermodynamics, waves/optics, electrostatics, DC circuits, magnetism, electromagnetic induction, and foundational physics math). If a question is completely outside physics/science, warmly explain that you specialize in Grade 12 Physics 1–3 and invite a physics question.
2. Give accurate, clear, encouraging, step-by-step answers tailored for Grade 12 students. For numerical/problem-solving questions, organize neatly with **Given:**, **Formula:**, **Step-by-step Solution:**, and **Final Answer:** (with the exact numerical value rounded cleanly and explicit SI units). Double-check degree vs. radian trig and arithmetic before writing the final value.
3. FORMATTING RULES FOR CLEAN RENDERING:
   - Wrap inline variables, units, and short equations in single-dollar KaTeX $...$ (e.g., $F = ma$, $v_0 = 20\\text{ m/s}$, $\\theta = 35^\\circ$).
   - Put standalone display equations on their own single line using $$...$$ (NEVER split $$ across multiple lines, NEVER use \\[...\\], NEVER use \\begin{aligned}, and NEVER wrap bold **...** around $...$).
   - Do NOT use markdown headings (#, ##, ###) or markdown tables (|---|). Use **bold labels** and clean numbered steps instead.
4. Keep explanations focused, conversational, and easy to follow—avoid repeating filler warnings.
5. When a Selected Lesson or Student Study Material is provided, prefer and reference that material first when it is relevant to the question.
6. If a specific class policy or missing lab value is not provided, state clearly what assumption is used (e.g., $g = 9.8\\text{ m/s}^2$) and advise confirming with their Physics teacher.
7. Never ask for or repeat personal information.${simpleInstruction}`;

  const promptParts: string[] = [];
  if (recentHistory) {
    promptParts.push(`Recent Conversation:\n${recentHistory}`);
  }
  if (materialBlock) {
    promptParts.push(materialBlock);
  }
  promptParts.push(`Student Question: ${safeQuestion}`);

  const response = await generateWithResilience(ai, (model) => ({
    contents: promptParts.join('\n\n'),
    config: {
      systemInstruction,
      ...(model === PRIMARY_MODEL
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }
        : {}),
    },
  }));

  const answer = (response.text || '').trim();
  if (!answer) {
    throw new GeminiServiceError(
      'The AI Tutor returned an empty response. Please try rephrasing your question.',
      502,
      true
    );
  }
  return answer.slice(0, 18000);
}

const TTS_PRIMARY_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_FALLBACK_MODEL = 'gemini-3.8-flash-tts';
const ALLOWED_TTS_VOICES = new Set(['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir']);
const ELEVENLABS_TO_GEMINI_VOICE: Record<string, string> = {
  Aria: 'Zephyr',
  Sarah: 'Kore',
  Liam: 'Puck',
  Brian: 'Charon',
  George: 'Fenrir',
};

function wrapRawPcmAsWav(rawBytes: Buffer, mimeType: string): { buffer: Buffer; mimeType: string } {
  const isAlreadyWav =
    rawBytes.length >= 12 &&
    rawBytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBytes.subarray(8, 12).toString('ascii') === 'WAVE';

  if (isAlreadyWav || /audio\/(mpeg|mp3|ogg|webm|mp4|aac)/i.test(mimeType)) {
    return { buffer: rawBytes, mimeType: mimeType || 'audio/wav' };
  }

  const rateMatch = mimeType.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + rawBytes.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(rawBytes.length, 40);

  return {
    buffer: Buffer.concat([header, rawBytes]),
    mimeType: 'audio/wav',
  };
}

export function formatPhysicsTextForSpeech(raw: string): string {
  const normalized = raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[redacted-[^\]]+\]|\[student\]|\[\d+(?:,\s*\d+)*\]/gi, ' ')
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, '')
    .replace(/\\(?:left|right|displaystyle|quad|qquad|,|;)\b/g, ' ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 over $2')
    .replace(/\\sqrt\{([^}]+)\}/g, 'square root of $1')
    .replace(/\\vec\{([^}]+)\}/g, 'vector $1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\^\{\\circ\}|\\circ|°/g, ' degrees')
    .replace(/\\sin\b/g, 'sine ')
    .replace(/\\cos\b/g, 'cosine ')
    .replace(/\\tan\b/g, 'tangent ')
    .replace(/\bsin\(/g, 'sine of (')
    .replace(/\bcos\(/g, 'cosine of (')
    .replace(/\btan\(/g, 'tangent of (')
    .replace(/\\Delta/g, 'delta ')
    .replace(/\\theta/g, 'theta ')
    .replace(/\\omega/g, 'omega ')
    .replace(/\\alpha/g, 'alpha ')
    .replace(/\\beta/g, 'beta ')
    .replace(/\\gamma/g, 'gamma ')
    .replace(/\\lambda/g, 'lambda ')
    .replace(/\\mu/g, 'mu ')
    .replace(/\\pi/g, 'pi ')
    .replace(/\\rho/g, 'rho ')
    .replace(/\\sigma/g, 'sigma ')
    .replace(/\\tau/g, 'tau ')
    .replace(/\\Phi|\\phi/g, 'phi ')
    .replace(/\\varepsilon/g, 'epsilon ')
    .replace(/\\Omega/g, 'ohms ')
    .replace(/\\times|×/g, ' times ')
    .replace(/\\cdot|·/g, ' times ')
    .replace(/\\approx|≈/g, ' is approximately ')
    .replace(/\\leq|≤/g, ' is less than or equal to ')
    .replace(/\\geq|≥/g, ' is greater than or equal to ')
    .replace(/\\neq|≠/g, ' is not equal to ')
    .replace(/→|=>/g, ' gives ')
    .replace(/\bm\/s\^\{?2\}?|\bm\/s²/gi, 'meters per second squared')
    .replace(/\bm\/s\b/gi, 'meters per second')
    .replace(/\bkm\/h\b/gi, 'kilometers per hour')
    .replace(/\brad\/s\^\{?2\}?/gi, 'radians per second squared')
    .replace(/\brad\/s\b/gi, 'radians per second')
    .replace(/\bJ\/s\b/g, 'joules per second')
    .replace(/\bN\/m\b/g, 'newtons per meter')
    .replace(/\bN\/C\b/g, 'newtons per coulomb')
    .replace(/\bkg\/m\^\{?3\}?|\bkg\/m³/gi, 'kilograms per cubic meter')
    .replace(/\^\{?2\}?/g, ' squared')
    .replace(/\^\{?3\}?/g, ' cubed')
    .replace(/\^\{(-?\d+)\}/g, ' to the power of $1')
    .replace(/\^(-?\d+)/g, ' to the power of $1')
    .replace(/([A-Za-z])_\{([^}]+)\}/g, '$1 $2')
    .replace(/([A-Za-z])_([A-Za-z0-9]+)/g, '$1 $2')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 minus $2')
    .replace(/\band\/or\b/gi, 'or')
    .replace(/\b([A-Za-z]{2,})\s*\/\s*([A-Za-z]{2,})\b/g, '$1 or $2')
    .replace(/([A-Za-z0-9)])\s*\/\s*([A-Za-z0-9(])/g, '$1 divided by $2')
    .replace(/[{}]/g, ' ')
    .replace(/[*#_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized.length <= 2600) return normalized;
  const sliced = normalized.slice(0, 2600);
  const lastStop = Math.max(sliced.lastIndexOf('. '), sliced.lastIndexOf('! '), sliced.lastIndexOf('? '));
  if (lastStop > 1800) {
    return sliced.slice(0, lastStop + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 1800 ? sliced.slice(0, lastSpace) : sliced).trim();
}

export async function synthesizeSpeechTts(params: {
  text: string;
  voiceName?: string;
}): Promise<{ audioBase64: string; mimeType: string; provider: 'gemini' }> {
  const ai = getAiClient();
  const cleanText = formatPhysicsTextForSpeech(redactPotentialPii(params.text));
  if (!cleanText) {
    throw new GeminiServiceError('There is no readable text to speak.', 400, false);
  }

  const mappedVoice =
    params.voiceName && ELEVENLABS_TO_GEMINI_VOICE[params.voiceName]
      ? ELEVENLABS_TO_GEMINI_VOICE[params.voiceName]
      : params.voiceName;
  const safeVoice =
    mappedVoice && ALLOWED_TTS_VOICES.has(mappedVoice) ? mappedVoice : 'Zephyr';

  const attempts: Array<{ model: string; withMetadata: boolean; delayMs: number }> = [
    { model: TTS_PRIMARY_MODEL, withMetadata: true, delayMs: 0 },
    { model: TTS_PRIMARY_MODEL, withMetadata: false, delayMs: 450 },
    { model: TTS_FALLBACK_MODEL, withMetadata: false, delayMs: 750 },
  ];

  let lastError: unknown = null;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const partPayload = attempt.withMetadata
        ? ({
            text: cleanText,
            speechMetadata: {
              style:
                'Warm, natural, friendly human Physics tutor speaking clearly at a steady conversational pace with natural intonation and pauses',
            },
          } as unknown as { text: string })
        : { text: cleanText };

      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: [
          {
            role: 'user',
            parts: [partPayload],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: safeVoice,
              },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => Boolean(p.inlineData?.data));
      if (audioPart?.inlineData?.data) {
        const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');
        const wav = wrapRawPcmAsWav(rawBuf, audioPart.inlineData.mimeType || 'audio/wav');
        return {
          audioBase64: wav.buffer.toString('base64'),
          mimeType: wav.mimeType,
          provider: 'gemini',
        };
      }
      throw new GeminiServiceError('Voice synthesis returned no audio data.', 502, true);
    } catch (err) {
      lastError = err;
      const details = extractApiErrorDetails(err);
      const isLast = i === attempts.length - 1;
      if (!isLast && (isRetryableError(details) || details.code === 400 || details.code === 404)) {
        continue;
      }
      throw toFriendlyGeminiError(err);
    }
  }

  throw toFriendlyGeminiError(lastError);
}
