import { auth } from './firebase';
import type { ExtractedSourceType } from '../../server/extract';
import type { GeneratedStudySetPayload } from '../../server/gemini';
import type { PhysicsCourse } from '../types';

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

function cleanErrorMessage(raw: string | undefined, fallback: string): string {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string } | string;
        message?: string;
      };
      if (typeof parsed.error === 'string') return parsed.error;
      if (parsed.error && typeof parsed.error === 'object') {
        if (parsed.error.code === 503 || parsed.error.status === 'UNAVAILABLE') {
          return 'The AI Tutor is experiencing a brief traffic spike right now. Please try again in a few seconds.';
        }
        if (parsed.error.message) return parsed.error.message;
      }
      if (parsed.message) return parsed.message;
    } catch {
      // fall through
    }
  }
  return trimmed;
}

function createTimeoutFetchOptions(
  timeoutMs: number,
  externalSignal?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('Request timed out. Please try again.'));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
      if (timedOut) {
        // no-op; preserves signal reason
      }
    },
  };
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const { signal, cleanup } = createTimeoutFetchOptions(timeoutMs, externalSignal);
  try {
    return await fetch(input, { ...init, signal });
  } catch (err) {
    if (err instanceof Error && err.message.includes('timed out')) {
      throw err;
    }
    if (signal.aborted && !externalSignal?.aborted) {
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    throw err;
  } finally {
    cleanup();
  }
}

async function parseJsonResponse<T>(response: Response, fallbackError: string): Promise<T & { error?: string }> {
  const text = await response.text();
  if (!text) {
    if (!response.ok) {
      throw new Error(`${fallbackError} (HTTP ${response.status})`);
    }
    return {} as T & { error?: string };
  }
  const trimmed = text.trim();
  if (trimmed.startsWith('<')) {
    let routePath = '/api';
    try {
      routePath = new URL(response.url || '/api', 'http://localhost').pathname;
    } catch {
      routePath = '/api';
    }
    throw new Error(
      `API route not found (${routePath} returned HTML instead of JSON, HTTP ${response.status}). Make sure your Worker or backend server is deployed.`
    );
  }
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    throw new Error(`${fallbackError} (HTTP ${response.status})`);
  }
}

export async function extractDocumentApi(file: File): Promise<{
  extractedText: string;
  sourceType: ExtractedSourceType;
}> {
  const headers = await getAuthHeader();
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetchWithTimeout(
    '/api/extract',
    {
      method: 'POST',
      headers,
      body: formData,
    },
    45_000
  );

  const data = await parseJsonResponse<{
    extractedText?: string;
    sourceType?: ExtractedSourceType;
  }>(response, 'Could not extract text from this file.');

  if (!response.ok || !data.extractedText || !data.sourceType) {
    throw new Error(cleanErrorMessage(data.error, 'Could not extract text from this file.'));
  }

  return {
    extractedText: data.extractedText,
    sourceType: data.sourceType,
  };
}

export async function generateStudySetApi(params: {
  title: string;
  course: PhysicsCourse;
  extractedText: string;
  focus?:
    | 'all'
    | 'flashcards'
    | 'full_flashcards'
    | 'reviewer'
    | 'full_reviewer'
    | 'quiz'
    | 'full_quiz';
  questionCount?: number;
  cardCount?: number;
}): Promise<GeneratedStudySetPayload> {
  const authHeaders = await getAuthHeader();
  const response = await fetchWithTimeout(
    '/api/generate-study-set',
    {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
    140_000
  );

  const data = await parseJsonResponse<GeneratedStudySetPayload>(
    response,
    'Failed to generate flashcards and quiz.'
  );
  if (!response.ok || !data.reviewerSummary) {
    throw new Error(cleanErrorMessage(data.error, 'Failed to generate flashcards and quiz.'));
  }
  return data;
}

export async function askPhysicsTutorApi(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  simpleMode?: boolean;
  materialContext?: {
    title: string;
    course: PhysicsCourse;
    extractedText: string;
  };
}): Promise<string> {
  const authHeaders = await getAuthHeader();
  const customAiEndpoint = (import.meta.env.VITE_AI_API_URL || '').trim();
  const endpoint = customAiEndpoint || '/api/ai-chat';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      },
      60_000
    );

    const data = await parseJsonResponse<{ answer?: string; retryable?: boolean }>(
      response,
      'Failed to get Physics assistant reply.'
    );

    if (response.ok && data.answer) {
      return data.answer;
    }

    const shouldRetry = attempt === 0 && (response.status === 503 || data.retryable);
    if (shouldRetry) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      continue;
    }

    throw new Error(cleanErrorMessage(data.error, 'Failed to get Physics assistant reply.'));
  }

  throw new Error('The AI Tutor is experiencing a brief traffic spike right now. Please try again.');
}

