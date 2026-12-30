# Portfolio Frontend — Rahul Khanchandani (`rk.`)

ChatGPT-style AI resume portfolio inspired by [therahulyoudontknow.vercel.app](https://therahulyoudontknow.vercel.app/).

The main screen (`/`) is strictly the **AI resume chatbot** powered by a single consolidated knowledge base. All other sections live on dedicated sidebar navigation routes while keeping your conversation history intact.

## Routes
- `/` — Pure full-viewport AI resume chatbot (no resume selector, evidence & sources)
- `/about` — Narrative bio, key-value profile table, education & review notes
- `/experience` — Timeline of roles, achievements, and tech stacks
- `/skills` — Normalized skill category cards
- `/projects` — Selected work cards with highlighted impact pills
- `/analyzer` — Recruiter Job Description Analyzer (Paste Text / Job URL / Upload PDF)
- `/contact` — Direct contact links loaded from the consolidated KB

## Stack
- Next.js App Router (TypeScript)
- Tailwind CSS v4 (dark terminal palette: `#080c10`, `#0d1117`, `#161b22`, `#58a6ff`, `#3fb950`)
- Typography: `Syne` (display) + `DM Mono` (body/UI)
- shadcn/ui primitives + Lucide icons

## Setup
```bash
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Set the backend URL in `.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```
