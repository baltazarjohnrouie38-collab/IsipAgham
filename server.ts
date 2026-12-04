import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { requireAuth, type AuthenticatedRequest } from './server/verifyAuth.ts';
import { createRateLimiter } from './server/rateLimit.ts';
import { extractUploadedDocument } from './server/extract.ts';
import {
  askPhysicsTutor,
  GeminiServiceError,
  generateStudySetFromMaterial,
  redactPotentialPii,
  synthesizeSpeechTts,
} from './server/gemini.ts';
import {
  ElevenLabsServiceError,
  isElevenLabsConfigured,
  synthesizeElevenLabsTts,
} from './server/elevenlabs.ts';
import {
  AuthVerificationError,
  sendVerificationCode,
  validateAndConsumeSignupVerification,
  verifyEmailCode,
} from './server/authVerification.ts';

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const extractLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  label: 'document extraction',
});

const aiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
  label: 'AI generation',
});

const ttsLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 40,
  label: 'voice synthesis',
});

const authSendCodeLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  maxRequests: 6,
  label: 'verification code requests',
});

const authVerifyCodeLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  maxRequests: 15,
  label: 'verification code checks',
});

function sendRouteError(
  res: express.Response,
  err: unknown,
  fallbackMessage: string,
  defaultStatus = 500
) {
  if (err instanceof GeminiServiceError || err instanceof ElevenLabsServiceError) {
    res.status(err.statusCode).json({ error: err.message, retryable: err.retryable });
    return;
  }
  if (err instanceof AuthVerificationError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error(fallbackMessage, err);
  const msg = err instanceof Error ? err.message : fallbackMessage;
  res.status(defaultStatus).json({ error: msg });
}

function resolveAppOrigin(req: express.Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = req.get('host');
  if (host) {
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return 'https://ais-pre-rzjpmgxjkh3rjmnla3osxu-1004261770154.asia-southeast1.run.app';
}

function injectSeoTags(html: string, origin: string, reqPath: string): string {
  const safePath = reqPath.startsWith('/') ? reqPath : `/${reqPath}`;
  const canonicalUrl = `${origin}${safePath === '/' ? '/' : safePath}`;
  const imageUrl = `${origin}/isipagham-icon-512.png`;

  const seoHeadInject = [
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<meta property="og:url" content="${canonicalUrl}" />`,
  ].join('\n    ');

  let updated = html.replace(
    /content="(?:%BASE_URL%|\/)isipagham-icon-512\.png"/g,
    `content="${imageUrl}"`
  );
  if (!updated.includes('rel="canonical"')) {
    updated = updated.replace('</head>', `    ${seoHeadInject}\n  </head>`);
  }
  return updated;
}

app.get('/robots.txt', (req, res) => {
  const origin = resolveAppOrigin(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolveAppOrigin(req);
  const pages = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/lessons', changefreq: 'weekly', priority: '0.9' },
    { path: '/formulas', changefreq: 'monthly', priority: '0.8' },
    { path: '/visualizer', changefreq: 'monthly', priority: '0.8' },
    { path: '/study', changefreq: 'weekly', priority: '0.8' },
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map(
      (p) =>
        `  <url>\n    <loc>${origin}${p.path}</loc>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(xml);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/send-verification-code', authSendCodeLimiter, async (req, res) => {
  try {
    const { email, username } = req.body as {
      email?: unknown;
      username?: unknown;
    };

    if (typeof email !== 'string' || typeof username !== 'string') {
      res.status(400).json({ error: 'Username and email address are required.' });
      return;
    }

    const result = await sendVerificationCode({ email, username });
    res.json(result);
  } catch (err) {
    sendRouteError(res, err, 'Could not send verification code right now.', 500);
  }
});

app.post('/api/auth/verify-code', authVerifyCodeLimiter, (req, res) => {
  try {
    const { email, code, challengeToken } = req.body as {
      email?: unknown;
      code?: unknown;
      challengeToken?: unknown;
    };

    if (
      typeof email !== 'string' ||
      typeof code !== 'string' ||
      typeof challengeToken !== 'string'
    ) {
      res.status(400).json({ error: 'Email address, verification code, and challenge token are required.' });
      return;
    }

    const result = verifyEmailCode({ email, code, challengeToken });
    res.json(result);
  } catch (err) {
    sendRouteError(res, err, 'Could not verify the code right now.', 400);
  }
});

app.post('/api/auth/validate-signup', authVerifyCodeLimiter, (req, res) => {
  try {
    const { email, username, password, verificationToken } = req.body as {
      email?: unknown;
      username?: unknown;
      password?: unknown;
      verificationToken?: unknown;
    };

    if (
      typeof email !== 'string' ||
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      typeof verificationToken !== 'string'
    ) {
      res.status(400).json({ error: 'Username, verified email, and authentic password are required.' });
      return;
    }

    const result = validateAndConsumeSignupVerification({
      email,
      username,
      password,
      verificationToken,
    });
    res.json(result);
  } catch (err) {
    sendRouteError(res, err, 'Could not validate account signup details.', 400);
  }
});

app.post(
  '/api/extract',
  requireAuth,
  extractLimiter,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'File exceeds the 10 MB size limit.' });
          return;
        }
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please attach a PDF, PPTX, DOCX, or image file.' });
        return;
      }
      const result = await extractUploadedDocument(req.file);
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 'Could not extract document text.', 400);
    }
  }
);