export type NaturalVoiceName = 'Aria' | 'Sarah' | 'Liam' | 'Brian' | 'George';

export async function synthesizeSpeechApi(params: {
  text: string;
  voiceName?: NaturalVoiceName;
  signal?: AbortSignal;
}): Promise<{ audioBase64: string; mimeType: string; provider?: 'elevenlabs' | 'gemini' }> {
  const authHeaders = await getAuthHeader();
  const response = await fetchWithTimeout(
    '/api/tts',
    {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: params.text,
        voiceName: params.voiceName,
      }),
    },
    30_000,
    params.signal
  );

  const data = await parseJsonResponse<{
    audioBase64?: string;
    mimeType?: string;
    provider?: 'elevenlabs' | 'gemini';
  }>(response, 'Could not generate natural speech.');

  if (!response.ok || !data.audioBase64) {
    throw new Error(cleanErrorMessage(data.error, 'Could not generate natural speech.'));
  }

  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || 'audio/mpeg',
    provider: data.provider,
  };
}

export async function sendEmailVerificationCodeApi(params: {
  email: string;
  username: string;
}): Promise<{
  challengeToken: string;
  maskedEmail: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
}> {
  const response = await fetchWithTimeout(
    '/api/auth/send-verification-code',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
    20_000
  );

  const data = await parseJsonResponse<{
    challengeToken?: string;
    maskedEmail?: string;
    expiresInSeconds?: number;
    cooldownSeconds?: number;
  }>(response, 'Could not send verification code right now.');

  if (!response.ok || !data.challengeToken) {
    throw new Error(cleanErrorMessage(data.error, 'Could not send verification code right now.'));
  }

  return {
    challengeToken: data.challengeToken,
    maskedEmail: data.maskedEmail || params.email,
    expiresInSeconds: data.expiresInSeconds || 600,
    cooldownSeconds: data.cooldownSeconds || 60,
  };
}

export async function verifyEmailCodeApi(params: {
  email: string;
  code: string;
  challengeToken: string;
}): Promise<{
  verified: true;
  verificationToken: string;
  expiresInSeconds: number;
}> {
  const response = await fetchWithTimeout(
    '/api/auth/verify-code',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
    20_000
  );

  const data = await parseJsonResponse<{
    verified?: boolean;
    verificationToken?: string;
    expiresInSeconds?: number;
  }>(response, 'Could not verify the code.');

  if (!response.ok || !data.verified || !data.verificationToken) {
    throw new Error(cleanErrorMessage(data.error, 'Could not verify the code.'));
  }

  return {
    verified: true,
    verificationToken: data.verificationToken,
    expiresInSeconds: data.expiresInSeconds || 900,
  };
}

export async function validateSignupApi(params: {
  email: string;
  username: string;
  password: string;
  verificationToken: string;
}): Promise<{ ok: true; email: string; username: string }> {
  const response = await fetchWithTimeout(
    '/api/auth/validate-signup',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
    20_000
  );

  const data = await parseJsonResponse<{
    ok?: boolean;
    email?: string;
    username?: string;
  }>(response, 'Could not validate signup details.');

  if (!response.ok || !data.ok || !data.email || !data.username) {
    throw new Error(cleanErrorMessage(data.error, 'Could not validate signup details.'));
  }

  return {
    ok: true,
    email: data.email,
    username: data.username,
  };
}
