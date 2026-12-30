# Portfolio Frontend — Rahul Khanchandani

Minimalist Next.js App Router portfolio website powered by a single consolidated resume knowledge base, featuring an interactive AI resume chatbot and a recruiter-facing Job Description Analyzer.

## Stack
- Next.js App Router (TypeScript)
- Tailwind CSS v4
- shadcn/ui primitives (`new-york`, neutral monochrome palette)
- Lucide icons

## Setup

From inside `frontend/`:

```bash
npm install
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Environment Variable
Configure the backend API URL in `.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

## Backend Endpoints Used
- `GET /api/v1/health`
- `GET /api/v1/resume`
- `POST /api/v1/chat/message` — sends `{ "message": "...", "conversation_history": [] }`
- `POST /api/v1/analyze/text`
- `POST /api/v1/analyze/url`
- `POST /api/v1/analyze/pdf`

When the backend is unavailable, Experience, Skills, and Projects display clearly labeled placeholders without inventing achievements or metrics.
