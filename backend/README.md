# Portfolio Backend — Resume Knowledge-Base Builder & Chat API

A lightweight, local FastAPI backend for a personal portfolio chatbot. It consolidates multiple PDF resumes (e.g., Frontend, Backend, Full Stack) into **one** verified knowledge base and serves a grounded chat API with no resume selector.

## Folder Structure

```text
backend/
├── resumes/                  # Drop your Frontend, Backend, Full Stack PDFs here
├── knowledge_base/           # Generated outputs (written atomically)
│   ├── consolidated_resume.md
│   ├── consolidated_resume.json
│   └── build_report.json
├── prompts/                  # External prompt templates (easy to tweak!)
│   ├── consolidate_resumes_system.txt
│   ├── consolidate_resumes_user.txt
│   └── chat_system.txt
├── app/
│   ├── config.py             # Env-based settings (LLM_PROVIDER, keys, paths)
│   ├── schemas.py            # Pydantic v2 models for extraction, KB, report, chat
│   ├── pdf_extractor.py      # Pure PyMuPDF discovery & text extraction
│   ├── llm/                  # Direct SDK providers (google-genai / openai)
│   ├── kb_builder.py         # Consolidation pipeline, validation & atomic swap
│   ├── markdown_renderer.py  # Deterministic JSON -> Markdown renderer
│   ├── kb_loader.py          # Auto-reloading loader for the chat API
│   ├── chat_service.py       # Grounded chatbot logic using ONLY the KB
│   └── main.py               # FastAPI app (/health, /api/knowledge-base/status, /api/chat)
├── scripts/
│   └── build_knowledge_base.py
└── tests/
    └── test_kb_builder.py
```

## Setup

From inside `backend/`:

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Install dependencies:
pip install -r requirements.txt
# Configure environment variables:
copy .env.example .env
```

Edit `.env` and set your LLM provider and API key:
- For **NVIDIA Integrate API** (default — free models via OpenAI-compatible `https://integrate.api.nvidia.com/v1` using pure-Python `httpx`, avoiding Windows `jiter` DLL blocks):
  ```env
  LLM_PROVIDER=nvidia
  NVIDIA_API_KEY=nvapi-your-key-here
  NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
  NVIDIA_MODEL=meta/llama-3.3-70b-instruct
  NVIDIA_STRUCTURED_OUTPUT_MODE=auto
  LLM_MAX_TOKENS=8192
  ```
  > `NVIDIA_STRUCTURED_OUTPUT_MODE=auto` requests `json_object` with the Pydantic JSON Schema in the system prompt and automatically retries without `response_format` if a free model rejects it. Reasoning `<think>...</think>` blocks are also stripped before validation.
- For **Groq** (optional, direct `groq` SDK):
  ```env
  LLM_PROVIDER=groq
  GROQ_API_KEY=your-groq-api-key-here
  GROQ_MODEL=openai/gpt-oss-120b
  GROQ_STRUCTURED_OUTPUT_MODE=auto
  LLM_MAX_TOKENS=8192
  ```
- For **Gemini** (optional, direct `google-genai` SDK):
  ```env
  LLM_PROVIDER=gemini
  GEMINI_API_KEY=your-key-here
  GEMINI_MODEL=gemini-helium
  ```
- For **OpenAI** (optional, direct `openai` SDK):
  ```env
  LLM_PROVIDER=openai
  OPENAI_API_KEY=your-key-here
  OPENAI_MODEL=gpt-4o-mini
  ```

## Usage

### 1. Place your PDF resumes
Add your `.pdf` files inside `backend/resumes/`, for example:
- `frontend_resume.pdf`
- `backend_resume.pdf`
- `fullstack_resume.pdf`

### 2. Inspect PDF text without calling the LLM (`--dry-run`)
```bash
python -m scripts.build_knowledge_base --dry-run
```
Pass `--preview-chars 0` to print the full extracted text for every page.

### 3. Build the consolidated knowledge base
```bash
python -m scripts.build_knowledge_base
```

Generated files in `knowledge_base/`:
- `consolidated_resume.md`: Human-readable unified profile with inline `[source: file.pdf p.N]` citations and flagged conflicts.
- `consolidated_resume.json`: Full structured data (`profile`, `experience`, `projects`, `skills`, `achievements`, `education`, `normalized_terms`, `conflicts`, `source_references`, and untouched `raw_sources`).
- `build_report.json`: Processing status, per-file extraction details, errors, conflicts, and warnings.

If a build fails validation, extraction, or an API call, your **previous valid knowledge base is never overwritten** and failure diagnostics are saved to `knowledge_base/last_failed_build_report.json`.

### 4. Run the FastAPI chat server
```bash
uvicorn app.main:app --reload
```

Endpoints:
- `GET /health`
- `GET /api/knowledge-base/status`
- `POST /api/chat` with body `{"message": "...", "history": []}` (no resume selector)
- `GET /api/v1/health`
- `GET /api/v1/resume` (returns consolidated resume KB for the frontend)
- `POST /api/v1/chat/message` with body `{"message": "...", "conversation_history": []}` (returns `reply`, `evidence`, `sources`)
- `POST /api/v1/analyze/text` with `{"job_description": "...", "include_resume_comparison": false}`
- `POST /api/v1/analyze/url` with `{"url": "https://...", "include_resume_comparison": false}`
- `POST /api/v1/analyze/pdf` (`multipart/form-data` with `file` and `include_resume_comparison`)

## Running Tests (offline)

```bash
pytest
```
