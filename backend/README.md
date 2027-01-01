# Portfolio Backend (`backend/`)

FastAPI backend powered by a single editable source of truth ([`data/master_profile.md`](data/master_profile.md)), direct LLM API calls (default: **NVIDIA Integrate API** over pure-Python `httpx`), real-time SSE token streaming, a Job Description Analyzer, and a pure-Python **ReportLab** PDF resume generator.

> Personal learning project — no PostgreSQL, Redis, auth, LangChain, or LangGraph.

## Key Files

```text
backend/
├── Dockerfile                # python:3.12-slim Docker image for Render
├── requirements.txt
├── .env.example
├── data/
│   └── master_profile.md     # Single source of truth (auto-reloaded on change)
├── prompts/                  # External prompt templates (.txt)
│   ├── chat_system.txt
│   ├── chat_structured_system.txt
│   ├── analyze_jd_system.txt
│   ├── analyze_jd_user.txt
│   ├── tailor_resume_system.txt
│   └── tailor_resume_user.txt
├── app/
│   ├── config.py             # Env-based settings (LLM_PROVIDER, keys, AUTO_RESUME_THRESHOLD)
│   ├── schemas.py            # Pydantic v2 models
│   ├── profile_loader.py     # Parses master_profile.md (falls back to legacy KB if absent)
│   ├── chat_service.py       # SSE streaming, structured fallback & role-resume intent detection
│   ├── jd_analyzer.py        # Text, public URL (SSRF-guarded) & PyMuPDF PDF analyzer
│   ├── resume_generator.py   # LLM resume tailoring + bounded in-memory PDF LRU cache
│   ├── pdf_renderer.py       # ReportLab ATS-friendly PDF renderer
│   ├── llm/                  # nvidia (httpx), groq, gemini, openai providers
│   └── main.py               # FastAPI app & endpoints
├── knowledge_base/           # Legacy PDF-consolidated artifacts (kept as fallback)
└── tests/
    └── test_kb_builder.py    # 12 offline pytest tests
```

## Setup

From inside `backend/`:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env` with your API key:
- **NVIDIA Integrate API (default — pure-Python `httpx`, avoids Windows `jiter` DLL blocks):**
  ```env
  LLM_PROVIDER=nvidia
  NVIDIA_API_KEY=nvapi-your-key-here
  NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
  NVIDIA_MODEL=nvidia/nemotron-3.5-super-vl-120b-a12b
  NVIDIA_STRUCTURED_OUTPUT_MODE=auto
  NVIDIA_ENABLE_THINKING=false
  LLM_MAX_TOKENS=16384
  LLM_TIMEOUT_SECONDS=240
  AUTO_RESUME_THRESHOLD=75
  ```
- **Optional alternatives:** `LLM_PROVIDER=groq`, `gemini`, or `openai` (see `.env.example`).

## Run & Test

```powershell
# Start dev server
.\.venv\Scripts\uvicorn.exe app.main:app --reload

# Interactive Swagger docs
# http://127.0.0.1:8000/docs

# Offline test suite
.\.venv\Scripts\python.exe -m pytest -v
```

## Endpoints

- `GET /health`
- `GET /api/knowledge-base/status`
- `POST /api/chat`
- `GET /api/v1/health` — reports `knowledge_base_ready`, `source_mode`, `auto_resume_threshold`
- `GET /api/v1/resume` — structured profile parsed from `master_profile.md` (zero LLM call)
- `POST /api/v1/chat/stream` — SSE streaming chat (`token`, `done`, `error` events)
- `POST /api/v1/chat/message` — non-streaming structured chat fallback (`reply`, `evidence`, `sources`, `resume_role_request`)
- `POST /api/v1/analyze/text` — analyze pasted job description
- `POST /api/v1/analyze/url` — fetch & analyze public job URL
- `POST /api/v1/analyze/pdf` — upload & analyze job description PDF (`multipart/form-data`)
- `POST /api/v1/resume/generate` — generate tailored JSON + ReportLab PDF (accepts `target_role`, optional `job_description` or `analysis_id`)
- `GET /api/v1/resume/download/{resume_id}` — download generated `application/pdf`
