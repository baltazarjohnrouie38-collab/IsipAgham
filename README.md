# IsipAgham

> **"Aral Physics, libre para sa lahat. Kaya mo 'yan!"**  
> A free, responsive Physics study web application for Grade 12 Senior High School STEM students in the Philippines covering **Physics 1, Physics 2, and Physics 3**. Hosted on **Cloudflare Workers** (`https://isipagham.isipagham.workers.dev/`) with **Firebase Authentication & Cloud Firestore**, **Google Gemini AI**, **Three.js 3D simulations**, and offline **PWA** study-pack support.

---

## Application Overview

IsipAgham brings together DepEd Grade 12 Physics curriculum lessons, an interactive 3D simulation lab, an AI Physics Assistant, **Saved Study Sets** (Reviewer, Flashcards, and Quizzes), a **Spaced-Repetition Schedule**, a **Pomodoro Timer**, a **Progress Dashboard**, **Text-to-Speech**, **Dark Mode**, and an opt-in **Leaderboard** inside a unified web and installable mobile experience.

---

## Physics Lesson Inventory (66 Lessons)

All **66 built-in lessons** are organized strictly under three courses:

| Course | Lessons | IDs / Codes | Core Topics Covered |
| --- | --- | --- | --- |
| **Physics 1** | **25** | `1.1–1.11`, `2.1–2.14` | Physics in society, SI units, precision/uncertainty, 1D & 2D kinematics, projectiles, circular motion, relative velocity, forces & FBDs, vector addition, Newton's laws, work & power, energy conservation, momentum & collisions, rotational kinematics, torque, moment of inertia, angular momentum, oscillations, and SHM. |
| **Physics 2** | **22** | `3.1–3.22` | Universal gravitation, gravitational potential energy & escape speed, fluid properties, Pascal's principle, buoyancy, continuity equation, Bernoulli's principle, heat transfer, temperature scales, calorimetry, phase changes, thermal expansion, Zeroth/First/Second laws of thermodynamics, P-V processes, heat engines, efficiency limits, refrigerators, and sustainable energy. |
| **Physics 3** | **19** | `P3.1–P3.19` | Electric charge & quantization, Coulomb's law, electric fields & flux/Gauss's law, electric potential & potential energy, capacitors & dielectrics, electric current, Ohm's law, series & parallel resistor circuits, Kirchhoff's rules, RC/electrical safety, magnets & magnetic forces, Biot-Savart & Ampère's laws, Faraday's & Lenz's laws, generators, inductance, and AC circuits/transformers. |
| **Total** | **66** | — | **Complete Physics 1 + Physics 2 + Physics 3 library** |

Each lesson includes:
- Learning objectives & DepEd STEM competency alignment metadata (`depedStandards.ts` + course enrichments)
- KaTeX-rendered formulas (`$...$` / `$$...$$`), key terms with symbols/units, and real-world Philippine & STEM examples
- Step-by-step worked examples, DepEd exam common-mistake notes, and 2 interactive self-check questions
- Lesson-level interactive matching/order/challenge activity (`LessonInteractiveActivity`)
- Previous / Next lesson navigation, Text-to-Speech, and 1-tap links to **3D Lab**, **Ask the AI**, **Flashcards**, and **Quiz**

---

## Core Features

- **Physics Lessons & Formula Bank (`/lessons`, `/lessons/:lessonId`, `/formulas`)**:
  - 66 structured lessons across **Physics 1 (25)**, **Physics 2 (22)**, and **Physics 3 (19)**.
  - Formula reference sheet covering 66 grouped lesson equations, 8 physical constants, copy-to-clipboard formatting, and a quick physics calculation helper.
- **AI Physics Assistant powered by Gemini (`/ai`)**:
  - Multi-thread saved chat history in Cloud Firestore (`aiChatSessions` + `aiMessages`).
  - Grounded in any selected built-in lesson or uploaded study material, with **"Explain like I'm 12"** toggle, step-by-step KaTeX math (`**Given:**`, `**Formula:**`, `**Step-by-step Solution:**`, `**Final Answer:**`), equation keyboard helper, empty/invalid-input guards, and retry/error feedback.
- **Document Upload & Learning-Material Processing (`/study?tab=materials`)**:
  - Upload `.pdf`, `.pptx`, `.docx`, `.txt`, `.md`, `.csv`, photo notes (`.png`, `.jpg`, `.jpeg`, `.webp` via Gemini OCR), or paste study text directly.
  - Redacts common email addresses and Philippine mobile numbers server-side before Gemini processing.
