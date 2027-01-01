# AI Resume Portfolio — Rahul Khanchandani (`rk.`)

A personal, database-free, AI-powered portfolio website built with **Next.js App Router** and **FastAPI**. Visitors chat with a single grounded AI assistant (typing or voice) powered by one unified career file ([`backend/data/master_profile.md`](backend/data/master_profile.md)), explore structured portfolio views, analyze job descriptions, and download tailored ATS-friendly PDF resumes generated with **ReportLab**.

> Personal learning project — deliberately simple with no auth, multi-tenancy, billing, PostgreSQL, Redis, LangChain, or LangGraph.

---

## Live Architecture

```mermaid
flowchart LR
    U["Browser\n(Next.js on Vercel)"]
    MP["backend/data/master_profile.md\n(Single Source of Truth)"]
    API["FastAPI Backend\n(Docker on Render)"]
    LLM["NVIDIA Integrate API\n(OpenAI-compatible REST / SSE)"]
    PDF["ReportLab\n(Pure-Python PDF Renderer)"]

    U -->|"GET /api/v1/resume\n(no LLM call)"| API
    U -->|"POST /api/v1/chat/stream\n(SSE live tokens)"| API
    U -->|"POST /api/v1/analyze/{text,url,pdf}"| API
    U -->|"POST /api/v1/resume/generate"| API
    U -->|"GET /api/v1/resume/download/{id}"| API

    MP --> API
    API --> LLM
    API --> PDF
```

---

## Key Features

- **ChatGPT-Style Interface (`/`):** Main screen is dedicated solely to the AI resume assistant with real-time **SSE token streaming**, blinking live cursor, **browser voice input** (Web Speech API), IME-safe Enter submit, suggested prompts, and expandable evidence/source blocks. No resume selector.
- **Single Source of Truth (`backend/data/master_profile.md`):** Consolidates 6+ years of verified experience, skills, projects, achievements, education, links, and clarifications in one editable Markdown file (reloaded automatically on save).
- **Portfolio Views in Sidebar:** `/about`, `/experience`, `/skills`, `/projects`, and `/contact` hydrate deterministically from `master_profile.md` with zero LLM calls on page load while keeping chat history intact across navigation.
- **Role-Specific Resume PDF Builder (`/resume`):** Presets (`MERN Stack Developer`, `Senior Frontend Engineer`, `Senior Backend Engineer`, `Senior Full Stack Software Engineer`, `Senior Software Engineer`) or any custom role/JD → LLM selects & reorders verified facts only → pure-Python **ReportLab** renders a clean, downloadable ATS-friendly PDF. Also triggered inline from chat when a visitor asks for a role-specific resume.
- **Job Description Analyzer (`/analyzer`):** Paste text, enter a public job URL (HTML parsed with SSRF protection), or upload a PDF (parsed via PyMuPDF). Returns a calibrated `0–100%` match score, matching/partial/missing requirements, relevant experience/projects, honest suggestions, and **automatically builds a tailored PDF resume when match ≥ 75%**.
- **Configurable Direct LLM Providers:** Defaults to **NVIDIA Integrate API** free models (`https://integrate.api.nvidia.com/v1`) via pure-Python `httpx` (avoids Windows Application Control blocks on `jiter`). Also includes optional direct **Groq**, **Gemini**, and **OpenAI** providers.

---

## AI & LLM Concepts Covered

| Concept | How It's Used |
|---|---|
| **Full-Context Grounding** | Injects the complete `master_profile.md` (~12 KB / ~3k tokens) into prompts for 100% recall without chunking bugs. |
| **System vs. User Prompt Separation** | Strict rules in `backend/prompts/*.txt`; dynamic user/JD input isolated inside XML tags (`<master_profile>`, `<job_description>`, `<target_role>`). |
| **Anti-Hallucination Guardrails** | Zero invention rule; missing info admitted openly; excluded JD requirements listed explicitly under `omitted_requirements`. |
| **Structured Outputs (Pydantic v2)** | Enforces JSON Schema output (`json_schema` / `json_object` + embedded schema) and re-validates locally with `model_validate_json()`. |
| **LLM vs. Deterministic Rendering** | LLM only chooses/orders JSON facts; Python deterministically builds PDFs (`ReportLab`) and Markdown. |
| **Conditional Prompt Chaining** | JD Analyzer → deterministic `if score >= 75` gate → Tailored Resume Generator → ReportLab PDF. |
| **Thinking-Model Handling** | Controls `enable_thinking: false` on Nemotron models and strips `<think>...</think>` blocks safely across SSE chunk boundaries. |
| **Real-Time SSE Streaming** | Streams `token`, `done`, and `error` events over `text/event-stream` (`X-Accel-Buffering: no`) consumed via `ReadableStream`. |
| **Temperature, Tokens & Fallbacks** | `temperature=0.0`, explicit `max_tokens=16384`, minified JSON prompts, exponential backoff retries, and streaming/format fallbacks. |
| **Stateless Multi-Turn Memory** | Frontend passes `conversation_history` on each turn across sidebar routes. |
| **Client-Side Speech-to-Text** | Web Speech API streams live interim/final dictation into the chat composer with zero backend audio load. |