app.post('/api/generate-study-set', requireAuth, aiLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const { title, course, extractedText, focus, questionCount, cardCount } = req.body as {
      title?: unknown;
      course?: unknown;
      extractedText?: unknown;
      focus?: unknown;
      questionCount?: unknown;
      cardCount?: unknown;
    };

    if (typeof title !== 'string' || !title.trim() || title.length > 160) {
      res.status(400).json({ error: 'Valid material title is required.' });
      return;
    }
    if (course !== 'Physics 1' && course !== 'Physics 2' && course !== 'Physics 3') {
      res.status(400).json({ error: 'Course must be Physics 1, Physics 2, or Physics 3.' });
      return;
    }
    if (typeof extractedText !== 'string' || extractedText.trim().length < 20) {
      res.status(400).json({ error: 'Study material text must be at least 20 characters.' });
      return;
    }

    const safeFocus =
      focus === 'flashcards' ||
      focus === 'full_flashcards' ||
      focus === 'reviewer' ||
      focus === 'full_reviewer' ||
      focus === 'quiz' ||
      focus === 'full_quiz'
        ? focus
        : 'all';
    const safeQuestionCount =
      typeof questionCount === 'number' && Number.isFinite(questionCount)
        ? Math.min(45, Math.max(6, Math.round(questionCount)))
        : undefined;
    const safeCardCount =
      typeof cardCount === 'number' && Number.isFinite(cardCount)
        ? Math.min(50, Math.max(6, Math.round(cardCount)))
        : undefined;

    const generated = await generateStudySetFromMaterial({
      title: title.trim(),
      course,
      extractedText: redactPotentialPii(extractedText),
      focus: safeFocus,
      questionCount: safeQuestionCount,
      cardCount: safeCardCount,
    });

    res.json(generated);
  } catch (err) {
    sendRouteError(res, err, 'Failed to generate study set.', 500);
  }
});

app.post('/api/ai-chat', requireAuth, aiLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const { question, history, simpleMode, materialContext } = req.body as {
      question?: unknown;
      history?: unknown;
      simpleMode?: unknown;
      materialContext?: {
        title?: unknown;
        course?: unknown;
        extractedText?: unknown;
      };
    };

    if (typeof question !== 'string' || !question.trim() || question.length > 2000) {
      res.status(400).json({ error: 'Please enter a Physics question (1 to 2000 characters).' });
      return;
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (m): m is { role: 'user' | 'assistant'; content: string } =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string'
          )
          .slice(-6)
      : [];

    const safeMaterial =
      materialContext &&
      typeof materialContext.title === 'string' &&
      typeof materialContext.course === 'string' &&
      typeof materialContext.extractedText === 'string'
        ? {
            title: materialContext.title.slice(0, 160),
            course: materialContext.course.slice(0, 32),
            extractedText: materialContext.extractedText.slice(0, 30000),
          }
        : undefined;

    const answer = await askPhysicsTutor({
      question: question.trim(),
      history: safeHistory,
      simpleMode: Boolean(simpleMode),
      materialContext: safeMaterial,
    });

    res.json({ answer });
  } catch (err) {
    sendRouteError(res, err, 'Could not get an answer right now.', 500);
  }
});

app.post('/api/tts', requireAuth, ttsLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const { text, voiceName } = req.body as {
      text?: unknown;
      voiceName?: unknown;
    };

    if (typeof text !== 'string' || !text.trim() || text.length > 10000) {
      res.status(400).json({ error: 'Readable text (1 to 10000 characters) is required.' });
      return;
    }

    const safeVoiceName = typeof voiceName === 'string' ? voiceName : undefined;

    if (isElevenLabsConfigured()) {
      try {
        const result = await synthesizeElevenLabsTts({
          text,
          voiceName: safeVoiceName,
        });
        res.json(result);
        return;
      } catch (elevenErr) {
        if (!process.env.GEMINI_API_KEY?.trim()) {
          throw elevenErr;
        }
        console.warn('ElevenLabs TTS failed, falling back to Gemini TTS:', elevenErr);
      }
    }

    const fallbackResult = await synthesizeSpeechTts({
      text,
      voiceName: safeVoiceName,
    });
    res.json(fallbackResult);
  } catch (err) {
    sendRouteError(res, err, 'Could not synthesize natural speech right now.', 500);
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const devSwKillSwitch = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) client.navigate(client.url);
    } catch {}
  })());
});
`;
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.send(devSwKillSwitch);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-hmr-websocket',
          enforce: 'post',
          transform(code: string, id: string) {
            if (
              id.includes('vite/dist/client/') &&
              code.includes('const createWebSocketModuleRunnerTransport = (options) => {')
            ) {
              return {
                code: code.replace(
                  'const createWebSocketModuleRunnerTransport = (options) => {',
                  'const createWebSocketModuleRunnerTransport = () => ({ async connect() {}, disconnect() {}, send() {} }); const _disabledWebSocketModuleRunnerTransport = (options) => {'
                ),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf8')
      : null;

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      if (cachedIndexHtml) {
        const origin = resolveAppOrigin(req);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(injectSeoTags(cachedIndexHtml, origin, req.path));
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      if (status === 413) {
        res.status(413).json({ error: 'Request payload too large.' });
        return;
      }
      console.error('Unhandled server error:', err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Something went wrong on the server. Please try again shortly.',
      });
    }
  );

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`IsipAgham server listening on http://0.0.0.0:${PORT}`);
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 150_000;
}

void startServer();