- **Saved Study Sets, Spaced-Repetition Schedule, Reviewers & Quizzes (`/study`)**:
  - Generates structured **Markdown + KaTeX Reviewers** (with normalized equations and comparison tables), **SM-2 Flashcards** (4-rating **Again / Hard / Good / Easy**, card add/edit/delete, set renaming), a **7-day Spaced-Repetition Schedule** (`/study?tab=schedule`), **Saved Study Sets** management (`/study?tab=flashcards&view=sets` + desktop sidebar quick-jump), and **Mixed Quizzes** (**MCQ**, **True/False**, **Short Answer** with explanations and XP rewards).
- **Interactive Lab & 3D Physics Visualizers (`/visualizer`, `/study?tab=interactive`)**:
  - **18 interactive Three.js 3D simulations** (`7` Physics 1, `6` Physics 2, `5` Physics 3) with automatic WebGL/2D fallback rendering, parameter sliders, live physical readouts, and **Scenario Studio** cloud saving (`visualizerScenarios`).
- **Pomodoro Timer & Progress Dashboard (`/study?tab=timer`, `/study?tab=progress`, `/`, `/profile`, `/checklist`)**:
  - **Pomodoro Timer**: Adjustable focus/break durations saved to your profile, Calm Full-Screen countdown ring, audio/vibration completion cues, and session logging (`studySessions`).
  - **Progress Dashboard**: Student home overview (`HomePage`) and Study Studio **Progress Dashboard** tracking daily study goals, streaks, XP, Physics 1–3 completion bars, 12 unlockable achievement badges (`achievements.ts`), quiz score history, **Physics Master Tier** progress (`PhysicsMasterProgress`), and the Study Checklist (`ChecklistPage`).
