interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  GEMINI_API_KEY: string;
  ELEVENLABS_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  ASSETS?: AssetsFetcher;
}

const DEFAULT_FIREBASE_PROJECT_ID = "gen-lang-client-0535882452";
const PRIMARY_TEXT_MODEL = "gemini-4-hydrogen";
const FALLBACK_TEXT_MODEL = "gemini-3.1-flash-lite";
const TTS_PRIMARY_MODEL = "gemini-3.8-flash-lite-tts";
const TTS_FALLBACK_MODEL = "gemini-3.8-flash-tts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

function redact(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b(?:\+?63|0)9\d{9}\b/g, "[redacted-phone]");
}

function base64UrlToUint8Array(segment: string): Uint8Array<ArrayBuffer> {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x4000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = base64UrlToUint8Array(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

interface JwkEntry extends JsonWebKey {
  kid?: string;
}

let cachedJwks: JwkEntry[] = [];
let jwksExpiryMs = 0;

async function getFirebaseJwks(forceRefresh = false): Promise<JwkEntry[]> {
  if (!forceRefresh && Date.now() < jwksExpiryMs && cachedJwks.length > 0) {
    return cachedJwks;
  }

  const res = await fetch(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status}).`);
  }

  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const data = (await res.json()) as { keys?: JwkEntry[] };
  cachedJwks = Array.isArray(data.keys) ? data.keys : [];
  jwksExpiryMs = Date.now() + maxAgeSec * 1000;
  return cachedJwks;
}

async function verifyUser(
  request: Request,
  projectId: string
): Promise<{ ok: boolean; error?: string }> {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return { ok: false, error: "Authentication required. Please sign in." };
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    return { ok: false, error: "Missing authentication token." };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, error: "Invalid session token format. Please sign in again." };
  }

  try {
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
    const payload = decodeBase64UrlJson<{
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
    }>(payloadB64);

    if (header.alg !== "RS256" || !header.kid) {
      return { ok: false, error: "Invalid session token algorithm." };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) {
      return { ok: false, error: "Session expired. Please sign in again." };
    }
    if (!payload.iat || payload.iat > nowSec + 300) {
      return { ok: false, error: "Invalid session timestamp. Check your device clock." };
    }
    if (payload.aud !== projectId) {
      return { ok: false, error: "Session project mismatch. Please sign in again." };
    }
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
      return { ok: false, error: "Session issuer mismatch. Please sign in again." };
    }
    if (!payload.sub || typeof payload.sub !== "string" || payload.sub.length > 128) {
      return { ok: false, error: "Invalid user session. Please sign in again." };
    }

    let jwks = await getFirebaseJwks(false);
    let jwk = jwks.find((k) => k.kid === header.kid);
    if (!jwk) {
      jwks = await getFirebaseJwks(true);
      jwk = jwks.find((k) => k.kid === header.kid);
    }
    if (!jwk) {
      return { ok: false, error: "Matching Firebase signing key not found." };
    }

    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const dataBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = base64UrlToUint8Array(signatureB64);
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      sigBytes,
      dataBytes
    );

    if (!valid) {
      return { ok: false, error: "Invalid session signature. Please sign in again." };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Session verification failed: ${err.message}`
          : "Session verification failed. Please sign in again.",
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: { mimeType?: string; data?: string };
      }>;
    };
  }>;
  error?: { message?: string; code?: number; status?: string };
}

async function callGeminiWithRetry(
  geminiApiKey: string,
  buildBody: (model: string) => Record<string, unknown>,
  attempts: Array<{ model: string; delayMs: number }> = [
    { model: PRIMARY_TEXT_MODEL, delayMs: 0 },
    { model: FALLBACK_TEXT_MODEL, delayMs: 450 },
    { model: FALLBACK_TEXT_MODEL, delayMs: 1200 },
  ]
): Promise<
  | { ok: true; data: GeminiRestResponse }
  | { ok: false; status: number; error: string; retryable: boolean }
> {
  let lastStatus = 502;
  let lastErrorMessage =
    "Could not reach Gemini right now. Please try again in a moment.";

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) await sleep(attempt.delayMs);

    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${attempt.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiApiKey,
            "User-Agent": "aistudio-build",
          },
          body: JSON.stringify(buildBody(attempt.model)),
        }
      );
    } catch {
      lastStatus = 503;
      if (i < attempts.length - 1) continue;
      return {
        ok: false,
        status: 503,
        error: "Network error connecting to Gemini API. Please try again.",
        retryable: true,
      };
    }

    const rawText = await response.text();
    let result: GeminiRestResponse = {};
    if (rawText) {
      try {
        result = JSON.parse(rawText) as GeminiRestResponse;
      } catch {
        result = { error: { message: rawText.slice(0, 300) } };
      }
    }

    if (response.ok) {
      return { ok: true, data: result };
    }

    lastStatus = response.status;
    lastErrorMessage =
      result.error?.message || `Gemini returned status ${response.status}.`;

    const isRetryableStatus = [404, 408, 429, 500, 502, 503, 504].includes(
      response.status
    );
    if (isRetryableStatus && i < attempts.length - 1) continue;

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: 403,
        error: `Gemini API key rejected (${response.status}): ${lastErrorMessage}`,
        retryable: false,
      };
    }
    if (response.status === 429) {
      return {
        ok: false,
        status: 429,
        error:
          "Gemini usage limit reached right now. Please wait a moment and try again.",
        retryable: true,
      };
    }
    if (response.status === 503) {
      return {
        ok: false,
        status: 503,
        error:
          "The AI service is experiencing a brief traffic spike right now. Please wait a few seconds and try again.",
        retryable: true,
      };
    }

    return {
      ok: false,
      status: lastStatus >= 400 ? lastStatus : 502,
      error: `Gemini error (${response.status}): ${lastErrorMessage}`,
      retryable: response.status >= 500,
    };
  }

  return {
    ok: false,
    status: lastStatus,
    error: lastErrorMessage,
    retryable: true,
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function extractZipXmlEntries(
  buffer: ArrayBuffer,
  shouldInclude: (fileName: string) => boolean
): Promise<Array<{ name: string; content: string }>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8", { fatal: false });

  // Locate End of Central Directory record (PK\x05\x06)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error("Invalid Office archive format.");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const results: Array<{ name: string; content: string }> = [];

  let pos = cdOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= bytes.length; i += 1) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;

    const compressionMethod = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);
    const fileName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));

    pos += 46 + nameLen + extraLen + commentLen;

    if (!shouldInclude(fileName)) continue;
    if (localHeaderOffset + 30 > bytes.length) continue;
    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = Math.min(bytes.length, dataStart + compressedSize);
    const compressedSlice = bytes.slice(dataStart, dataEnd);

    if (compressionMethod === 0) {
      results.push({ name: fileName, content: decoder.decode(compressedSlice) });
    } else if (compressionMethod === 8) {
      const stream = new Blob([compressedSlice])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      const content = await new Response(stream).text();
      results.push({ name: fileName, content });
    }
  }

  return results;
}