**Deliberately omitted (with reason):**
- **Vector RAG (embeddings/vector DB):** Unnecessary overhead when the full profile is ~3k tokens.
- **ReAct Agent Loop:** Workflows are predictable and deterministic, so direct orchestration is faster, cheaper, and safer than autonomous tool looping.

---

## Project Structure

```text
chat-bot-portfolio/
├── render.yaml                  # Render Blueprint (backend Docker Web Service)
├── backend/
│   ├── Dockerfile               # python:3.12-slim non-root container
│   ├── requirements.txt
│   ├── .env.example
│   ├── data/
│   │   └── master_profile.md    # Single source of truth
│   ├── prompts/                 # External prompt templates (.txt)
│   ├── app/
│   │   ├── main.py              # FastAPI routes
│   │   ├── config.py            # Environment settings
│   │   ├── schemas.py           # Pydantic v2 contracts
│   │   ├── profile_loader.py    # Auto-reloading Markdown parser
│   │   ├── chat_service.py      # SSE streaming + structured fallback + role-resume detection
│   │   ├── jd_analyzer.py       # Text / URL / PDF JD analyzer
│   │   ├── resume_generator.py  # Tailored resume orchestration + PDF LRU cache
│   │   ├── pdf_renderer.py      # ReportLab ATS-friendly PDF generator
│   │   └── llm/                 # NVIDIA (httpx), Groq, Gemini, OpenAI providers
│   ├── knowledge_base/          # Legacy PDF-consolidated artifacts (fallback)
│   └── tests/                   # Offline pytest suite (12 tests)
└── frontend/
    ├── .env.example
    └── src/
        ├── app/                 # /, /about, /experience, /skills, /projects, /resume, /analyzer, /contact
        ├── components/          # AppShell, ChatView, JobAnalyzerSection, TailoredResumePreview, ui/*
        ├── hooks/               # use-voice-input.ts (Web Speech API)
        ├── lib/                 # api.ts (SSE + REST client), placeholder-data.ts, utils.ts
        └── types/               # portfolio.ts
```

---

## Local Development

### 1. Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Add your NVIDIA_API_KEY in backend/.env (free at https://build.nvidia.com/)
uvicorn app.main:app --reload
```
- API Docs (Swagger): `http://127.0.0.1:8000/docs`
- Run offline tests: `pytest -v` *(12/12 passing)*

### 2. Frontend (Next.js)
```powershell
cd frontend
npm install
copy .env.example .env.local
# NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
npm run dev
```
- Open `http://localhost:3000` (sidebar status should show green **`live kb connected`**).

---

## Key API Endpoints

| Method & Path | Purpose |
|---|---|
| `GET /api/v1/health` | Health check, active source mode (`master_profile`), and auto-build threshold (`75`) |
| `GET /api/v1/resume` | Structured profile parsed from `master_profile.md` (zero LLM call) |
| `POST /api/v1/chat/stream` | Real-time SSE token streaming chat |
| `POST /api/v1/chat/message` | Non-streaming structured chat fallback (`reply`, `evidence`, `sources`, `resume_role_request`) |
| `POST /api/v1/analyze/text` | Analyze pasted job description |
| `POST /api/v1/analyze/url` | Fetch & analyze public job posting URL |
| `POST /api/v1/analyze/pdf` | Parse & analyze uploaded PDF job description |
| `POST /api/v1/resume/generate` | Generate tailored `TailoredResume` JSON + ReportLab PDF |
| `GET /api/v1/resume/download/{id}` | Download generated PDF |

---

## Deployment (Render + Vercel)

- **Backend → Render (Docker):** Use [`render.yaml`](render.yaml) (Blueprint) or Docker Web Service with root `backend/`. Set `NVIDIA_API_KEY` and `CORS_ORIGINS=https://therahulyoudontknow.vercel.app` (exact origin, no trailing slash).
- **Frontend → Vercel:** Import the repo with **Root Directory** set to `frontend/`. Set `NEXT_PUBLIC_API_BASE_URL=https://<your-render-backend>.onrender.com` (must use the `NEXT_PUBLIC_` prefix) and redeploy whenever changing it.

---

## Future Ideas
- Auto-sync public GitHub repositories into `master_profile.md` via GitHub REST API.
- Optional server-side Whisper transcription fallback (`POST /api/v1/chat/transcribe`) for Firefox / noisy audio.
- Optional Vector RAG experiment over large blog archives or repo READMEs.
