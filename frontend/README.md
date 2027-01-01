# Portfolio Frontend — Rahul Khanchandani (`rk.`)

ChatGPT-style AI resume portfolio inspired by [therahulyoudontknow.vercel.app](https://therahulyoudontknow.vercel.app/).

The main screen (`/`) is strictly the **AI resume chatbot** with real-time **SSE token streaming** and **browser voice input**. All other sections live on dedicated sidebar navigation routes while preserving conversation history across views.

## Routes
- `/` — Pure full-viewport streaming AI resume chatbot (voice input, IME-safe Enter submit, inline role-specific PDF download button, no resume selector)
- `/about` — Narrative bio, key-value profile table, education, and preserved review notes
- `/experience` — Timeline of roles, achievements, and tech stacks
- `/skills` — Normalized skill category cards
- `/projects` — Selected work cards with rotating accent `impact:` pills
- `/resume` — Role-specific Resume PDF Builder (presets + custom role/JD + live preview + Download PDF)
- `/analyzer` — Recruiter Job Description Analyzer (Paste Text / Job URL / Upload PDF) that **auto-generates a tailored PDF when match ≥ 75%**
- `/contact` — Direct contact links loaded from `master_profile.md`

## Stack
- Next.js App Router (TypeScript)
- Tailwind CSS v4 (dark terminal palette: `#080c10`, `#0d1117`, `#161b22`, `#21262d`, `#58a6ff`, `#3fb950`)
- Typography: `Syne` (display) + `DM Mono` (body/UI)
- shadcn/ui primitives + Lucide icons
- Browser Web Speech API (`use-voice-input.ts`) for microphone dictation

## Setup

```bash
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Set the backend URL in `.env.local` (and in **Vercel → Settings → Environment Variables** for production — the `NEXT_PUBLIC_` prefix is required so Next.js exposes it to browser code):

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```