async function extractPptxText(buffer: ArrayBuffer): Promise<string> {
  const entries = await extractZipXmlEntries(buffer, (name) =>
    /^ppt\/slides\/slide\d+\.xml$/i.test(name)
  );
  if (entries.length === 0) {
    throw new Error("No slides found inside this PowerPoint (.pptx) file.");
  }

  const getSlideNum = (name: string) => {
    const match = name.match(/(\d+)\.xml$/);
    return match ? Number(match[1]) : 0;
  };
  entries.sort((a, b) => getSlideNum(a.name) - getSlideNum(b.name));

  const sections: string[] = [];
  for (const slide of entries) {
    const runs = Array.from(
      slide.content.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)
    )
      .map((m) => decodeXmlEntities(m[1]).trim())
      .filter(Boolean);
    if (runs.length > 0) {
      sections.push(`Slide ${getSlideNum(slide.name)}: ${runs.join(" ")}`);
    }
  }

  const combined = sections.join("\n\n").trim();
  if (!combined) {
    throw new Error("No readable text found in this PowerPoint (.pptx) presentation.");
  }
  return combined;
}

async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const entries = await extractZipXmlEntries(
    buffer,
    (name) => name === "word/document.xml"
  );
  if (entries.length === 0) {
    throw new Error("No readable document XML found inside this Word (.docx) file.");
  }

  const xml = entries[0].content;
  const paragraphs = xml.split(/<w:p(?:\s[^>]*)?>/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const textRuns = Array.from(
      para.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)
    ).map((m) => decodeXmlEntities(m[1]));
    const line = textRuns.join("").replace(/\s+/g, " ").trim();
    if (line) {
      lines.push(line);
    }
  }

  const combined = lines.join("\n").trim();
  if (!combined) {
    throw new Error("No readable text found in this Word (.docx) document.");
  }
  return combined;
}

async function handleExtractPost(request: Request, env: Env): Promise<Response> {
  const projectId = (
    env?.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID
  ).trim();

  try {
    const authResult = await verifyUser(request, projectId);
    if (!authResult.ok) {
      return json({ error: authResult.error || "Unauthorized." }, 401);
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return json({ error: "Expected multipart form data with an uploaded file." }, 400);
    }

    const fileEntry = formData.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return json({ error: "Please attach a PDF, PPTX, DOCX, TXT, MD, CSV, or image file." }, 400);
    }

    const file = fileEntry as File;
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      return json({ error: "File must be between 1 byte and 10 MB." }, 400);
    }

    const fileName = (file.name || "").toLowerCase();
    const mimeType = (file.type || "").toLowerCase().split(";")[0].trim();
    const ext = fileName.includes(".") ? `.${fileName.split(".").pop()}` : "";

    const isPdf = ext === ".pdf" || mimeType === "application/pdf";
    const isPptx =
      ext === ".pptx" ||
      mimeType ===
        "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    const isDocx =
      ext === ".docx" ||
      mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const isText =
      ext === ".txt" ||
      ext === ".md" ||
      ext === ".csv" ||
      mimeType === "text/plain" ||
      mimeType === "text/markdown" ||
      mimeType === "text/csv" ||
      mimeType === "application/csv";
    const isImage =
      [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ||
      mimeType.startsWith("image/");

    if (!isPdf && !isPptx && !isDocx && !isText && !isImage) {
      return json(
        { error: "Unsupported file type. Upload PDF, PPTX, DOCX, TXT, MD, CSV, PNG, JPG, or WEBP." },
        400
      );
    }

    const buffer = await file.arrayBuffer();
    let rawText = "";
    let sourceType: "pdf" | "pptx" | "docx" | "image" | "text" = "pdf";

    if (isPptx) {
      sourceType = "pptx";
      rawText = await extractPptxText(buffer);
    } else if (isDocx) {
      sourceType = "docx";
      rawText = await extractDocxText(buffer);
    } else if (isText) {
      sourceType = "text";
      rawText = new TextDecoder().decode(new Uint8Array(buffer)).replace(/^\uFEFF/, "").trim();
      if (!rawText) {
        return json({ error: "This text document is empty." }, 400);
      }
    } else {
      const geminiApiKey = (env?.GEMINI_API_KEY || "").trim();
      if (!geminiApiKey) {
        return json(
          {
            error:
              "GEMINI_API_KEY is missing in Cloudflare Worker Settings > Runtime variables.",
            retryable: false,
          },
          503
        );
      }

      sourceType = isPdf ? "pdf" : "image";
      const safeMime = isPdf
        ? "application/pdf"
        : mimeType === "image/jpeg" || ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : mimeType === "image/webp" || ext === ".webp"
        ? "image/webp"
        : "image/png";

      const base64Data = bytesToBase64(new Uint8Array(buffer));
      const prompt = isPdf
        ? "Extract and transcribe all readable Physics notes, definitions, explanations, formulas (wrapped in $...$ LaTeX where appropriate), units, and practice questions from this PDF cleanly and accurately. Replace any personal student/teacher names with [student]."
        : "Transcribe all Physics notes, text, equations, and units visible in this image cleanly and accurately. Format equations with LaTeX wrapped in $...$ where helpful. Do not include any personal names if visible; replace them with [student].";

      const geminiRes = await callGeminiWithRetry(geminiApiKey, (model) => ({
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: safeMime,
                  data: base64Data,
                },
              },
              { text: prompt },
            ],
          },
        ],
        ...(model === PRIMARY_TEXT_MODEL
          ? { generationConfig: { thinkingConfig: { thinkingLevel: "LOW" } } }
          : {}),
      }));

      if (!geminiRes.ok) {
        return json(
          { error: geminiRes.error, retryable: geminiRes.retryable },
          geminiRes.status
        );
      }

      rawText =
        geminiRes.data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim() || "";
    }

    const cleaned = redact(rawText.replace(/\r\n/g, "\n").trim()).slice(0, 95000);
    if (!cleaned) {
      return json(
        { error: "Could not extract readable text from the uploaded file." },
        400
      );
    }

    return json({ extractedText: cleaned, sourceType });
  } catch (error) {
    console.error("Extract error:", error);
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not extract document text.",
      },
      400
    );
  }
}