- **Text-to-Speech**:
  - Server-side `/api/tts` supporting **ElevenLabs** (when configured) and **Gemini TTS** (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`) with clean math-to-speech normalization and automatic browser **Web Speech API** fallback across lessons, flashcards, reviewers, and AI chat.
- **Dark Mode, Notifications & Leaderboard (`/notifications`, `/profile`, `/study?tab=progress`)**:
  - Persistent **Dark Mode** / Light Mode (`ThemeContext`), in-app notification feed + Web Push via **Firebase Cloud Messaging (`public/firebase-messaging-sw.js`)**, and an **opt-in Leaderboard** (Weekly and All-Time XP, RA 10173 compliant).
- **Offline PWA & Downloadable 66-Lesson Pack**:
  - Installable Web App (`vite-plugin-pwa`, `manifest.webmanifest`) with an enhanced `OfflineBanner` showing cached counts by course, download speed/progress, and a **Download All Lessons** offline study pack stored locally alongside queued IndexedDB + Background Sync progress updates.

---

## Tech Stack & Architecture

- **Frontend**: React 19, TypeScript, Vite 8 (`vite-plugin-pwa`), Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, KaTeX, Lucide React, Motion
- **3D Rendering**: Three.js (`three`, `@react-three/fiber`, `@react-three/drei`) with dynamic lazy loading per simulation scene
- **Production Edge Backend (Cloudflare Workers)**: `worker.ts` configured via `wrangler.jsonc` serving `/api/*` routes first and static `./dist` SPA assets via `env.ASSETS` (with `functions/api/ai-chat.ts` kept for Cloudflare Pages Functions compatibility)
- **Local Full-Stack Server**: Express (`server.ts` with `tsx` & Vite middleware on port `3000`) plus `server/` modules (`gemini.ts`, `extract.ts`, `elevenlabs.ts`, `verifyAuth.ts`, `rateLimit.ts`)
- **Database, Auth & Messaging**: Firebase Authentication (Email/Password with optional username-derived auth email mapping, plus Google Sign-In), Cloud Firestore (with `firestore.rules` + unit tests in `firestore.rules.test.ts`), and Firebase Cloud Messaging (`public/firebase-messaging-sw.js`)
- **AI & Audio APIs**: Google Gemini API (`@google/genai` on Express / REST in `worker.ts`, primary `gemini-4-hydrogen` with `gemini-3.1-flash-lite` fallback) and optional ElevenLabs TTS API

---

## Backend API Endpoints

All `/api/*` `POST` endpoints require a valid `Authorization: Bearer <Firebase ID Token>` header and never expose API keys to the client.

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Health check & server/worker AI/TTS configuration status |
| `/api/ai-chat` | `GET` / `POST` | `POST` requires Bearer token | Physics 1–3 AI Assistant with conversation history, ELI12 mode, and lesson/material grounding |
| `/api/extract` | `POST` | Bearer token (`multipart/form-data`) | Extracts & PII-redacts text from `.pdf`, `.pptx`, `.docx`, `.txt`, `.md`, `.csv`, and image files (`.png`, `.jpg`, `.jpeg`, `.webp` via OCR) up to 10 MB |
| `/api/generate-study-set` | `POST` | Bearer token | Generates normalized Markdown reviewer, SM-2 flashcards, and mixed quiz questions from extracted study text |
| `/api/tts` | `GET` / `POST` | `POST` requires Bearer token | Synthesizes natural spoken Physics explanations via ElevenLabs or Gemini TTS |

---

## Installation & Local Development

### Prerequisites

- **Node.js** `20+` (tested on Node `22`) and `npm`
- A **Google Gemini API key** (`GEMINI_API_KEY`) for AI tutor, image/PDF OCR on Workers, TTS, and study-set generation
- Optional **ElevenLabs API key** (`ELEVENLABS_API_KEY`) for ElevenLabs voice synthesis (falls back to Gemini TTS / browser Web Speech)

### Setup & Commands

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your server-side secrets (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
3. Start the full-stack development server (Express API + Vite frontend on `http://localhost:3000`):
   ```bash
   npm run dev
   ```
4. Run TypeScript typechecking and production Vite build:
   ```bash
   npm run lint
   npm run build
   ```
5. Run ESLint security/code rules check or production Express start:
   ```bash
   npx eslint .
   npm start
   ```

---

## Environment Variables

See `.env.example` for the full template:

| Variable | Scope | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server / Cloudflare Worker secret | Required for `/api/ai-chat`, `/api/generate-study-set`, Worker PDF/image OCR, and Gemini TTS |
| `ELEVENLABS_API_KEY` | Server / Cloudflare Worker secret | Optional ElevenLabs API key for `/api/tts` primary voice synthesis |
| `FIREBASE_PROJECT_ID` | Cloudflare Worker optional var | Optional override for Firebase project ID used during JWT verification (defaults to `firebase-applet-config.json` project) |
| `APP_URL` | Express server optional var | Public origin used by `server.ts` for `/robots.txt`, `/sitemap.xml`, and canonical `<meta>` tags |
| `VITE_FIREBASE_VAPID_KEY` | Client optional env var | Optional Web Push VAPID public key for Firebase Cloud Messaging reminders |

---

## Deployment (Cloudflare Workers)

Production builds and edge API routes are configured in `wrangler.jsonc`:
- **Build output**: `./dist` (`npm run build`)
- **Worker entrypoint**: `worker.ts` (handles `/api/*` first via `run_worker_first`, then delegates SPA/static asset requests to `env.ASSETS`)
- **Live URL**: `https://isipagham.isipagham.workers.dev/`

To deploy updates manually using Wrangler:

```bash
npm run build
npx wrangler deploy
```

Ensure secrets (`GEMINI_API_KEY`, and optionally `ELEVENLABS_API_KEY`) are configured in the Cloudflare Worker dashboard or via:

```bash
npx wrangler secret put GEMINI_API_KEY
```

*(Note: `.github/workflows/deploy.yml` also contains a GitHub Pages static-site workflow for the frontend bundle if needed, while the primary hosted full-stack deployment uses Cloudflare Workers via `wrangler.jsonc` and `worker.ts`.)*

---

## Privacy, Security & Research Data Policy (RA 10173)

- **Minimal Account Collection**: Sign-up collects only a student username/nickname, password, and email (or Google Sign-In); no home address or phone number is collected.
- **PII Redaction**: `/api/extract`, `/api/generate-study-set`, `/api/ai-chat`, and `/api/tts` redact email addresses and Philippine mobile numbers before sending text to external AI/TTS services.
- **Account & Data Deletion**: Students can permanently delete their account and cloud records from **Profile -> Delete Account & Data**.
- **Repository Confidentiality**: Never commit `.env` files, private API keys, access tokens, student records, or **pilot-test / final data-gathering spreadsheets** (`.xlsx`, `.xls`, `.ods`) to the public GitHub repository.