function sampleWholeDocument(raw: string, maxChars = 75000): string {
  const clean = redact(raw).trim();
  if (clean.length <= maxChars) return clean;
  const startLen = Math.floor(maxChars * 0.38);
  const midLen = Math.floor(maxChars * 0.32);
  const endLen = maxChars - startLen - midLen;
  const midStart = Math.max(startLen, Math.floor((clean.length - midLen) / 2));
  const endStart = Math.max(midStart + midLen, clean.length - endLen);
  return [
    clean.slice(0, startLen),
    "\n\n[... Document Middle Section ...]\n\n",
    clean.slice(midStart, midStart + midLen),
    "\n\n[... Document Final Section ...]\n\n",
    clean.slice(endStart),
  ].join("");
}

function normalizeReviewerMarkdown(raw: string): string {
  let text = String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /(?<!\\)\\n(?=\s*(?:[#*\-•→\dA-Z$]|Formula|Where|Given|NOTE|TIP|IMPORTANT|Final Answer))/g,
      "\n"
    );

  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => {
    const compact = inner.replace(/\s*\n\s*/g, " ").trim();
    return `\n$$${compact}$$\n`;
  });

  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner: string) => {
    const compact = inner.replace(/\s*\n\s*/g, " ").trim();
    return `\n$$${compact}$$\n`;
  });

  text = text.replace(/\*\*(\$\$?[^$\n]+\$\$?)\*\*/g, "$1").replace(/`(\$[^`\n]+\$)`/g, "$1");

  text = text.replace(
    /\*\*((?:Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given|Formula|Equation|Step-by-step\s+Solution|Solution|Final\s+Answer|Where|NOTE|TIP|EXAM\s+TRAP|IMPORTANT))\*\*:/gi,
    "**$1:**"
  );
  text = text.replace(
    /[ \t]+(?=(?:\*\*)?(?:Worked\s+Examples?|Real-Life\s+Examples?|Examples?|Given|Formula|Equation|Step-by-step\s+Solution|Solution|Final\s+Answer|Where|NOTE|TIP|EXAM\s+TRAP|IMPORTANT|Step\s+\d+)(?:\*\*)?:)/gi,
    "\n"
  );

  text = text.replace(
    /([^\n#])[ \t]+(#{2,4}[ \t]+(?=[A-Za-z0-9*$\\]))/g,
    "$1\n\n$2"
  );

  text = text.replace(/([^\n])[ \t]+([•→])[ \t]+/g, "$1\n$2 ");
  text = text.replace(/(:)[ \t]+([-•])[ \t]+/g, "$1\n$2 ");
  text = text.replace(/([^\n])[ \t]+(-[ \t]+\*\*[^*\n]{2,60}?\*\*:?)/g, "$1\n$2");
  text = text.replace(/([^\n0-9][.!?;:])[ \t]+(?=\d{1,2}[.)][ \t]+(?:\*\*)?[A-Z$\\])/g, "$1\n");

  text = text
    .split("\n")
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
    .join("\n");

  text = text
    .split("\n")
    .map((line) => {
      const t = line.trim();
      if (!t) return line;
      const isPureDiv =
        t.startsWith("|") &&
        t.endsWith("|") &&
        t
          .slice(1, -1)
          .split("|")
          .every((c) => /^:?-{1,}:?$/.test(c.trim()));
      if (isPureDiv) return line;

      const mathTokens: string[] = [];
      const maskedLine = t.replace(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g, (m) => {
        const tok = `\u0000M${mathTokens.length}\u0000`;
        mathTokens.push(m);
        return tok;
      });
      const divMatch =
        maskedLine.match(/\|(?:\s*:?-{1,}:?\s*\|){2,}/) ||
        maskedLine.match(/\|[ \t]*:?-{1,}:?[ \t]*\|[ \t]*:?-{1,}:?[ \t]*\|/);
      if (!divMatch) return line;

      const firstPipe = maskedLine.indexOf("|");
      const rawLead = firstPipe > 0 ? maskedLine.slice(0, firstPipe).trim() : "";
      let proseLead = "";
      let hashesLead = "";
      if (/^#{1,4}$/.test(rawLead)) {
        hashesLead = `${rawLead} `;
      } else if (rawLead) {
        const trailingHashes = rawLead.match(/^(.*?)\s+(#{1,4})$/);
        if (trailingHashes) {
          proseLead = trailingHashes[1].trim();
          hashesLead = `${trailingHashes[2]} `;
        } else {
          proseLead = rawLead;
        }
      }
      const rest = firstPipe > 0 ? maskedLine.slice(firstPipe).trim() : maskedLine;
      const colCount = Math.max(
        2,
        divMatch[0]
          .slice(1, -1)
          .split("|")
          .filter((c) => c.trim().length > 0).length
      );
      const chunks = rest.split(/\|[ \t]*\|/);
      const firstCells = chunks[0]
        ? chunks[0]
            .replace(/^\|+/, "")
            .replace(/\|+$/, "")
            .split("|")
            .map((c) => c.trim())
        : [];
      const out: string[] = [];
      if (proseLead) {
        out.push(
          proseLead.length <= 60 && !/[.:!?]$/.test(proseLead) && !proseLead.startsWith("#")
            ? `${hashesLead || "### "}${proseLead}`
            : proseLead
        );
      }
      if (
        firstCells.length === colCount + 1 &&
        !firstCells.slice(1).every((c) => /^:?-{1,}:?$/.test(c))
      ) {
        out.push(`${hashesLead || "### "}${firstCells[0]}`);
        chunks[0] = `| ${firstCells.slice(1).join(" | ")} |`;
      }

      const cellQueue: string[] = [];
      for (const chunk of chunks) {
        const clean = chunk.replace(/^\|+/, "").replace(/\|+$/, "").trim();
        if (!clean) continue;
        const cells = clean.split("|").map((c) => c.trim());
        cellQueue.push(...cells);
        while (cellQueue.length >= colCount) {
          out.push(`| ${cellQueue.splice(0, colCount).join(" | ")} |`);
        }
      }
      if (cellQueue.length > 0) {
        out.push(`| ${cellQueue.join(" | ")} |`);
      }
      return out
        .join("\n")
        .replace(/\u0000M(\d+)\u0000/g, (_m, idxStr: string) => mathTokens[Number(idxStr)] ?? "");
    })
    .join("\n");

  // Fix legacy/hallucinated standalone parallel resistance cell "$1/R_1 + 1/R_2$" without reciprocal/equals
  text = text
    .split("\n")
    .map((line) => {
      const t = line.trim();
      const looksLikeCircuitLine =
        t.startsWith("|") ||
        /(?:parallel|resistance|R_\{?(?:eq|tot|total|p)\}?)/i.test(t);
      if (!looksLikeCircuitLine) return line;
      return line
        .replace(
          /\$\s*1\s*\/\s*R_1\s*\+\s*1\s*\/\s*R_2(\s*\+\s*(?:\\dots|\.\.\.|1\s*\/\s*R_3))?\s*\$/g,
          (_m, tail = "") => `$(1/R_1 + 1/R_2${tail})^{-1}$`
        )
        .replace(
          /\$\s*\\frac\{1\}\{R_1\}\s*\+\s*\\frac\{1\}\{R_2\}(\s*\+\s*(?:\\dots|\.\.\.|\\frac\{1\}\{R_3\}))?\s*\$/g,
          (_m, tail = "") => `$\\left(\\frac{1}{R_1} + \\frac{1}{R_2}${tail}\\right)^{-1}$`
        );
    })
    .join("\n");

  return text.replace(/\n{3,}/g, "\n\n").trim();
}

async function handleGenerateStudySetPost(
  request: Request,
  env: Env
): Promise<Response> {
  const geminiApiKey = (env?.GEMINI_API_KEY || "").trim();
  if (!geminiApiKey) {
    return json(
      {
        error:
          "GEMINI_API_KEY is missing in Cloudflare Worker Settings > Runtime variables.",
        retryable: false,
      },
      503
    );
  }

  const projectId = (
    env?.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID
  ).trim();

  try {
    const authResult = await verifyUser(request, projectId);
    if (!authResult.ok) {
      return json({ error: authResult.error || "Unauthorized." }, 401);
    }

    let body: {
      title?: unknown;
      course?: unknown;
      extractedText?: unknown;
      focus?: unknown;
      questionCount?: unknown;
      cardCount?: unknown;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "Invalid JSON request body." }, 400);
    }

    if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 160) {
      return json({ error: "Valid material title is required." }, 400);
    }
    if (
      body.course !== "Physics 1" &&
      body.course !== "Physics 2" &&
      body.course !== "Physics 3"
    ) {
      return json({ error: "Course must be Physics 1, Physics 2, or Physics 3." }, 400);
    }
    if (typeof body.extractedText !== "string" || body.extractedText.trim().length < 20) {
      return json({ error: "Study material text must be at least 20 characters." }, 400);
    }

    const safeFocus =
      body.focus === "flashcards" ||
      body.focus === "full_flashcards" ||
      body.focus === "reviewer" ||
      body.focus === "full_reviewer" ||
      body.focus === "quiz" ||
      body.focus === "full_quiz"
        ? body.focus
        : "all";
    const safeContent = sampleWholeDocument(body.extractedText, 75000);
    const isFullQuiz = safeFocus === "full_quiz";
    const isFullFlashcards = safeFocus === "full_flashcards";
    const isFullReviewer = safeFocus === "full_reviewer";
    const isReviewerFocus = isFullReviewer || safeFocus === "reviewer";

    const requestedCount = isFullFlashcards
      ? 6
      : isFullReviewer
      ? 12
      : typeof body.questionCount === "number" && Number.isFinite(body.questionCount)
      ? Math.min(45, Math.max(6, Math.round(body.questionCount)))
      : isFullQuiz
      ? 30
      : safeFocus === "quiz"
      ? 25
      : safeFocus === "reviewer"
      ? 12
      : 20;

    const requestedCardCount =
      typeof body.cardCount === "number" && Number.isFinite(body.cardCount)
        ? Math.min(50, Math.max(6, Math.round(body.cardCount)))
        : isFullFlashcards
        ? 35
        : safeFocus === "flashcards"
        ? 25
        : isFullQuiz
        ? 6
        : isFullReviewer
        ? 15
        : 20;

    const focusHint = isFullQuiz
      ? `FULL QUIZ MODE: Create an exhaustive, non-repetitive ${requestedCount}-question comprehensive exam covering EVERY major section, concept, definition, formula, and application from the entire uploaded document (~60% "mcq", ~20% "true_false", ~20% "short_answer"). Keep flashcards compact (6 high-yield cards) and reviewerSummary cleanly organized with ## topic headings, crisp bullets, and single-line $$...$$ formulas.`
      : isFullFlashcards
      ? `FULL FLASHCARD DECK MODE: Create an exhaustive, non-repetitive ${requestedCardCount}-card active-recall flashcard deck covering EVERY major topic, definition, formula (with SI units), principle, and real-world application across the ENTIRE uploaded document (beginning, middle, and end). Keep reviewerSummary cleanly structured with ## topic headings, concise "- **Term:** ..." bullets, and an ## ALL FORMULAS summary.`
      : isReviewerFocus
      ? `FULL DETAILED REVIEWER MODE: Write an exhaustive, cleanly organized, exam-ready Full Detailed Reviewer ("reviewerSummary") covering EVERY topic, subtopic, definition, derivation/physical law, formula (with variable meanings & SI units), worked example, common misconception, and key takeaway across the ENTIRE uploaded document from start to finish (aim for 1,500 to 3,200 words, well-structured with ## and ### headings, separate-line bullets, and standalone single-line $$...$$ equations). Include ${requestedCardCount} supporting flashcards and ${requestedCount} supporting quiz questions.`
      : safeFocus === "quiz"
      ? `Create a comprehensive ${requestedCount}-question mixed quiz covering all major sections of the document, plus a cleanly structured section-by-section reviewer and ${requestedCardCount} flashcards.`
      : safeFocus === "flashcards"
      ? `Prioritize high-yield active-recall flashcards (${requestedCardCount} cards) and ${requestedCount} mixed quiz questions, plus a cleanly structured reviewer.`
      : `Produce a well-organized multi-section reviewer handout (using ## lessons, ### subtopics, separate-line bullets, single-line $$...$$ formulas, Where: unit bullets, tables, and ## ALL FORMULAS), ${requestedCardCount} high-yield flashcards, and ${requestedCount} mixed quiz questions covering the entire document.`;

    const reviewerFormatRules = `REVIEWER ORGANIZATION RULES (STRICT):
- Structure with clear ## lesson headers (e.g., "## L1: Topic Title", "## L2: Next Topic") and ### subheadings (e.g., "### Key Concepts", "### Comparison", "### Worked Example").
- Put EACH bullet point on its own line starting with "- **Key Term:** concise explanation" (NEVER write multi-sentence walls of prose or jam multiple bullets onto one line).
- For EVERY equation: put "Formula:" on its own line, followed on the NEXT line by a standalone single-line $$...$$ equation, followed by "Where:" on its own line and each variable on its OWN "• $symbol$ = meaning ($\\text{SI unit}$)" line.
- Put "NOTE:" exam traps on their own line. For comparison tables, ALWAYS put the heading on its own line (e.g., "### Comparison Table") and EACH Markdown table row on its OWN separate newline (header row, separator row "| :--- | :--- | :--- |", and each data row — NEVER put a heading and table on the same line or join rows with "| |"). Ensure exact physics formulas (e.g., parallel $R_{\\text{eq}} = (1/R_1 + 1/R_2)^{-1}$).
- Format Worked Examples with each label on its own line: "**Given:**", "**Formula:**", "**Step-by-step Solution:**", "**Final Answer:**".
- End with "## ALL FORMULAS", placing each formula name on one line and its standalone single-line $$...$$ equation on the very next line.
- Never split $$ across lines, never use \\[...\\] or \\begin{aligned}, and never wrap **bold** around $...$.`;

    const systemInstruction = isFullQuiz
      ? `You are creating a comprehensive Full Quiz strictly grounded in the provided uploaded document (PDF, DOCX, PPTX, TXT, notes, or slides). Wrap mathematical or physics formulas in $...$ KaTeX syntax when formulas appear. Generate:
1. "quizQuestions": EXACTLY ${requestedCount} varied, non-repetitive questions spanning the ENTIRE document (beginning, middle, and end), combining:
   - "mcq" (~60%): 4 clear plausible choices and 0-based "correctIndex"
   - "true_false" (~20%): choices ["True", "False"], "correctIndex" 0 or 1
   - "short_answer" (~20%): choices [], "correctIndex" 0, "acceptableAnswers" with 1-3 concise accepted answers (term, formula value, or value with/without unit)
   Include a helpful 1-2 sentence "explanation" citing the concept or formula for every question.
2. "reviewerSummary": A clean, strictly formatted section-by-section reviewer handout.
${reviewerFormatRules}
3. "flashcards": 5 concise Q&A recap cards from the document.
Never invent personal data or facts absent from the uploaded document.`
      : isFullFlashcards
      ? `You are creating a complete Full Flashcard Set strictly grounded in the provided uploaded document (PDF, DOCX, PPTX, TXT, image notes, or pasted text). Wrap mathematical or physics formulas in $...$ KaTeX syntax when formulas appear. Generate:
1. "flashcards": EXACTLY ${requestedCardCount} distinct, high-yield Q&A active-recall flashcards spanning EVERY section of the ENTIRE document (beginning, middle, and end):
   - "front": Crisp, specific question, term, equation prompt, or scenario (under 240 chars)
   - "back": Clear, accurate answer including exact definition, formula in $...$, SI units, or key takeaway (concise, easy to recall)
   Cover every major concept without duplicate or trivial cards.
2. "reviewerSummary": A clean, strictly formatted section-by-section study outline.
${reviewerFormatRules}
3. "quizQuestions": 5 quick review questions (mcq / true_false) from the document.
Never invent personal data or facts absent from the uploaded document.`
      : isReviewerFocus
      ? `You are creating an EXHAUSTIVE, EXAM-READY SUMMATIVE REVIEWER HANDOUT strictly grounded in the provided Study Material (aligned with DepEd Senior High School Grade 12 Physics 1–3 when applicable).
Target 1,500–3,200 words (strictly under 26,000 characters) for "reviewerSummary".
${reviewerFormatRules}

Also generate:
- "flashcards": ${requestedCardCount} high-yield Q&A flashcards reinforcing the reviewer's core concepts.
- "quizQuestions": ${requestedCount} mixed quiz questions ("mcq", "true_false", "short_answer") with explanations.
Never invent personal data or unsupported facts.`
      : `You are creating comprehensive study materials strictly based on the provided Study Material (aligned with Senior High School / Grade 12 standards and Physics 1–3 when applicable). Format "reviewerSummary" (700–1,500 words) following these strict rules:
${reviewerFormatRules}

Also generate:
- "flashcards": ${requestedCardCount} high-yield Q&A flashcards.
- "quizQuestions": ${requestedCount} mixed quiz questions combining "mcq" (4 choices, 0-based correctIndex), "true_false" (choices ["True", "False"], correctIndex 0 or 1), and "short_answer" (choices [], correctIndex 0, acceptableAnswers array with 1-3 concise accepted answers), plus a clear 1-2 sentence explanation for each. Never invent personal data.`;

    const responseSchema = {
      type: "OBJECT",
      properties: {
        reviewerSummary: {
          type: "STRING",
          description: isReviewerFocus
            ? "Exhaustive, cleanly organized Summative Reviewer Handout (1500-3200 words) using ## and ### headers, separate-line bullets, Formula: + single-line $$...$$ equations, Where: variable/unit bullets, Markdown tables, NOTE: tips, structured Worked Examples, and ## ALL FORMULAS."
            : "Cleanly organized Summative Reviewer Handout using ## and ### headers, separate-line bullets, Formula: + single-line $$...$$ equations, Where: variable/unit bullets, Markdown tables, and ## ALL FORMULAS.",
        },
        flashcards: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              front: { type: "STRING", description: "Question or concept prompt" },
              back: {
                type: "STRING",
                description: "Clear answer with $...$ formula and units if relevant",
              },
            },
            required: ["front", "back"],
          },
        },
        quizQuestions: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              type: {
                type: "STRING",
                description: "Must be one of: mcq, true_false, short_answer",
              },
              question: { type: "STRING" },
              choices: { type: "ARRAY", items: { type: "STRING" } },
              correctIndex: { type: "INTEGER" },
              acceptableAnswers: { type: "ARRAY", items: { type: "STRING" } },
              explanation: { type: "STRING" },
            },
            required: ["type", "question", "choices", "correctIndex", "explanation"],
          },
        },
      },
      required: ["reviewerSummary", "flashcards", "quizQuestions"],
    };

    const geminiRes = await callGeminiWithRetry(geminiApiKey, (model) => ({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Study Material Title: ${body.title}\nCourse: ${body.course}\nFocus: ${focusHint}\n\nMaterial Content:\n${safeContent}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema,
        ...(model === PRIMARY_TEXT_MODEL
          ? { thinkingConfig: { thinkingLevel: "LOW" } }
          : {}),
      },
    }));

    if (!geminiRes.ok) {
      return json(
        { error: geminiRes.error, retryable: geminiRes.retryable },
        geminiRes.status
      );
    }

    const rawText = (
      geminiRes.data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("") || "{}"
    )
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();

    let parsed: {
      reviewerSummary?: string;
      flashcards?: Array<{ front?: string; back?: string }>;
      quizQuestions?: Array<{
        type?: string;
        question?: string;
        choices?: unknown[];
        correctIndex?: number;
        acceptableAnswers?: unknown[];
        explanation?: string;
      }>;
    };

    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      return json(
        {
          error: "Generated study set came back in an unexpected format. Please try again.",
          retryable: true,
        },
        502
      );
    }

    const flashcards = (parsed.flashcards || [])
      .filter((c) => c?.front && c?.back)
      .slice(0, 50)
      .map((c) => ({
        front: String(c.front).trim().slice(0, 500),
        back: String(c.back).trim().slice(0, 1000),
      }));

    const quizQuestions = (parsed.quizQuestions || [])
      .filter((q) => q?.question)
      .slice(0, 45)
      .map((q) => {
        const qType =
          q.type === "true_false" || q.type === "short_answer" || q.type === "mcq"
            ? q.type
            : Array.isArray(q.choices) && q.choices.length === 2
            ? "true_false"
            : Array.isArray(q.acceptableAnswers) &&
              q.acceptableAnswers.length > 0 &&
              (!q.choices || q.choices.length === 0)
            ? "short_answer"
            : "mcq";

        if (qType === "short_answer") {
          const accepted = (Array.isArray(q.acceptableAnswers) ? q.acceptableAnswers : [])
            .map((a) => String(a).trim().slice(0, 120))
            .filter(Boolean)
            .slice(0, 5);
          return {
            type: "short_answer" as const,
            question: String(q.question).trim().slice(0, 500),
            choices: [] as string[],
            correctIndex: 0,
            acceptableAnswers: accepted.length > 0 ? accepted : ["See explanation"],
            explanation: String(
              q.explanation || "Review the formula and units in your study notes."
            )
              .trim()
              .slice(0, 600),
          };
        }

        if (qType === "true_false") {
          const idx = q.correctIndex === 1 ? 1 : 0;
          return {
            type: "true_false" as const,
            question: String(q.question).trim().slice(0, 500),
            choices: ["True", "False"],
            correctIndex: idx,
            explanation: String(
              q.explanation || "Review the concept in your study notes."
            )
              .trim()
              .slice(0, 600),
          };
        }

        const choices = (Array.isArray(q.choices) ? q.choices : [])
          .slice(0, 4)
          .map((ch) => String(ch).trim().slice(0, 300))
          .filter(Boolean);
        const safeChoices =
          choices.length >= 2 ? choices : ["Option A", "Option B", "Option C", "Option D"];
        const idx =
          typeof q.correctIndex === "number" &&
          q.correctIndex >= 0 &&
          q.correctIndex < safeChoices.length
            ? q.correctIndex
            : 0;

        return {
          type: "mcq" as const,
          question: String(q.question).trim().slice(0, 500),
          choices: safeChoices,
          correctIndex: idx,
          explanation: String(
            q.explanation || "Review the formula and units in your study notes."
          )
            .trim()
            .slice(0, 600),
        };
      });

    const normalizedSummary = normalizeReviewerMarkdown(
      String(parsed.reviewerSummary || "Summary unavailable.")
    );

    return json({
      reviewerSummary: (normalizedSummary || "Summary unavailable.").slice(0, 28000),
      flashcards,
      quizQuestions,
    });
  } catch (error) {
    console.error("Generate study set error:", error);
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate study set.",
        retryable: true,
      },
      500
    );
  }
}

function formatPhysicsTextForSpeech(raw: string): string {
  const normalized = raw
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[redacted-[^\]]+\]|\[student\]|\[\d+(?:,\s*\d+)*\]/gi, " ")
    .replace(/\$\$/g, " ")
    .replace(/\$/g, "")
    .replace(/\\(?:left|right|displaystyle|quad|qquad|,|;)\b/g, " ")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2")
    .replace(/\\sqrt\{([^}]+)\}/g, "square root of $1")
    .replace(/\\vec\{([^}]+)\}/g, "vector $1")
    .replace(/\\text\{([^}]+)\}/g, "$1")
    .replace(/\^\{\\circ\}|\\circ|°/g, " degrees")
    .replace(/\\sin\b/g, "sine ")
    .replace(/\\cos\b/g, "cosine ")
    .replace(/\\tan\b/g, "tangent ")
    .replace(/\bsin\(/g, "sine of (")
    .replace(/\bcos\(/g, "cosine of (")
    .replace(/\btan\(/g, "tangent of (")
    .replace(/\\Delta/g, "delta ")
    .replace(/\\theta/g, "theta ")
    .replace(/\\omega/g, "omega ")
    .replace(/\\alpha/g, "alpha ")
    .replace(/\\beta/g, "beta ")
    .replace(/\\gamma/g, "gamma ")
    .replace(/\\lambda/g, "lambda ")
    .replace(/\\mu/g, "mu ")
    .replace(/\\pi/g, "pi ")
    .replace(/\\rho/g, "rho ")
    .replace(/\\sigma/g, "sigma ")
    .replace(/\\tau/g, "tau ")
    .replace(/\\Phi|\\phi/g, "phi ")
    .replace(/\\varepsilon/g, "epsilon ")
    .replace(/\\Omega/g, "ohms ")
    .replace(/\\times|×/g, " times ")
    .replace(/\\cdot|·/g, " times ")
    .replace(/\\approx|≈/g, " is approximately ")
    .replace(/\\leq|≤/g, " is less than or equal to ")
    .replace(/\\geq|≥/g, " is greater than or equal to ")
    .replace(/\\neq|≠/g, " is not equal to ")
    .replace(/→|=>/g, " gives ")
    .replace(/\bm\/s\^\{?2\}?|\bm\/s²/gi, "meters per second squared")
    .replace(/\bm\/s\b/gi, "meters per second")
    .replace(/\bkm\/h\b/gi, "kilometers per hour")
    .replace(/\brad\/s\^\{?2\}?/gi, "radians per second squared")
    .replace(/\brad\/s\b/gi, "radians per second")
    .replace(/\bJ\/s\b/g, "joules per second")
    .replace(/\bN\/m\b/g, "newtons per meter")
    .replace(/\bN\/C\b/g, "newtons per coulomb")
    .replace(/\bkg\/m\^\{?3\}?|\bkg\/m³/gi, "kilograms per cubic meter")
    .replace(/\^\{?2\}?/g, " squared")
    .replace(/\^\{?3\}?/g, " cubed")
    .replace(/\^\{(-?\d+)\}/g, " to the power of $1")
    .replace(/\^(-?\d+)/g, " to the power of $1")
    .replace(/([A-Za-z])_\{([^}]+)\}/g, "$1 $2")
    .replace(/([A-Za-z])_([A-Za-z0-9]+)/g, "$1 $2")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s*\+\s*/g, " plus ")
    .replace(/(\d)\s*-\s*(\d)/g, "$1 minus $2")
    .replace(/\band\/or\b/gi, "or")
    .replace(/\b([A-Za-z]{2,})\s*\/\s*([A-Za-z]{2,})\b/g, "$1 or $2")
    .replace(/([A-Za-z0-9)])\s*\/\s*([A-Za-z0-9(])/g, "$1 divided by $2")
    .replace(/[{}]/g, " ")
    .replace(/[*#_`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (normalized.length <= 2600) return normalized;
  const sliced = normalized.slice(0, 2600);
  const lastStop = Math.max(sliced.lastIndexOf(". "), sliced.lastIndexOf("! "), sliced.lastIndexOf("? "));
  if (lastStop > 1800) {
    return sliced.slice(0, lastStop + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 1800 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function wrapRawPcmAsWavBytes(
  rawBytes: Uint8Array,
  mimeType: string
): { bytes: Uint8Array; mimeType: string } {
  const isRiff =
    rawBytes.length >= 12 &&
    rawBytes[0] === 0x52 &&
    rawBytes[1] === 0x49 &&
    rawBytes[2] === 0x46 &&
    rawBytes[3] === 0x46 &&
    rawBytes[8] === 0x57 &&
    rawBytes[9] === 0x41 &&
    rawBytes[10] === 0x56 &&
    rawBytes[11] === 0x45;

  if (isRiff || /audio\/(mpeg|mp3|ogg|webm|mp4|aac)/i.test(mimeType)) {
    return { bytes: rawBytes, mimeType: mimeType || "audio/wav" };
  }

  const rateMatch = mimeType.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const out = new Uint8Array(44 + rawBytes.length);
  const view = new DataView(out.buffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      out[offset + i] = str.charCodeAt(i);
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + rawBytes.length, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, rawBytes.length, true);
  out.set(rawBytes, 44);

  return { bytes: out, mimeType: "audio/wav" };
}

const ELEVENLABS_VOICE_MAP: Record<string, { id: string; preferred: string[] }> = {
  Aria: { id: "9BWtsMINqrJLrRacOk9x", preferred: ["aria", "rachel", "alice", "sarah"] },
  Sarah: { id: "EXAVITQu4vr4xnSDxMaL", preferred: ["sarah", "bella", "jessica", "laura"] },
  Liam: { id: "TX3LPaxmHKxFdv7VOQHJ", preferred: ["liam", "charlie", "josh", "antoni"] },
  Brian: { id: "nPczCjzI2devNBz1zQrb", preferred: ["brian", "daniel", "adam", "george"] },
  George: { id: "JBFqnCBsd6RMkjVDRZzb", preferred: ["george", "daniel", "callum", "brian"] },
};

const ELEVEN_TO_GEMINI_VOICE: Record<string, string> = {
  Aria: "Zephyr",
  Sarah: "Kore",
  Liam: "Puck",
  Brian: "Charon",
  George: "Fenrir",
  Zephyr: "Zephyr",
  Kore: "Kore",
  Puck: "Puck",
  Charon: "Charon",
  Fenrir: "Fenrir",
};

async function tryElevenLabsTts(
  apiKey: string,
  cleanText: string,
  voiceName?: string
): Promise<{ audioBase64: string; mimeType: string; provider: "elevenlabs" } | null> {
  const presetKey =
    voiceName && voiceName in ELEVENLABS_VOICE_MAP ? voiceName : "Aria";
  const primaryId = ELEVENLABS_VOICE_MAP[presetKey].id;

  const attemptCall = async (voiceId: string, modelId: string) => {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: modelId,
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
            style: 0.15,
            use_speaker_boost: true,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0) return null;
    return {
      audioBase64: bytesToBase64(new Uint8Array(buf)),
      mimeType: "audio/mpeg",
      provider: "elevenlabs" as const,
    };
  };

  const first = await attemptCall(primaryId, "eleven_flash_v2_5").catch(() => null);
  if (first) return first;

  const fallback = await attemptCall(primaryId, "eleven_multilingual_v2").catch(
    () => null
  );
  return fallback;
}

async function handleTtsPost(request: Request, env: Env): Promise<Response> {
  const geminiApiKey = (env?.GEMINI_API_KEY || "").trim();
  const elevenKey = (env?.ELEVENLABS_API_KEY || "").trim();

  if (!geminiApiKey && !elevenKey) {
    return json(
      {
        error:
          "GEMINI_API_KEY is missing in Cloudflare Worker Settings > Runtime variables.",
        retryable: false,
      },
      503
    );
  }

  const projectId = (
    env?.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID
  ).trim();

  try {
    const authResult = await verifyUser(request, projectId);
    if (!authResult.ok) {
      return json({ error: authResult.error || "Unauthorized." }, 401);
    }

    let body: { text?: unknown; voiceName?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "Invalid JSON request body." }, 400);
    }

    if (
      typeof body.text !== "string" ||
      !body.text.trim() ||
      body.text.length > 10000
    ) {
      return json(
        { error: "Readable text (1 to 10000 characters) is required." },
        400
      );
    }

    const cleanText = formatPhysicsTextForSpeech(redact(body.text));
    if (!cleanText) {
      return json({ error: "There is no readable text to speak." }, 400);
    }

    const voiceName = typeof body.voiceName === "string" ? body.voiceName : undefined;

    if (elevenKey) {
      const elevenResult = await tryElevenLabsTts(elevenKey, cleanText, voiceName);
      if (elevenResult) {
        return json(elevenResult);
      }
    }

    if (!geminiApiKey) {
      return json(
        { error: "Could not synthesize voice audio right now.", retryable: true },
        502
      );
    }

    const safeVoice =
      (voiceName && ELEVEN_TO_GEMINI_VOICE[voiceName]) || "Zephyr";

    const ttsAttempts: Array<{ model: string; withMetadata: boolean; delayMs: number }> = [
      { model: TTS_PRIMARY_MODEL, withMetadata: true, delayMs: 0 },
      { model: TTS_PRIMARY_MODEL, withMetadata: false, delayMs: 400 },
      { model: TTS_FALLBACK_MODEL, withMetadata: false, delayMs: 650 },
    ];

    let lastStatus = 502;
    let lastError = "Could not synthesize voice audio right now.";

    for (let i = 0; i < ttsAttempts.length; i += 1) {
      const attempt = ttsAttempts[i];
      if (attempt.delayMs > 0) await sleep(attempt.delayMs);

      const partPayload = attempt.withMetadata
        ? {
            text: cleanText,
            speechMetadata: {
              style:
                "Warm, natural, friendly human Physics tutor speaking clearly at a steady conversational pace with natural intonation and pauses",
            },
          }
        : { text: cleanText };

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${attempt.model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": geminiApiKey,
              "User-Agent": "aistudio-build",
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [partPayload] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: safeVoice,
                    },
                  },
                },
              },
            }),
          }
        );

        const rawText = await res.text();
        let data: GeminiRestResponse = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as GeminiRestResponse;
          } catch {
            data = { error: { message: rawText.slice(0, 200) } };
          }
        }

        if (res.ok) {
          const parts = data.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find((p) => Boolean(p.inlineData?.data));
          if (audioPart?.inlineData?.data) {
            const rawBytes = base64ToUint8Array(audioPart.inlineData.data);
            const wrapped = wrapRawPcmAsWavBytes(
              rawBytes,
              audioPart.inlineData.mimeType || "audio/wav"
            );
            return json({
              audioBase64: bytesToBase64(wrapped.bytes),
              mimeType: wrapped.mimeType,
              provider: "gemini",
            });
          }
          lastStatus = 502;
          lastError = "Voice synthesis returned no audio data.";
        } else {
          lastStatus = res.status;
          lastError = data.error?.message || `Gemini TTS returned ${res.status}.`;
        }
      } catch (err) {
        lastStatus = 503;
        lastError =
          err instanceof Error ? err.message : "Network error reaching Gemini TTS.";
      }
    }

    return json({ error: lastError, retryable: true }, lastStatus);
  } catch (error) {
    console.error("TTS error:", error);
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not synthesize natural speech right now.",
        retryable: true,
      },
      500
    );
  }
}

async function handleAiChatPost(request: Request, env: Env): Promise<Response> {
  const geminiApiKey = (env?.GEMINI_API_KEY || "").trim();
  if (!geminiApiKey) {
    return json(
      {
        error:
          "GEMINI_API_KEY is missing in Cloudflare Worker Settings > Runtime variables.",
        retryable: false,
      },
      503
    );
  }

  const projectId = (
    env?.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID
  ).trim();

  try {
    const authResult = await verifyUser(request, projectId);
    if (!authResult.ok) {
      return json({ error: authResult.error || "Unauthorized." }, 401);
    }

    let body: {
      question?: unknown;
      history?: Array<{ role?: string; content?: unknown }>;
      simpleMode?: unknown;
      materialContext?: {
        title?: unknown;
        course?: unknown;
        extractedText?: unknown;
      };
    };

    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "Invalid JSON request body." }, 400);
    }

    if (
      typeof body.question !== "string" ||
      !body.question.trim() ||
      body.question.length > 2000
    ) {
      return json(
        { error: "Please enter a Physics question (1 to 2000 characters)." },
        400
      );
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is { role: "user" | "assistant"; content: string } =>
              Boolean(item) &&
              (item.role === "user" || item.role === "assistant") &&
              typeof item.content === "string"
          )
          .slice(-6)
      : [];

    const promptParts: string[] = [];

    if (history.length > 0) {
      promptParts.push(
        "Recent Conversation:\n" +
          history
            .map(
              (item) =>
                `${item.role === "user" ? "Student" : "Tutor"}: ${redact(item.content).slice(0, 1200)}`
            )
            .join("\n")
      );
    }

    const material = body.materialContext;
    if (
      material &&
      typeof material.extractedText === "string" &&
      material.extractedText.trim().length > 0
    ) {
      const courseLabel =
        typeof material.course === "string" ? material.course.slice(0, 60) : "Physics";
      const titleLabel =
        typeof material.title === "string" ? material.title.slice(0, 160) : "Study Material";
      promptParts.push(
        `Selected Lesson / Study Material (${courseLabel} — "${titleLabel}"):\n` +
          redact(material.extractedText).slice(0, 20000)
      );
    }

    promptParts.push(
      "Student Question: " + redact(body.question.trim()).slice(0, 2000)
    );

    const simpleInstruction = body.simpleMode
      ? "\n8. EXPLAIN LIKE I AM 12 MODE IS ON: Use everyday, warm, relatable analogies (like riding a jeepney, basketball, or boiling water), very short sentences, zero jargon without explaining it first, and still show the formula clearly in $...$."
      : "";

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

    const geminiRes = await callGeminiWithRetry(geminiApiKey, (model) => ({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: promptParts.join("\n\n") }] }],
      ...(model === PRIMARY_TEXT_MODEL
        ? { generationConfig: { thinkingConfig: { thinkingLevel: "MEDIUM" } } }
        : {}),
    }));

    if (!geminiRes.ok) {
      return json(
        { error: geminiRes.error, retryable: geminiRes.retryable },
        geminiRes.status
      );
    }

    const answer = geminiRes.data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!answer) {
      return json(
        {
          error:
            "The AI Tutor returned an empty response. Please try rephrasing your question.",
          retryable: true,
        },
        502
      );
    }

    return json({ answer: answer.slice(0, 18000) });
  } catch (error) {
    console.error("AI Tutor error:", error);
    return json(
      {
        error:
          error instanceof Error
            ? `AI Tutor error: ${error.message}`
            : "The AI Tutor could not complete the request.",
        retryable: true,
      },
      500
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        geminiConfigured: Boolean((env?.GEMINI_API_KEY || "").trim()),
        elevenLabsConfigured: Boolean((env?.ELEVENLABS_API_KEY || "").trim()),
      });
    }

    if (url.pathname === "/api/ai-chat") {
      if (request.method === "GET") {
        return json({
          ok: true,
          service: "IsipAgham AI Tutor",
          configured: Boolean((env?.GEMINI_API_KEY || "").trim()),
        });
      }
      if (request.method === "POST") {
        return handleAiChatPost(request, env);
      }
      return json({ error: "Method not allowed." }, 405);
    }

    if (url.pathname === "/api/extract") {
      if (request.method === "POST") {
        return handleExtractPost(request, env);
      }
      return json({ error: "Method not allowed." }, 405);
    }

    if (url.pathname === "/api/generate-study-set") {
      if (request.method === "POST") {
        return handleGenerateStudySetPost(request, env);
      }
      return json({ error: "Method not allowed." }, 405);
    }

    if (url.pathname === "/api/tts") {
      if (request.method === "GET") {
        return json({
          ok: true,
          service: "IsipAgham Text-to-Speech",
          geminiConfigured: Boolean((env?.GEMINI_API_KEY || "").trim()),
          elevenLabsConfigured: Boolean((env?.ELEVENLABS_API_KEY || "").trim()),
        });
      }
      if (request.method === "POST") {
        return handleTtsPost(request, env);
      }
      return json({ error: "Method not allowed." }, 405);
    }

    if (url.pathname.startsWith("/api/")) {
      return json(
        { error: `API route ${url.pathname} is not configured on this Worker.` },
        404
      );
    }

    if (env?.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const contentType = assetRes.headers.get("content-type") || "";
      const isNoCacheAsset =
        contentType.includes("text/html") ||
        url.pathname === "/" ||
        url.pathname.endsWith(".html") ||
        url.pathname.endsWith("/sw.js") ||
        url.pathname.endsWith("/firebase-messaging-sw.js") ||
        url.pathname.endsWith("/manifest.webmanifest") ||
        /\/workbox-[^/]+\.js$/.test(url.pathname);

      if (isNoCacheAsset) {
        const headers = new Headers(assetRes.headers);
        headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
        headers.set("Pragma", "no-cache");
        return new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
      }
      return assetRes;
    }

    return json({ ok: true, service: "IsipAgham AI Worker" });
  },
};
